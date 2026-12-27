const workspaceDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" });
const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

export const dayMilliseconds = 86_400_000;
export const reportingDate = () => workspaceDate.format(new Date());

export function calendarDate(value: string | undefined) {
  if (typeof value !== "string" || !value) return undefined;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(timestamp).toISOString().startsWith(value) ? value : undefined;
  }
  return workspaceDate.format(timestamp);
}

export const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;

export function recentMonths(today: string) {
  const first = monthIndex(today) - 5;
  return Array.from({ length: 6 }, (_, index) => {
    const month = first + index;
    return { month, label: monthLabel.format(Date.UTC(Math.floor(month / 12), month % 12, 1)) };
  });
}

export function calendarDay(value: string | undefined) {
  const date = calendarDate(value);
  return date ? Date.parse(date) / dayMilliseconds : undefined;
}
