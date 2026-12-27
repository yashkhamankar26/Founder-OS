import { cashFlow, invoicePosition, shift } from "../workflows/financial-position.ts";
import { todayInWorkspace } from "../../common/utils/workspace-date.ts";
import type { ResourceState } from "./organization.validation.ts";

export function weeklyBriefing(state: ResourceState, now = new Date()) {
  const to = todayInWorkspace(now);
  const from = shift(to, -6);
  const { inflow: revenue, outflow: expenses } = cashFlow(state, from, to);
  const hasOverdueInvoices = state.invoices?.value.some((invoice) => {
    const position = invoicePosition(state, invoice, to, to);
    return position && position.outstanding > 0 && position.daysOverdue > 0;
  });

  const recommendation = hasOverdueInvoices
    ? "Prioritize collections."
    : expenses > revenue ? "Review spending." : null;
  return { from, to, revenue, expenses, recommendation };
}
