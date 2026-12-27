"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { accessLabels, roleModules } from "@/config/roles";
import { getEmptyRoleCatalog, getRoleCatalog, subscribe } from "@/lib/workspace-state";
import {
  initialTeam,
  readTeam,
  saveTeam,
  subscribeToTeam,
  type TeamMember,
  type TeamStatus,
} from "@/app/(workspace)/[orgSlug]/owner/team-store";
const panel =
  "rounded-xl border border-white/[0.13] bg-[linear-gradient(145deg,#1b1d1f,#151718)] shadow-[0_6px_20px_rgba(0,0,0,.18)]";
const input =
  "mt-1.5 h-[35px] w-full rounded-lg border border-white/[0.14] bg-[#252729] px-3 text-sm text-white outline-none focus:border-[#35c99a]";
function TextField({
  label,
  name,
  value,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  value: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block min-w-0 text-sm font-medium">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={value}
        className={input}
      />
    </label>
  );
}
function LockIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="3.5"
        y="9"
        width="13"
        height="9"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M10 12.5v2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
export default function EditTeamMemberPage({ memberId }: { memberId: string }) {
  const { orgSlug } = useParams<{ orgSlug: string }>(),
    router = useRouter(),
    base = "/" + encodeURIComponent(orgSlug) + "/owner/team";
  const members = useSyncExternalStore(
      subscribeToTeam,
      readTeam,
      () => initialTeam,
    ),
    member = members.find(
      (m) => m.id === decodeURIComponent(memberId),
    ) as TeamMember;
  const memberRoles = useSyncExternalStore(subscribe, getRoleCatalog, getEmptyRoleCatalog);
  const [newRoleId, setNewRoleId] = useState<string>(),
    [confirm, setConfirm] = useState(false),
    [error, setError] = useState("");
  if (!member)
    return (
      <OwnerWorkspacePage activePage="Team" title="Member not found">
        <Link href={base} className="text-sm text-white">
          ← Back to Team
        </Link>
        <p className="mt-4 text-sm text-white/60">
          This member could not be found.
        </p>
      </OwnerWorkspacePage>
    );
  const detail = base + "/" + encodeURIComponent(member.id);
  const selectedRole = memberRoles.find(({ id }) => id === (newRoleId ?? member.roleId));
  const role = newRoleId ? selectedRole?.name ?? member.role : member.role;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget),
      email = String(d.get("email")).trim().toLowerCase();
    if (
      members.some((m) => m.id !== member.id && m.email.toLowerCase() === email)
    ) {
      setError("This email address is already used by another team member.");
      return;
    }
    const next: TeamMember = {
      ...member,
      name: String(d.get("name")).trim(),
      email,
      department: String(d.get("department")).trim(),
      title: String(d.get("title")).trim(),
      phone: String(d.get("phone")).trim(),
      status: String(d.get("status")) as TeamStatus,
      role: newRoleId && selectedRole && !selectedRole.system ? selectedRole.id : role,
    };
    if (!(await saveTeam(members.map((m) => (m.id === member.id ? next : m))))) return;
    router.push(detail);
  }
  async function remove() {
    if (!(await saveTeam(members.filter((m) => m.id !== member.id)))) return;
    router.push(base);
  }
  const actions = (
    <>
      <button
        type="button"
        onClick={() => setConfirm(true)}
        disabled={member.role === "Owner"}
        className="h-9 rounded-lg border border-[#a94c46] px-3 text-sm text-white disabled:opacity-40"
      >
        Remove Member
      </button>
      <Link
        href={detail}
        className="h-9 rounded-lg border border-white/15 bg-[#191a1b] px-3 py-2 text-sm text-white"
      >
        Discard Changes
      </Link>
      <button
        type="submit"
        form="member-edit"
        className="h-9 rounded-lg bg-[#20b987] px-3 text-sm font-medium text-white"
      >
        Save Changes
      </button>
    </>
  );
  return (
    <OwnerWorkspacePage
      activePage="Team"
      title="Edit Member & Role"
      description="Update the member profile and assigned workspace role."
      breadcrumbExtra={
        <>
          {member.name}
          <span className="mx-2">/</span>Edit
        </>
      }
      actions={actions}
      contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[20px] lg:py-[8px]"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={base}
          className="rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 py-2 text-sm text-white"
        >
          ← Back to Team
        </Link>
        <div className="flex items-center gap-2">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-blue-800 text-lg font-semibold">
            {member.name
              .split(/\s+/)
              .map((x) => x[0])
              .slice(0, 2)
              .join("")
              .toUpperCase()}
          </span>
          <h2 className="text-lg font-semibold">{member.name}</h2>
        </div>
      </div>
      <form
        id="member-edit"
        onSubmit={submit}
        className="grid items-start gap-4 xl:grid-cols-[1.65fr_.9fr]"
      >
        <section className={panel + " p-4 sm:p-[18px]"}>
          <h2 className="mb-3 text-lg font-semibold">
            Member Profile &amp; Role Configuration
          </h2>
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <TextField
              label="Full Name"
              name="name"
              value={member.name}
              required
            />
            <TextField
              label="Work Email"
              name="email"
              value={member.email}
              type="email"
              required
            />
            <label className="block text-sm font-medium">
              Department
              <select
                name="department"
                defaultValue={member.department}
                className={input}
              >
                {[
                  "Executive",
                  "Finance & Ops",
                  "Finance & Accounts",
                  "Accounting",
                  "Operations",
                  "Advisory / CA",
                  "Growth",
                  "Human Resources",
                  "Sales & Marketing",
                  "Engineering",
                  "General",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <TextField
              label="Designation / Title"
              name="title"
              value={member.title || member.role}
            />
            <TextField
              label="Phone Number"
              name="phone"
              value={member.phone || ""}
              type="tel"
            />
            <label className="block text-sm font-medium">
              Account Status
              <select
                name="status"
                defaultValue={member.status}
                className={input}
              >
                <option>Active</option>
                <option>Pending</option>
                <option>Suspended</option>
              </select>
            </label>
          </div>
          <h3 className="mb-2 mt-4 text-sm font-medium">
            Assigned Workspace Role
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {memberRoles.map((r) => (
              <button
                key={r.id}
                type="button"
                disabled={!r.assignable || member.roleId === "owner"}
                aria-pressed={selectedRole?.id === r.id}
                onClick={() => setNewRoleId(r.id)}
                className={
                  "rounded-xl border p-2.5 text-left text-white transition " +
                  (selectedRole?.id === r.id
                    ? "border-[#47c99b] bg-[#12352a] ring-1 ring-[#47c99b]/50"
                    : !r.assignable
                      ? "cursor-not-allowed border-white/10 bg-white/[0.04]"
                      : "border-white/[0.13] bg-white/[0.015] hover:border-white/25")
                }
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white/[0.13] px-2.5 py-1 text-sm">
                    {r.name}
                  </span>
                  {selectedRole?.id === r.id && r.assignable && (
                    <span className="ml-auto text-emerald-400">✓</span>
                  )}
                  {!r.assignable && (
                    <LockIcon className="ml-auto h-4 w-4 shrink-0 text-white/70" />
                  )}
                </div>
                <p className="mt-1.5 text-xs text-white/65">
                  {r.description}
                </p>
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-300">
              {error}
            </p>
          )}
        </section>
        <aside className="grid gap-4">
          <section className={panel + " p-4"}>
            <h2 className="text-lg font-semibold">
              Role Permissions &amp; Guardrails
            </h2>
            <p className="mt-1 text-sm text-white/60">{role}</p>
            {selectedRole && <ul className="mt-3 space-y-2 border-b border-white/10 pb-3 text-sm">
              {roleModules.map(({ id, title }) => <li key={id} className="flex justify-between gap-2">
                {title}<span className="text-white/65">{accessLabels[selectedRole.access[id] ?? "none"]}</span>
              </li>)}
            </ul>}
            <p className="mt-3 text-sm text-white/50">
              <LockIcon className="mr-2 inline-block h-4 w-4 align-[-3px]" />
              Workspace Ownership &amp; Billing – Protected
            </p>
          </section>
          <section className={panel + " p-4"}>
            <h2 className="mb-4 text-lg font-semibold">
              Impact &amp; Audit Summary
            </h2>
            <dl className="space-y-2.5 text-sm">
              {[
                [
                  "Member",
                  member.name + " • " + (member.employeeId || member.id),
                ],
                ["Current Role", member.role],
                [
                  "New Role",
                  role + (role === member.role ? " (Unchanged)" : ""),
                ],
                ["Last Updated", role === member.role ? "Just now" : "On save"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <dt className="text-white/55">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 rounded-lg bg-[#1d2b39] p-2.5 text-xs text-blue-100">
              ⓘ Changes take effect immediately on next active session.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Link
                href={detail}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm text-white"
              >
                Cancel
              </Link>
              <button
                type="submit"
                className="rounded-lg bg-[#20b987] px-3 py-2 text-sm text-white"
              >
                Save Changes
              </button>
            </div>
          </section>
        </aside>
      </form>
      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-xl border border-white/10 bg-[#1b1d1f] p-5"
          >
            <h2 className="text-lg font-semibold">Remove team member?</h2>
            <p className="mt-2 text-sm text-white/65">
              Remove {member.name} from this workspace? This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirm(false)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={remove}
                className="rounded-lg bg-[#a43c38] px-3 py-2 text-sm text-white"
              >
                Remove Member
              </button>
            </div>
          </section>
        </div>
      )}
    </OwnerWorkspacePage>
  );
}
