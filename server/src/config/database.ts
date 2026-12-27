import mongoose from "mongoose";
import type { ServerConfig } from "./env.ts";
import {
  organizationSchema,
  type Organization,
} from "../modules/organizations/organization.model.ts";
import type { User } from "../modules/users/user.model.ts";
import type { ExpenseReceiptFile } from "../modules/expenses/expense-receipts.service.ts";

export type Session = {
  _id: string;
  id: string;
  userId: string;
  epoch: string;
  createdAt: Date;
  expiresAt: Date;
  device: string;
};

type AccountLimit = { _id: string; expiresAt: Date; attempts?: number };

export async function connectDatabase(config: ServerConfig) {
  const connection = mongoose.createConnection(config.MONGODB_URI, {
    dbName: config.MONGODB_DATABASE,
    serverSelectionTimeoutMS: 5000,
  });
  try {
    await connection.asPromise();
    const db = connection.getClient().db(config.MONGODB_DATABASE);
    const users = db.collection<User>("users");
    const sessions = db.collection<Session>("sessions");
    const workspaces = db.collection<Organization>("workspaces");
    const organization = connection.model(
      "Organization",
      organizationSchema,
      "workspaces",
    );
    const accountLimits = db.collection<AccountLimit>("accountLimits");
    const expenseReceipts = db.collection<ExpenseReceiptFile>("expenseReceipts");
    await Promise.all([
      users.createIndex({ email: 1 }, { unique: true }),
      users.createIndex({ "organizationSetup.tokenHash": 1 }, { unique: true, sparse: true }),
      sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      sessions.createIndex({ userId: 1 }),
      organization.createIndexes(),
      accountLimits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("founderAiChats").createIndex({ org: 1, user: 1, grants: 1, updatedAt: -1 }),
      db.collection("founderAiUsage").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("founderAiUsage").createIndex({ month: 1, tokens: -1 }, { sparse: true }),
    ]);
    return {
      db,
      users,
      sessions,
      workspaces,
      accountLimits,
      expenseReceipts,
      close: () => connection.close(),
    };
  } catch (error) {
    await connection.close();
    throw error;
  }
}

export type Database = Awaited<ReturnType<typeof connectDatabase>>;
