import type { RequestHandler } from "express";
import { bad, conflict } from "../common/errors/app-error.js";
import { parse } from "../common/middleware/validate-request.js";
import { paginate } from "../common/utils/pagination.js";
import { reply } from "../common/utils/reply.js";
import { todayInWorkspace } from "../common/utils/workspace-date.js";
import type { Database } from "../config/database.js";
import { postTransfer } from "../modules/transactions/transactions.service.js";
import { transferSchema } from "../modules/transactions/transactions.validation.js";
import { emptyLedger, publicAccounts } from "../modules/accounts/accounts.validation.js";

export const listAccounts: RequestHandler = (req, res) => {
  const { accounts } = req.workspace.state.accounts?.value ?? emptyLedger;
  reply(res, paginate(publicAccounts(accounts), req.query));
};

export function transferFunds(db: Database): RequestHandler {
  return async (req, res) => {
    const { workspace, member } = req;
    const body = parse(transferSchema, req.body);
    const today = todayInWorkspace();
    if (body.date > today && !body.schedule) throw bad("Schedule transfers with a future date.");
    const accounts = workspace.state.accounts;
    const next = postTransfer(accounts?.value ?? emptyLedger, body, member.name);
    const scheduled = body.schedule && body.date > today;
    if (scheduled) {
      const transfers = workspace.state.scheduledTransfers;
      const rows = transfers?.value ?? [];
      if (rows.some((row) => row.id === body.id)) throw conflict("This transfer reference has already been scheduled.");
      workspace.state.scheduledTransfers = { version: (transfers?.version ?? 0) + 1,
        value: [...rows, { ...body, status: "Scheduled", requestedBy: member.id }] };
    } else {
      workspace.state.accounts = { version: (accounts?.version ?? 0) + 1, value: next };
    }
    const result = await db.workspaces.replaceOne({ _id: workspace._id, version: workspace.version }, { ...workspace, version: workspace.version + 1 });
    if (!result.modifiedCount) throw conflict("The accounts changed. Refresh and try again.");
    reply(res, { scheduled });
  };
}
