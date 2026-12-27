import type { RequestParamHandler } from "express";
import type { Database } from "../../config/database.ts";
import type { Member, Organization } from "../../modules/organizations/organization.model.ts";
import { organizationId } from "../../modules/organizations/organization.validation.ts";
import { missing } from "../errors/app-error.ts";
import { parse } from "./validate-request.ts";

declare global {
  namespace Express {
    interface Request {
      workspace: Organization;
      member: Member;
    }
  }
}

export function resolveOrganization(db: Database): RequestParamHandler {
  return async (req, _res, next, value) => {
    const workspace = await db.workspaces.findOne({ _id: parse(organizationId, value) });
    const member = workspace?.members.find((row) => row.userId === req.auth.user._id && row.status === "Active");
    if (!workspace || !member) throw missing();
    req.workspace = workspace;
    req.member = member;
    next();
  };
}
