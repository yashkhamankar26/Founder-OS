"use client";

import { resendInvitation } from "@/app/(workspace)/[orgSlug]/owner/team-store";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { MetricSparkline, type MetricPoint } from "@/components/ui/metric-sparkline";
import { useReportingDate } from "@/hooks/use-reporting-date";
import { getTeamMetrics } from "./team-metrics";
import { getEmptyRoleCatalog, getRoleCatalog, subscribe } from "@/lib/workspace-state";
import {
  readTeam,
  saveTeam,
  subscribeToTeam,
  type TeamMember,
} from "@/app/(workspace)/[orgSlug]/owner/team-store";

const box =
  "rounded-[11px] border border-white/[0.12] bg-[linear-gradient(145deg,#1a1c1e,#141617)] shadow-[0_6px_20px_rgba(0,0,0,.18)]";
const emptyTeam: TeamMember[] = [];
function Metric({
  title,
  value,
  tag,
  note,
  color,
  points,
  chartDescription,
}: {
  title: string;
  value: string;
  tag: string;
  note?: string;
  color: string;
  points: MetricPoint[];
  chartDescription: string;
}) {
  return (
    <article
      className={
        box +
        " flex min-h-[112px] items-center justify-between gap-2 px-3 py-3 sm:px-4"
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
        <p className="mt-1.5 text-2xl font-bold">{value}</p>
        {note && <p className="mt-1 text-xs text-white/55">{note}</p>}
      </div>
      <MetricSparkline color={color} points={points} description={chartDescription} animationPrefix="team" className="h-10 w-[75px] shrink-0 sm:w-[94px]" />
    </article>
  );
}
function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-white/10 bg-[#1b1d1f] p-5 shadow-2xl"
      >
        <header className="mb-4 flex justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={close}>
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function Icon({ type }: { type: string }) {
  const d: Record<string, string> = {
    edit: "m12 4 4 4M3 16l4-.8L16 6a1.7 1.7 0 0 0-2.4-2.4l-9 9z",
    view: "M1.5 10s3.2-5.5 8.5-5.5 8.5 5.5 8.5 5.5-3.2 5.5-8.5 5.5-8.5-5.5-8.5-5.5Z",
    download: "M10 2v11m0 0 4-4m-4 4L6 9M3 14v3h14v-3",
    trash: "M3 5h14M7 5V3h6v2m-8 0 1 12h8l1-12",
    send: "m2 9 16-7-6 16-3-7zm7 2 9-9",
  };
  return (
    <svg
      viewBox="0 0 20 20"
      className={type === "view" ? "h-5 w-5" : "h-4 w-4"}
      fill="none"
    >
      <path
        d={d[type]}
        stroke={type === "trash" ? "#e87572" : "currentColor"}
        strokeWidth={type === "view" ? "1.8" : "1.4"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {type === "view" && (
        <circle
          cx="10"
          cy="10"
          r="2.2"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      )}
    </svg>
  );
}
function SmallAction({
  label,
  click,
  type,
}: {
  label: string;
  click: () => void;
  type: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={click}
      className={`grid h-8 w-8 place-items-center rounded-md border border-white/[0.1] ${
        type === "view" ? "text-white/85" : "text-white/60"
      } hover:bg-white/[0.08]`}
    >
      <Icon type={type} />
    </button>
  );
}
export default function OwnerTeamPage() {
  const router = useRouter();
  const { orgSlug } = useParams<{ orgSlug: string }>(),
    base = "/" + encodeURIComponent(orgSlug) + "/owner";
  const members = useSyncExternalStore(
    subscribeToTeam,
    readTeam,
    () => emptyTeam,
  );
  const catalog = useSyncExternalStore(subscribe, getRoleCatalog, getEmptyRoleCatalog);
  const roles = Array.from(new Set([...catalog.map(({ name }) => name), ...members.map(({ role }) => role)]));
  const today = useReportingDate();
  const metrics = useMemo(() => getTeamMetrics(members, today), [members, today]);
  const { total, active, pending, adminFinance, addedThisQuarter } = metrics;
  const points = (metric: "total" | "active" | "pending" | "adminFinance") => metrics.monthly.map((month) => ({ label: month.label, value: month[metric] }));
  const [tab, setTab] = useState("All"),
    [search, setSearch] = useState(""),
    [role, setRole] = useState("All roles"),
    [status, setStatus] = useState("All statuses"),
    [deleting, setDeleting] = useState<TeamMember | null>(null),
    [notice, setNotice] = useState("");
  const rows = useMemo(
    () =>
      members.filter((m) => {
        const q = (
            m.name +
            " " +
            m.email +
            " " +
            m.role +
            " " +
            m.department
          ).toLowerCase(),
          match =
            tab === "All" ||
            (tab === "Admins" &&
              ["Owner", "Admin", "Finance Admin"].includes(m.role)) ||
            (tab === "Finance" && m.role.toLowerCase().includes("finance")) ||
            (tab === "Members" &&
              m.status === "Active" &&
              ["Member", "Employee", "Accountant"].includes(m.role)) ||
            (tab === "Pending" && m.status === "Pending");
        return (
          match &&
          (!search || q.includes(search.toLowerCase())) &&
          (role === "All roles" || role === m.role) &&
          (status === "All statuses" || status === m.status)
        );
      }),
    [members, tab, search, role, status],
  );
  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2600);
  }
  function exportCsv(items = rows, name = "founder-os-team.csv") {
    const csv = [
        ["Name", "Email", "Role", "Department", "Last Active", "Status"],
        ...items.map((m) => [
          m.name,
          m.email,
          m.role,
          m.department,
          m.lastActive,
          m.status,
        ]),
      ]
        .map((r) => r.map((v) => '"' + v.replaceAll('"', '""') + '"').join(","))
        .join("\r\n"),
      url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function remove() {
    if (!deleting) return;
    if (!(await saveTeam(members.filter((m) => m.id !== deleting.id)))) return;
    setDeleting(null);
  }
  const actions = (
    <>
      <Link
        href={`${base}/team/roles`}
        className="inline-flex h-9 items-center rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 text-xs hover:bg-white/[0.06]"
      >
        Manage Roles
      </Link>
      <Link
        href={base + "/team/invite"}
        className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#20b987] px-3 text-xs font-medium text-white transition hover:bg-[#36c99b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        + Invite Member
      </Link>
    </>
  );
  return (
    <OwnerWorkspacePage
      activePage="Team"
      title="Team"
      description="Manage workspace members, roles, and access permissions."
      actions={actions}
      contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[16px] lg:py-[7px]"
    >
      <style jsx global>
        {
          ".team-line{stroke-dasharray:1;stroke-dashoffset:1;animation:team-draw 1.1s ease both}.team-fill{transform-origin:bottom;animation:team-rise .85s ease-out both}@keyframes team-draw{to{stroke-dashoffset:0}}@keyframes team-rise{from{transform:scaleY(.12);opacity:.2}to{transform:scaleY(1);opacity:1}}@media(prefers-reduced-motion:reduce){.team-line,.team-fill{animation:none!important;stroke-dashoffset:0!important}}"
        }
      </style>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <Metric
          title="Total Members"
          value={String(total)}
          tag={`${addedThisQuarter > 0 ? "+" : ""}${addedThisQuarter} this quarter`}
          color="#4acb8c"
          points={points("total")}
          chartDescription="Current team records by invitation or join month, cumulative"
        />
        <Metric
          title="Active Members"
          value={String(active)}
          tag="Active"
          color="#5ca5ed"
          points={points("active")}
          chartDescription="Currently active members by join month, cumulative"
        />
        <Metric
          title="Pending Invites"
          value={String(pending)}
          note={pending ? "Awaiting acceptance" : "No pending invitations"}
          tag={pending ? "Pending" : "Clear"}
          color="#f0b34f"
          points={points("pending")}
          chartDescription="Currently pending invitations by invitation month, cumulative"
        />
        <Metric
          title="Admin & Finance"
          value={String(adminFinance)}
          note="Owner, admin, and finance"
          tag="Active roles"
          color="#b173e0"
          points={points("adminFinance")}
          chartDescription="Active owner, admin, and finance roles by join month, cumulative"
        />
      </div>
      <section className={box + " mt-3 overflow-hidden p-2 sm:p-2"}>
        <h2 className="mb-1 text-base font-semibold leading-5">Team Members</h2>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Team member groups"
            className="flex h-[31px] overflow-x-auto rounded-lg border border-white/[0.1] bg-[#191a1b]"
          >
            {["All", "Admins", "Finance", "Members", "Pending"].map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={
                  "whitespace-nowrap rounded-md px-2.5 py-1 text-sm leading-5 " +
                  (tab === t
                    ? "bg-white/[0.1] text-white"
                    : "text-white/60 hover:text-white")
                }
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative w-full min-w-[190px] max-w-[278px]">
              <svg
                viewBox="0 0 20 20"
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45"
                fill="none"
              >
                <circle
                  cx="8.5"
                  cy="8.5"
                  r="5.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="m12.5 12.5 4 4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search team members..."
                aria-label="Search team members"
                className="h-[31px] w-full rounded-lg border border-white/[0.12] bg-[#191a1b] py-1 pl-8 pr-2.5 text-xs text-white outline-none placeholder:text-white/45 focus:border-[#35c99a] focus:ring-1 focus:ring-[#35c99a]/40"
              />
            </div>
            <select
              aria-label="Filter role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="h-[31px] cursor-pointer rounded-lg border border-white/[0.12] bg-[#191a1b] px-2.5 text-xs text-white outline-none focus:border-[#35c99a] focus:ring-1 focus:ring-[#35c99a]/40"
            >
              <option className="bg-[#191a1b] text-white">All roles</option>
              {roles
                .filter((r) => r !== "Owner")
                .map((r) => (
                  <option key={r} className="bg-[#191a1b] text-white">
                    {r}
                  </option>
                ))}
            </select>
            <select
              aria-label="Filter status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-[31px] cursor-pointer rounded-lg border border-white/[0.12] bg-[#191a1b] px-2.5 text-xs text-white outline-none focus:border-[#35c99a] focus:ring-1 focus:ring-[#35c99a]/40"
            >
              <option className="bg-[#191a1b] text-white">All statuses</option>
              <option className="bg-[#191a1b] text-white">Active</option>
              <option className="bg-[#191a1b] text-white">Pending</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="bg-white/[0.055] text-left text-white/55">
                {[
                  "Member",
                  "Role",
                  "Department",
                  "Last Active",
                  "Status",
                  "Actions",
                ].map((x) => (
                  <th key={x} className="px-3 py-3 font-medium">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => (
                <tr
                  key={m.id}
                  className="border-b border-white/[0.1] last:border-0 hover:bg-white/[0.025]"
                >
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white"
                        style={{
                          background: [
                            "linear-gradient(135deg,#74dfa8,#176647)",
                            "linear-gradient(135deg,#57d6ee,#2156a8)",
                            "linear-gradient(135deg,#ca8cf4,#6037a0)",
                            "linear-gradient(135deg,#95a6b6,#303b4a)",
                            "linear-gradient(135deg,#f6c76f,#8b571b)",
                          ][i % 5],
                        }}
                      >
                        {m.name
                          .split(/\s+/)
                          .map((w) => w[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </span>
                      <div>
                        <p className="whitespace-nowrap font-medium">
                          {m.name}
                        </p>
                        <p className="whitespace-nowrap text-xs text-white/55">
                          {m.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={
                        "whitespace-nowrap rounded-full px-2.5 py-1 " +
                        (m.role === "Owner"
                          ? "bg-[#147c58] text-[#b8ffe2]"
                          : m.role.includes("Finance") ||
                              m.role === "Accountant"
                            ? "bg-[#285c91] text-[#cbe8ff]"
                            : m.role === "Admin"
                              ? "bg-[#6035a0] text-[#e3cfff]"
                              : "bg-[#4b4d50] text-white/90")
                      }
                    >
                      {m.role}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {m.department}
                  </td>
                  <td
                    className={
                      "whitespace-nowrap px-3 py-2 " +
                      (m.lastActive === "Online now" ? "text-[#74d69a]" : "")
                    }
                  >
                    {m.lastActive}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={
                        "rounded-full px-2.5 py-1 " +
                        (m.status === "Active"
                          ? "bg-[#165840] text-[#8de2b2]"
                          : "bg-[#664b16] text-[#f7c46b]")
                      }
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      {m.status === "Pending" ? (
                        <>
                          <button
                            onClick={async () => {
                              if (!(await resendInvitation(m))) return;
                              flash("Invite resent to " + m.email);
                            }}
                            className="flex h-8 items-center gap-1 rounded-md border border-white/[0.12] px-2 text-xs"
                          >
                            <Icon type="send" />
                            Resend
                          </button>
                          <button
                            onClick={() =>
                              saveTeam(members.filter((x) => x.id !== m.id))
                            }
                            className="h-8 rounded-md border border-white/[0.12] px-2 text-xs text-[#e7a398]"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <SmallAction
                            label="Edit member"
                            click={() => router.push(`${base}/team/${encodeURIComponent(m.id)}/edit`)}
                            type="edit"
                          />
                          <Link
                            href={`${base}/team/${encodeURIComponent(m.id)}`}
                            aria-label={`View ${m.name}`}
                            title={`View ${m.name}`}
                            className="grid h-8 w-8 place-items-center rounded-md border border-white/[0.1] text-white/60 hover:bg-white/[0.08]"
                          >
                            <Icon type="view" />
                          </Link>
                          <SmallAction
                            label="Export member"
                            click={() => exportCsv([m], m.id + ".csv")}
                            type="download"
                          />
                          <SmallAction
                            label="Remove member"
                            click={() => setDeleting(m)}
                            type="trash"
                          />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && (
          <p className="py-10 text-center text-sm text-white/55">
            No team members match these filters.
          </p>
        )}
        <p className="mt-2 text-[11px] text-white/45">
          Showing {rows.length} of {members.length} workspace members
        </p>
      </section>
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg"
        >
          {notice}
        </div>
      )}
      {deleting && (
        <Dialog title="Remove team member?" close={() => setDeleting(null)}>
          <p className="text-sm text-white/70">
            Remove {deleting.name} from this workspace?
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              onClick={() => setDeleting(null)}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              onClick={remove}
              className="rounded-lg bg-[#a43c38] px-3 py-2 text-sm"
            >
              Remove Member
            </button>
          </div>
        </Dialog>
      )}
    </OwnerWorkspacePage>
  );
}

