import type { Router } from "express";
import { requirePermission } from "../common/middleware/require-permission.js";
import type { Database } from "../config/database.js";
import { finances } from "../modules/access/access.service.js";
import { listAccounts, transferFunds } from "../controller/accounts.controller.js";

export function mountAccountRoutes(router: Router, db: Database) {
  router.get("/:orgId/accounts", requirePermission([...finances, "finance_viewer"], { module: "finances", mode: "read" }), listAccounts);
  router.post("/:orgId/transfers", requirePermission(finances, { module: "finances", mode: "write" }), transferFunds(db));
}
