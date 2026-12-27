"use client";

import { useState, useSyncExternalStore } from "react";
import { TeamRolePermissions } from "./team-role-permissions";
import { getAccount, getEmptyRoleCatalog, getRoleCatalog, subscribe } from "@/lib/workspace-state";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DashboardIcon } from "@/app/(workspace)/[orgSlug]/admin/admin-shell";
import {
  readTeam,
  saveTeam,
  subscribeToTeam,
  type TeamMember,
} from "@/app/(workspace)/[orgSlug]/owner/team-store";

const panel =
  "rounded-[11px] border border-white/[.12] bg-[linear-gradient(145deg,#171919,#121414)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const money = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;

function Kpi({
  title,
  value,
  note,
  icon,
  color,
}: {
  title: string;
  value: string;
  note: string;
  icon: "team" | "expenses" | "transactions" | "reports";
  color: string;
}) {
  return (
    <article className={`rounded-[10px] border p-3 ${color}`}>
      <div className="flex items-center justify-between gap-2 text-[12px]">
        <span className="font-medium">{title}</span>
        <span className="grid h-7 w-7 place-items-center rounded-md bg-white/15">
          <DashboardIcon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <strong className="mt-1 block text-[22px] leading-tight">{value}</strong>
      <p className="mt-1 text-[11px] text-white/65">{note}</p>
    </article>
  );
}

const emptyTeam: TeamMember[] = [];

export default function AdminTeamMemberDetailsPage({
  memberId,
}: {
  memberId: string;
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const listPath = `/${encodeURIComponent(orgSlug)}/admin/team`;
  const members = useSyncExternalStore(subscribeToTeam, readTeam, () => emptyTeam);
  const member = members.find((item) => String(item.id) === memberId);
  const catalog = useSyncExternalStore(subscribe, getRoleCatalog, getEmptyRoleCatalog);
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [form, setForm] = useState({
    name: member?.name ?? "",
    email: member?.email ?? "",
    department: member?.department ?? "",
    title: member?.title ?? "",
    phone: member?.phone ?? "",
  });
  if (!member)
    return (
      <div className="px-4 py-8 text-white">
        <p className="text-xs text-white/55">
          Workspace&nbsp; / &nbsp;Team Members
        </p>
        <h1 className="mt-4 text-2xl font-semibold">Member not found</h1>
        <p className="mt-1 text-sm text-white/60">
          No team member record exists for {memberId}.
        </p>
        <Link
          data-workspace-button="secondary"
          href={listPath}
          className="mt-5 inline-flex rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/[.06]"
        >
          ← Back to Team
        </Link>
      </div>
    );
  const currentMember = member;
  const canManage = member.email !== getAccount()?.user.email && catalog.some(({ id, assignable }) => id === member.roleId && assignable);

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2500);
  }
  async function saveMember() {
    if (!form.name.trim() || !form.email.trim()) return;
    if (!(await saveTeam(
      members.map((item) =>
        item.id === currentMember.id
          ? {
              ...item,
              name: form.name.trim(),
              email: form.email.trim(),
              department: form.department,
              title: form.title.trim(),
              phone: form.phone.trim(),
            }
          : item,
      ),
    ))) return;
    setEditing(false);
    flash("Member details updated.");
  }
  async function deactivate() {
    const status =
      currentMember.status === "Suspended" ? "Active" : "Suspended";
    if (!(await saveTeam(
      members.map((item) =>
        item.id === currentMember.id
          ? {
              ...item,
              status,
              lastActive:
                status === "Suspended" ? "Access suspended" : "Online now",
            }
          : item,
      ),
    ))) return;
    setConfirmDeactivate(false);
    flash(
      status === "Suspended"
        ? "Member access deactivated."
        : "Member access restored.",
    );
  }
  const initials = member.name
    .split(/\s+/)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const defaultActivities = [
    { text: "Submitted expense AWS Hosting (₹12,500)", when: "2h ago" },
    {
      text: "Updated customer contact details for TechNova Solutions",
      when: "Yesterday",
    },
    { text: "Completed onboarding checklist", when: "3d ago" },
  ];

  return (
    <div className="bg-[#0c0d0d] px-3 py-3 text-white sm:px-4 lg:px-[14px]">
      <p className="mb-3 text-[12px] text-white/60">
        Workspace&nbsp; / &nbsp;
        <Link href={listPath} className="hover:text-white">
          Team Members
        </Link>
        &nbsp; / &nbsp;<span className="text-white">{member.name}</span>
      </p>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            data-workspace-button="secondary"
            href={listPath}
            className="inline-flex h-[32px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"
          >
            ← Back to Team
          </Link>
          <span className="grid h-[48px] w-[48px] place-items-center rounded-full bg-gradient-to-br from-sky-400 to-blue-800 text-[16px] font-semibold">
            {initials}
          </span>
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-[22px] font-bold">
              {member.name}
              <span className="rounded-full border border-blue-400/25 bg-blue-500/20 px-2 py-1 text-[10px] font-medium text-blue-200">
                {member.role}
              </span>
              <span
                className={`rounded-full border px-2 py-1 text-[10px] ${member.status === "Active" ? "border-emerald-400/25 bg-emerald-500/15 text-emerald-300" : "border-amber-400/25 bg-amber-500/15 text-amber-300"}`}
              >
                {member.status}
              </span>
            </h1>
            <p className="mt-0.5 text-[12px] text-white/60">
              {member.department} · {member.title ?? member.role} · Joined{" "}
              {member.joinedDate ?? "recently"}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {canManage && <>
          <button
            data-workspace-button="secondary"
            onClick={() => {
              setForm({
                name: member.name,
                email: member.email,
                department: member.department,
                title: member.title ?? "",
                phone: member.phone ?? "",
              });
              setEditing(true);
            }}
            className="inline-flex h-[32px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"
          >
            ✎ Edit Member
          </button>
          <button
            onClick={() => setConfirmDeactivate(true)}
            className="inline-flex h-[32px] items-center gap-2 rounded-[7px] border border-rose-400/40 bg-rose-950/30 px-3 text-[12px] text-rose-300 hover:bg-rose-900/30"
          >
            ♙{" "}
            {member.status === "Suspended"
              ? "Reactivate Member"
              : "Deactivate Member"}
          </button>
          </>}
        </div>
      </div>
      <div className="mb-[10px] grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
        <Kpi
          title="Workspace Role"
          value={member.role}
          note="Standard operational access"
          icon="team"
          color="border-[#37a980] bg-gradient-to-br from-[#12563f] to-[#164e3f] text-[#e9fff5]"
        />
        <Kpi
          title="Department"
          value={member.department}
          note={
            member.department === "Development"
              ? "Engineering & Product team"
              : `${member.department} team`
          }
          icon="team"
          color="border-[#447fbd] bg-gradient-to-br from-[#163c65] to-[#1c4167] text-[#edf6ff]"
        />
        <Kpi
          title="Expense Claims"
          value={String(member.expensesReviewed ?? 4)}
          note={`${money(member.expensesApproved ?? 18200)} submitted this month`}
          icon="expenses"
          color="border-[#b68a37] bg-gradient-to-br from-[#583e13] to-[#52390f] text-[#fff6db]"
        />
        <Kpi
          title="Active Tasks"
          value={String(member.activeTasks ?? 11)}
          note="3 due this week"
          icon="reports"
          color="border-[#79529a] bg-gradient-to-br from-[#4c2855] to-[#482650] text-[#fff1ff]"
        />
      </div>
      <div className="grid items-start gap-[12px] xl:grid-cols-[minmax(0,1.65fr)_minmax(310px,.98fr)]">
        <section className={`${panel} p-4`}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold">
              Operational Access &amp; Module Permissions
            </h2>
          </div>
          <TeamRolePermissions roleId={member.roleId} />
        </section>
        <div className="grid gap-[10px]">
          <section className={`${panel} p-4`}>
            <h2 className="mb-2 text-[15px] font-semibold">
              Member Information
            </h2>
            <dl className="space-y-1 text-[12px]">
              {[
                ["Full Name", member.name],
                ["Work Email", member.email],
                ["Phone", member.phone ?? "—"],
                ["Department", member.department],
                ["Employee ID", member.employeeId ?? member.id],
                ["Joined Date", member.joinedDate ?? "—"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-3 border-b border-white/[.08] py-1.5 last:border-0"
                >
                  <dt className="text-white/55">{label}</dt>
                  <dd className="text-right">{value}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 py-1.5">
                <dt className="text-white/55">Account Status</dt>
                <dd>
                  <span
                    className={`rounded-full border px-2 py-1 text-[10px] ${member.status === "Active" ? "border-emerald-400/25 bg-emerald-500/15 text-emerald-300" : "border-amber-400/25 bg-amber-500/15 text-amber-300"}`}
                  >
                    {member.status}
                  </span>
                </dd>
              </div>
            </dl>
          </section>
          <section className={`${panel} p-4`}>
            <h2 className="mb-3 text-[15px] font-semibold">
              Recent Operational Activity
            </h2>
            <ol className="space-y-2.5">
              {(member.activities?.length
                ? member.activities
                : defaultActivities
              ).map((activity, index) => (
                <li
                  key={`${activity.text}-${index}`}
                  className="flex gap-2.5 text-[11px]"
                >
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${index === 0 ? "bg-[#45c89c]" : "bg-white/25"}`}
                  />
                  <p className="text-white/85">
                    {activity.text}
                    <span className="ml-1 whitespace-nowrap text-white/45">
                      {activity.when}
                    </span>
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg"
        >
          {notice}
        </div>
      )}
      {(editing || confirmDeactivate) && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[460px] rounded-xl border border-white/15 bg-[#191b1b] p-5 shadow-2xl"
          >
            <h2 className="text-lg font-semibold">
              {editing
                ? "Edit Member"
                : member.status === "Suspended"
                  ? "Reactivate member?"
                  : "Deactivate member?"}
            </h2>
            {editing ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ["Full name", "name"],
                    ["Work email", "email"],
                    ["Department", "department"],
                    ["Job title", "title"],
                    ["Phone", "phone"],
                  ] as const
                ).map(([label, key]) => (
                  <label key={key} className="text-xs text-white/65">
                    {label}
                    <input
                      value={form[key]}
                      onChange={(event) =>
                        setForm({ ...form, [key]: event.target.value })
                      }
                      className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#111313] px-3 text-sm text-white outline-none focus:border-emerald-400/60"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-white/60">
                {member.status === "Suspended" ? "Restore" : "Deactivate"}{" "}
                workspace access for {member.name}?
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                onClick={() => {
                  setEditing(false);
                  setConfirmDeactivate(false);
                }}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/[.06]"
              >
                Cancel
              </button>
              <button
                data-workspace-button={editing || member.status === "Suspended" ? "primary" : undefined}
                onClick={editing ? saveMember : deactivate}
                className={`rounded-lg px-3 py-2 ${editing || member.status === "Suspended" ? "" : "bg-rose-700 hover:bg-rose-600"}`}
              >
                {editing
                  ? "Save Changes"
                  : member.status === "Suspended"
                    ? "Reactivate"
                    : "Deactivate"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
