import type { RequestHandler } from "express";
import { allowsAction, type ModulePermission, type Role } from "../../modules/access/access.service.js";
import { denied } from "../errors/app-error.js";

export function requirePermission(allowed: readonly Role[], permission?: ModulePermission): RequestHandler {
  return (req, _res, next) => {
    if (!allowsAction(req.workspace, req.member, allowed, permission)) throw denied();
    next();
  };
}
