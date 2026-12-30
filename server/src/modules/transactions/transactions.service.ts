import { bad, conflict } from "../../common/errors/app-error.js";
import { minor } from "../../common/utils/money.js";
import type { RecordId } from "../../common/utils/record-validation.js";
import { updateAccounts } from "../accounts/accounts.service.js";
import type { Ledger, Movement } from "../accounts/accounts.validation.js";
import type { Transaction, Transfer } from "./transactions.validation.js";

export function attributePostedTransactions(records: Transaction[], before: Transaction[], memberId: RecordId) {
  const previous = new Map(before.map((row) => [String(row.id), row]));
  for (const row of records) {
    const old = previous.get(String(row.id));
    delete row.postedByMemberId;
    const actor = row.status === "Completed" && old?.status !== "Completed" ? memberId : old?.postedByMemberId;
    if (actor !== undefined) row.postedByMemberId = actor;
  }
}

export function postTransactions(previous: Ledger, records: Transaction[], before: Transaction[], actor: string) {
  const old = new Map(before.map((record) => [record.id, record]));
  const next = new Map(records.map((record) => [record.id, record]));
  const changes = new Map<RecordId, number>();
  const movements: Movement[] = [];
  for (const record of before) {
    if (!record.accountId || record.status !== "Completed") continue;
    const updated = next.get(record.id);
    if (
      updated?.accountId !== record.accountId ||
      updated?.amount !== record.amount ||
      updated?.kind !== record.kind ||
      updated?.status !== "Completed"
    )
      throw conflict(
        "A posted cash transaction cannot be changed. Record an adjustment instead.",
      );
  }
  for (const row of records) {
    if (
      row.status !== "Completed" ||
      !row.accountId ||
      old.get(row.id)?.status === "Completed"
    )
      continue;
    const delta =
      minor(Math.abs(row.amount)) * (row.kind === "Expense" ? -1 : 1);
    if (!delta) throw bad("Enter a transaction amount greater than zero.");
    changes.set(row.accountId, (changes.get(row.accountId) ?? 0) + delta);
    movements.push({
      id: "TX-" + row.id,
      accountId: row.accountId,
      description: row.description,
      amount: delta / 100,
      reference: row.reference,
      date: row.date,
      kind: row.kind === "Income" ? "Incoming" : "Outgoing",
    });
  }
  return movements.length
    ? updateAccounts(previous, movements, changes, actor)
    : previous;
}

export function postTransfer(previous: Ledger, transfer: Transfer, actor: string) {
  const amount = minor(transfer.amount);
  if (amount <= 0 || transfer.fromId === transfer.toId)
    throw bad("Choose two accounts and enter a positive transfer amount.");
  if (previous.movements.some((entry) => entry.id === transfer.id))
    throw conflict("This transfer reference has already been posted.");
  return updateAccounts(
    previous,
    [
      {
        id: transfer.id,
        date: transfer.date,
        description: typeof transfer.purpose === "string" && transfer.purpose ? transfer.purpose : "Internal transfer",
        amount: -amount / 100,
        kind: "Bank Transfers",
        fromId: transfer.fromId,
        toId: transfer.toId,
        reference: transfer.id,
        rail: transfer.rail,
        notes: transfer.notes,
      },
    ],
    new Map([
      [transfer.fromId, -amount],
      [transfer.toId, amount],
    ]),
    actor,
  );
}
