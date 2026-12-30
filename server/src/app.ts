import { randomUUID } from "node:crypto";
import express from "express";
import * as helmetModule from "helmet";
const helmet = (helmetModule as any).default ?? helmetModule;
import { denied, missing } from "./common/errors/app-error.ts";
import { errorHandler } from "./common/middleware/error-handler.ts";
import type { Database } from "./config/database.ts";
import type { ServerConfig } from "./config/env.ts";
import { createMailer } from "./infrastructure/email/mailer.ts";
import { healthRoutes } from "./routes/health.routes.ts";
import { v1Routes } from "./routes/v1.routes.ts";

export function createApp(db: Database, config: ServerConfig, sendMail = createMailer(config)) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Request-Id": randomUUID() });
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("x-founder-client") !== "1") return next(denied());
    next();
  });
  app.use(healthRoutes(db));
  app.use("/api/v1", v1Routes(db, config, sendMail));
  app.use((_req, _res, next) => next(missing()));
  app.use(errorHandler);
  return app;
}
