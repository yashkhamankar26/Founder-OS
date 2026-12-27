import type { TeamMember } from "@/app/(workspace)/[orgSlug]/owner/team-store";
import { calendarDate, monthIndex, recentMonths } from "@/lib/reporting-dates";

const adminAndFinanceRoles = new Set([
  "Owner", "Admin", "Organization Admin", "Finance Admin", "Finance Manager", "Finance", "Accountant", "Finance Viewer",
]);

export function getTeamMetrics(members: readonly TeamMember[], today: string) {
  const monthly = recentMonths(today).map(({ label }) => ({ label, total: 0, active: 0, pending: 0, adminFinance: 0 }));
  const currentMonth = monthIndex(today);
  const quarterStart = currentMonth - (currentMonth % 3);
  let addedThisQuarter = 0;

  function bucket(date: string | undefined) {
    const month = date ? monthIndex(date) : currentMonth - monthly.length + 1;
    const index = Math.max(0, monthly.length - 1 - Math.max(0, currentMonth - month));
    return monthly[index];
  }

  for (const member of members) {
    const joined = calendarDate(member.joinedDate);
    const invited = calendarDate(member.invitedAt);
    const added = invited ?? joined;
    bucket(added).total += 1;
    if (added && added <= today && monthIndex(added) >= quarterStart) addedThisQuarter += 1;
    if (member.status === "Pending") bucket(invited).pending += 1;
    if (member.status === "Active") {
      const entry = bucket(joined ?? invited);
      entry.active += 1;
      if (adminAndFinanceRoles.has(member.role)) entry.adminFinance += 1;
    }
  }

  for (let index = 1; index < monthly.length; index += 1) {
    const current = monthly[index];
    const previous = monthly[index - 1];
    current.total += previous.total;
    current.active += previous.active;
    current.pending += previous.pending;
    current.adminFinance += previous.adminFinance;
  }

  return { monthly, addedThisQuarter, ...monthly[monthly.length - 1] };
}
