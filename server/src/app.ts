import { randomUUID } from "node:crypto";
import express from "express";
import * as helmetModule from "helmet";
const helmet = (helmetModule as any).default ?? helmetModule;
import { denied, missing } from "./common/errors/app-error.js";
import { errorHandler } from "./common/middleware/error-handler.js";
import type { Database } from "./config/database.js";
import type { ServerConfig } from "./config/env.js";
import { createMailer } from "./infrastructure/email/mailer.js";
import { healthRoutes } from "./routes/health.routes.js";
import { v1Routes } from "./routes/v1.routes.js";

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
