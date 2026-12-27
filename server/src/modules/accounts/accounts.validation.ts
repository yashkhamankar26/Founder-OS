import { z } from "zod";
import { monetary, records, title } from "../../common/utils/record-validation.ts";

export const accountKinds = ["Bank", "Petty Cash", "Wallet", "Fixed Deposit"] as const;
const accountsSchema = records({ name: title, balance: monetary, kind: z.enum(accountKinds), openingBalanceDate: z.iso.date().optional(), balanceUpdatedAt: z.iso.datetime().optional() });
type StoredAccount = z.output<typeof accountsSchema>[number];

export function publicAccounts(accounts: readonly StoredAccount[]) {
  return accounts.map(({ accountNumber: _privateNumber, ...account }) => account);
}

export const ledgerSchema = z.object({
  accounts: accountsSchema.transform(publicAccounts),
  movements: records({ amount: monetary, description: title }),
}).strict();

export type Ledger = z.output<typeof ledgerSchema>;
export type Account = Ledger["accounts"][number];
export type Movement = Ledger["movements"][number];
export const emptyLedger: Ledger = { accounts: [], movements: [] };
