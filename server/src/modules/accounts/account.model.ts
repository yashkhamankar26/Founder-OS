import { Schema } from "mongoose";
import { accountKinds, type Account, type Ledger, type Movement } from "./accounts.validation.ts";

const accountSchema = new Schema<Account>({
  id: { type: Schema.Types.Mixed, required: true },
  name: { type: String, required: true },
  balance: { type: Number, required: true },
  kind: { type: String, enum: accountKinds, required: true },
}, { _id: false, strict: false });

const movementSchema = new Schema<Movement>({
  id: { type: Schema.Types.Mixed, required: true },
  amount: { type: Number, required: true },
  description: { type: String, required: true },
}, { _id: false, strict: false });

// A ledger is embedded in its organization so posting and balance changes share one write.
export const ledgerSchema = new Schema<Ledger>({
  accounts: { type: [accountSchema], default: [] },
  movements: { type: [movementSchema], default: [] },
}, { _id: false });
