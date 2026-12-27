"use client";
import Link from "next/link";
import { TeamRolePermissions } from "./team-role-permissions";
import { useParams } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { MetricSparkline, type MetricPoint } from "@/components/ui/metric-sparkline";
import { useReportingDate } from "@/hooks/use-reporting-date";
import { readExpenses } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { readInvoices } from "@/app/(workspace)/[orgSlug]/owner/invoices/invoice-store";
import { readTransactions } from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";
import { subscribe } from "@/lib/workspace-state";
import {
  readTeam,
  saveTeam,
  subscribeToTeam,
  type TeamMember,
} from "@/app/(workspace)/[orgSlug]/owner/team-store";
import { getTeamMemberMetrics } from "./team-member-metrics";
const empty: never[] = [];
const emptyRows = () => empty;
const box =
  "rounded-xl border border-white/[0.12] bg-[linear-gradient(145deg,#1a1c1e,#141617)] shadow-[0_6px_20px_rgba(0,0,0,.18)]";
const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const money = (amount: number) => "₹" + rupees.format(amount);
const roleColor = (role: string) =>
  role === "Owner"
    ? "bg-[#147c58] text-[#b8ffe2]"
    : role.includes("Finance")
      ? "bg-[#6339a2] text-[#ead8ff]"
      : role === "Accountant"
        ? "bg-[#285c91] text-[#cbe8ff]"
        : "bg-[#4b4d50] text-white/90";
function Metric({
  title,
  value,
  note,
  tag,
  color,
  trend,
}: {
  title: string;
  value: string;
  note: string;
  tag: string;
  color: string;
  trend?: { points: MetricPoint[]; description: string };
}) {
  return (
    <article
      className={
        box +
        " flex min-h-[108px] items-center justify-between gap-2 px-3 py-3 sm:px-4"
      }
    >
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[13px]">{title}</h2>
          <span
            className="rounded-full bg-white/[0.08] px-2 py-1 text-[10px]"
            style={{ color }}
          >
            {tag}
          </span>
        </div>
        <p className="mt-1.5 text-[22px] font-semibold">{value}</p>
        <p className="text-xs text-white/55">{note}</p>
      </div>
      {trend && (
        <MetricSparkline
          points={trend.points}
          description={trend.description}
          color={color}
          animationPrefix="member"
        />
      )}
    </article>
  );
}

export default function TeamMemberDetailsPage({
  memberId,
}: {
  memberId: string;
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>(),
    base = "/" + encodeURIComponent(orgSlug) + "/owner/team";
  const members = useSyncExternalStore(
    subscribeToTeam,
    readTeam,
    emptyRows,
  );
  const member = members.find((record) => String(record.id) === memberId);
  if (!member)
    return (
      <OwnerWorkspacePage activePage="Team" title="Member not found">
        <Link href={base} className="text-sm text-emerald-300">
          ← Back to Team
        </Link>
        <p className="mt-4 text-sm text-white/60">
          This member record could not be found.
        </p>
      </OwnerWorkspacePage>
    );
  return <MemberDetails key={member.id} member={member} members={members} base={base} />;
}

function MemberDetails({ member, members, base }: { member: TeamMember; members: TeamMember[]; base: string }) {
  const expenses = useSyncExternalStore(subscribe, readExpenses, emptyRows);
  const invoices = useSyncExternalStore(subscribe, readInvoices, emptyRows);
  const transactions = useSyncExternalStore(subscribe, readTransactions, emptyRows);
  const today = useReportingDate();
  const metrics = useMemo(
    () => getTeamMemberMetrics(member, members, expenses, invoices, transactions, today),
    [member, members, expenses, invoices, transactions, today],
  );
  const [confirm, setConfirm] = useState(false),
    [notice, setNotice] = useState("");
  const currentMember = member;
  const { name, securityMfa: mfa } = currentMember;
  function flash(s: string) {
    setNotice(s);
    setTimeout(() => setNotice(""), 3000);
  }
  async function reset() {
    const update = {
      ...currentMember,
      resetRequestedAt: new Date().toISOString(),
    };
    if (!(await saveTeam(
      members.map((x) => (x.id === currentMember.id ? update : x)),
    ))) return;
    flash("Password reset request recorded for " + currentMember.email);
  }
  async function suspend() {
    const next = {
      ...currentMember,
      status:
        currentMember.status === "Suspended"
          ? ("Active" as const)
          : ("Suspended" as const),
      lastActive:
        currentMember.status === "Suspended"
          ? currentMember.lastActive
          : "Access suspended",
    };
    if (!(await saveTeam(
      members.map((x) => (x.id === currentMember.id ? next : x)),
    ))) return;
    setConfirm(false);
    flash(
      next.status === "Suspended"
        ? "Member access suspended"
        : "Member access restored",
    );
  }
  const actions = (
    <>
      <button
        onClick={reset}
        className="h-9 rounded-lg border border-white/15 bg-[#191a1b] px-3 text-sm"
      >
        Reset Password
      </button>
      <Link
        href={`${base}/${encodeURIComponent(member.id)}/edit`}
        className="inline-flex h-9 items-center rounded-lg border border-white/15 bg-[#191a1b] px-3 text-sm"
      >
        Edit Member &amp; Role
      </Link>
      <button
        onClick={() => setConfirm(true)}
        className="h-9 rounded-lg border border-[#a94c46] px-3 text-sm text-[#e37c73]"
      >
        {member.status === "Suspended" ? "Restore Access" : "Suspend Access"}
      </button>
    </>
  );
  const { activity } = metrics;
  return (
    <OwnerWorkspacePage
      activePage="Team"
      title=""
      breadcrumbExtra={name}
      actions={actions}
      contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[16px] lg:py-[7px]"
    >
      <style jsx global>
        {
          ".member-line{stroke-dasharray:1;stroke-dashoffset:1;animation:memdraw 1s ease both}.member-fill{transform-origin:bottom;animation:memrise .8s ease-out both}@keyframes memdraw{to{stroke-dashoffset:0}}@keyframes memrise{from{transform:scaleY(.1);opacity:.2}to{transform:scaleY(1);opacity:1}}@media(prefers-reduced-motion:reduce){.member-line,.member-fill{animation:none!important;stroke-dashoffset:0!important}}"
        }
      </style>
      <Link
        href={base}
        className="mb-3 inline-flex rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 py-2 text-sm hover:bg-white/[0.06]"
      >
        ← Back to Team
      </Link>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="grid h-[60px] w-[60px] place-items-center rounded-full bg-gradient-to-br from-sky-400 to-blue-800 text-xl font-semibold">
          {name
            .split(/\s+/)
            .map((x) => x[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()}
        </span>
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
            {name}
            <span
              className={
                "rounded-full px-2.5 py-1 text-xs " + roleColor(member.role)
              }
            >
              {member.role}
            </span>
            <span
              className={
                "rounded-full px-2.5 py-1 text-xs " +
                (member.status === "Active"
                  ? "bg-[#165840] text-[#8de2b2]"
                  : "bg-[#664b16] text-[#f7c46b]")
              }
            >
              {member.status}
            </span>
          </h1>
          <p className="text-sm text-white/60">
            {member.department} • {member.title || member.role} • Last active{" "}
            {member.lastActive}
          </p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <Metric
          title="Assigned Role"
          value={member.role}
          note={member.scope || "All organization records"}
          tag="Assigned role"
          color="#b173e0"
        />
        <Metric
          title="Expenses Reviewed"
          value={metrics.expensesReviewed.toLocaleString("en-IN")}
          note={money(metrics.approvedAmount) + " approved"}
          tag="This month"
          color="#4acb8c"
          trend={{ points: metrics.expensePoints, description: "Distinct expenses reviewed by this member in each of the last six months" }}
        />
        <Metric
          title="Invoices With Payments"
          value={metrics.invoicesPaid.toLocaleString("en-IN")}
          note={money(metrics.collected) + " in payments recorded"}
          tag="This month"
          color="#5ca5ed"
          trend={{ points: metrics.invoicePoints, description: "Distinct invoices with payments recorded by this member in each of the last six months" }}
        />
        <Metric
          title="Security & MFA"
          value={mfa === undefined ? "Unknown" : mfa ? "Enabled" : "Off"}
          note={mfa === undefined ? "No MFA status recorded" : "Multi-factor authentication"}
          tag="Current status"
          color={mfa ? "#56c984" : "#a6a6a6"}
        />
      </div>
      <div className="mt-3 grid items-start gap-3 xl:grid-cols-[1.65fr_.8fr]">
        <section className={box + " p-3 sm:p-3.5"}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              Effective Role Permissions
            </h2>
            <Link href={base + "/team/roles"} className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10">Manage Roles</Link>
          </div>
          <div className="mb-3"><TeamRolePermissions roleId={member.roleId} /></div>
          <div className="flex items-center justify-between rounded-xl border border-white/[0.1] p-3 text-sm text-white/45">
            <span>♙ Organization Ownership &amp; Billing</span>
            <span>Restricted to Workspace Owner</span>
          </div>
        </section>
        <aside className="grid gap-3">
          <section className={box + " p-3.5"}>
            <h2 className="mb-2 text-lg font-semibold">
              Member Information &amp; Access
            </h2>
            <dl className="space-y-1.5 text-sm">
              {[
                ["Full Name", member.name],
                ["Email", member.email],
                ["Phone", member.phone || "—"],
                ["Department", member.department],
                ["Employee ID", member.employeeId || member.id],
                ["Joined Date", member.joinedDate || "—"],

              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <dt className="shrink-0 text-white/55">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className={box + " p-3.5"}>
            <h2 className="mb-3 text-lg font-semibold">
              Recent Workspace Activity
            </h2>
            {activity.length === 0 && <p className="text-sm text-white/60">No dated activity recorded.</p>}
            <ol className="space-y-3">
              {activity.map((a, i) => (
                <li key={a.id} className="flex gap-2.5 text-sm">
                  <span
                    className={
                      "mt-1 h-2.5 w-2.5 shrink-0 rounded-full " +
                      (i === 0 ? "bg-emerald-400" : "bg-white/35")
                    }
                  />
                  <p>
                    {a.text}
                    <span className="block text-white/50">— {a.when}</span>
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100"
        >
          {notice}
        </div>
      )}
      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-xl border border-white/10 bg-[#1b1d1f] p-5"
          >
            <h2 className="text-lg font-semibold">
              {member.status === "Suspended"
                ? "Restore access?"
                : "Suspend access?"}
            </h2>
            <p className="mt-2 text-sm text-white/65">
              {member.status === "Suspended" ? "Restore" : "Suspend"} sign-in
              access for {member.name}?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setConfirm(false)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={suspend}
                className="rounded-lg bg-[#a43c38] px-3 py-2 text-sm"
              >
                {member.status === "Suspended" ? "Restore" : "Suspend"}
              </button>
            </div>
          </section>
        </div>
      )}
    </OwnerWorkspacePage>
  );
}
