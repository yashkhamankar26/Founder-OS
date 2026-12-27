import { Router } from "express";
import type { Database } from "../config/database.ts";
import { health, readiness } from "../controller/health.controller.ts";

export function healthRoutes(db: Database) {
  const router = Router();
  router.get("/healthz", health);
  router.get("/readyz", readiness(db));
  return router;
}
