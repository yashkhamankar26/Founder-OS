export function expenseReceiptHref(orgSlug: string, expenseId: string | number) {
  return `/api/founder/workspaces/${encodeURIComponent(orgSlug)}/expenses/${encodeURIComponent(expenseId)}/receipt`;
}
