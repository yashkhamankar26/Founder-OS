import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { HttpError } from "../common/errors/app-error.js";
import type { Database } from "../config/database.js";
import type { ServerConfig } from "../config/env.js";
import { createAuthController } from "../controller/auth.controller.js";
import type { SendMail } from "../infrastructure/email/mailer.js";

export function authRoutes(db: Database, config: ServerConfig, sendMail: SendMail, requireUser: RequestHandler) {
  const router = Router();
  const controller = createAuthController(db, config, sendMail);
  const limited = rateLimit({
    windowMs: 60000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_request, _response, next) =>
      next(
        new HttpError(
          429,
          "RATE_LIMIT",
          "Too many requests. Try again in a minute.",
        ),
      ),
  });

  router.post("/register", limited, controller.register);
  router.post("/resend-verification", limited, controller.resendVerification);
  router.post("/verify-email", limited, controller.verifyEmail);
  router.get("/organization-setup", limited, controller.getOrganizationSetup);
  router.post("/organization-setup", limited, controller.saveOrganizationSetup);
  router.post("/forgot-password", limited, controller.forgotPassword);
  router.post("/reset-password", limited, controller.resetPassword);
  router.post("/login", limited, controller.login);
  router.post("/logout", controller.logout);
  router.get("/me", requireUser, controller.getCurrentUser);
  router.get("/sessions", requireUser, controller.listSessions);
  router.delete("/sessions", requireUser, controller.revokeOtherSessions);
  router.delete("/sessions/:id", requireUser, controller.revokeSession);
  router.post("/password", limited, requireUser, controller.changePassword);

  return router;
}
