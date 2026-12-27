const workspaceDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" });

export function todayInWorkspace(now: Date = new Date()) {
  return workspaceDate.format(now);
}

export function workspaceTimestamp(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const input = value.trim();
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(input)
    ? `${input}T00:00:00+05:30`
    : /^\d{4}-\d{2}-\d{2}T/.test(input) ? input : `${input} GMT+0530`);
  return Number.isFinite(+date) ? date.toISOString() : undefined;
}
