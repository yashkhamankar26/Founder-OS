import { isDeepStrictEqual } from "node:util";
import { bad, conflict, denied } from "../../common/errors/app-error.js";
import { minor } from "../../common/utils/money.js";
import type { RecordId } from "../../common/utils/record-validation.js";
import type { Ledger, Movement } from "./accounts.validation.js";

export function checkAccountUpdate(previous: Ledger, ledger: Ledger) {
  if (!isDeepStrictEqual(ledger.movements, previous.movements)) throw denied();
  const prior = new Map(previous.accounts.map((account) => [account.id, account]));
  for (const account of ledger.accounts) {
    const old = prior.get(account.id);
    if (old && minor(old.balance) !== minor(account.balance)) throw denied();
    prior.delete(account.id);
  }
  if (prior.size) throw denied();
}

export function updateAccounts(previous: Ledger, entries: Movement[], changes: Map<RecordId, number>, authorization: string): Ledger {
  const accounts = previous.accounts.map((account) => {
    const change = changes.get(account.id);
    if (change === undefined) return account;
    if (account.status !== "Active") throw conflict("Choose active cash accounts.");
    const balance = minor(account.balance) + change;
    if (balance < 0) throw conflict("The cash account has insufficient available funds.");
    changes.delete(account.id);
    return { ...account, balance: balance / 100, balanceUpdatedAt: new Date().toISOString() };
  });
  if (changes.size) throw bad("A cash account could not be found in this workspace.");
  return {
    accounts,
    movements: [
      ...entries.map((entry) => ({ ...entry, status: "Completed", postedBy: authorization })),
      ...previous.movements,
    ],
  };
}
