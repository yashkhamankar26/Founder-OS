import type { Router } from "express";
import { requirePermission } from "../common/middleware/require-permission.ts";
import type { Database } from "../config/database.ts";
import { finances } from "../modules/access/access.service.ts";
import { listAccounts, transferFunds } from "../controller/accounts.controller.ts";

export function mountAccountRoutes(router: Router, db: Database) {
  router.get("/:orgId/accounts", requirePermission([...finances, "finance_viewer"], { module: "finances", mode: "read" }), listAccounts);
  router.post("/:orgId/transfers", requirePermission(finances, { module: "finances", mode: "write" }), transferFunds(db));
}
