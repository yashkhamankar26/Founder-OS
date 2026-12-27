"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { accessLabels, roleModules } from "@/config/roles";
import { getEmptyRoleCatalog, getRoleCatalog, subscribe } from "@/lib/workspace-state";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  readTeam,
  saveTeam,
  type TeamMember,
} from "@/app/(workspace)/[orgSlug]/owner/team-store";
const field =
  "mt-1.5 h-10 w-full rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 text-sm outline-none focus:border-[#35c99a]";
const box =
  "rounded-xl border border-white/[0.13] bg-[linear-gradient(145deg,#1b1d1f,#151718)] p-4";
export default function InviteMemberPage({
  workspace = "owner",
}: {
  workspace?: "owner" | "admin";
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>(),
    router = useRouter(),
    base = "/" + encodeURIComponent(orgSlug) + `/${workspace}/team`;
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [department, setDepartment] = useState(""),
    [title, setTitle] = useState(""),
    [roleId, setRoleId] = useState("finance"),
    [expiry, setExpiry] = useState("7 days"),
    [welcome, setWelcome] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const roleOptions = useSyncExternalStore(subscribe, getRoleCatalog, getEmptyRoleCatalog);
  const selectedRole = roleOptions.find((role) => role.assignable && role.id === roleId) ?? roleOptions.find((role) => role.assignable);
  function saveDraft() {
    localStorage.setItem(
      "founder-os-team-invite-draft",
      JSON.stringify({
        name,
        email,
        department,
        title,
        roleId: selectedRole?.id,
        expiry,
        welcome,
      }),
    );
    setNotice("Invitation draft saved.");
    setTimeout(() => setNotice(""), 3000);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!selectedRole) {
      setError("Choose a role you can assign.");
      return;
    }
    const team = readTeam();
    if (
      team.some((m) => m.email.toLowerCase() === email.trim().toLowerCase())
    ) {
      setError("This email is already on the team.");
      return;
    }
    if (team.length >= 15) {
      setError("No workspace seats are available.");
      return;
    }
    const member: TeamMember = {
      id: "INV-" + crypto.randomUUID(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: selectedRole.system ? selectedRole.name : selectedRole.id,
      department,
      lastActive: "Invited just now",
      status: "Pending",
      title,
      expiry,
      welcomeMessage: welcome,
    };
    if (!(await saveTeam([...team, member]))) return;
    localStorage.removeItem("founder-os-team-invite-draft");
    router.push(base);
  }
  const actions = (
    <>
      <button
        data-workspace-button="secondary"
        type="button"
        onClick={saveDraft}
        className="h-9 rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 text-xs text-white"
      >
        Save as Draft
      </button>
      <button
        data-workspace-button="primary"
        type="submit"
        form="invite"
        disabled={!selectedRole}
        className="h-9 rounded-lg bg-[#20b987] px-3 text-xs font-semibold text-white"
      >
        Send Invitation
      </button>
    </>
  );
  return (
    <OwnerWorkspacePage
      showNavbar={workspace === "owner"}
      activePage="Team"
      title={
        <div className="flex flex-wrap items-center gap-4">
          <Link
            data-workspace-button="secondary"
            href={base}
            className="rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 py-2 text-sm font-normal text-white"
          >
            ← Back to Team
          </Link>
          <span>Invite Team Member</span>
        </div>
      }
      description="Send workspace invitations, assign organization roles, and configure module access."
      breadcrumbExtra="Invite Member"
      actions={actions}
      contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[20px] lg:py-[8px]"
    >
      {workspace === "admin" && (
        <div className="mb-4">
          <p className="mb-3 text-xs text-white/55">Workspace&nbsp; / &nbsp;Team Members&nbsp; / &nbsp;Invite Member</p>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h1 className="text-2xl font-bold">Invite Team Member</h1><p className="mt-1 text-sm text-white/60">Send workspace invitations, assign organization roles, and configure module access.</p></div>
            <div className="flex flex-wrap gap-2">{actions}</div>
          </div>
        </div>
      )}
      <form
        id="invite"
        onSubmit={submit}
        className="grid items-start gap-4 xl:grid-cols-[1.65fr_.95fr]"
      >
        <section className={box}>
          <h2 className="mb-4 text-base font-semibold">
            Member Details &amp; Role Assignment
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["Full Name", name, setName],
                ["Work Email", email, setEmail],
                ["Department", department, setDepartment],
                ["Designation / Job Title", title, setTitle],
              ] as const
            ).map(([label, value, set]) => (
              <label key={label} className="text-sm">
                {label}
                <input
                  required
                  type={label === "Work Email" ? "email" : "text"}
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  className={field}
                />
              </label>
            ))}
          </div>
          <h3 className="mb-2 mt-5 text-sm font-medium">
            Assigned Workspace Role
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {roleOptions.map((option) => {
              const selected = selectedRole?.id === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={!option.assignable}
                  onClick={() => setRoleId(option.id)}
                  aria-pressed={selected}
                  className={`min-h-[88px] rounded-2xl border p-3 text-left transition ${selected ? "border-[#2fc89a] bg-[#103a2e] ring-1 ring-[#2fc89a]/50" : !option.assignable ? "cursor-not-allowed border-white/[0.12] bg-white/[0.025] text-white/50" : "border-white/[0.13] bg-white/[0.015] hover:border-white/25"}`}
                >
                  <span className="flex items-center gap-2">
                    <span className="rounded-full bg-white/[0.14] px-3 py-1 text-sm font-medium">
                      {option.name}
                    </span>
                    {!option.assignable && (
                      <svg
                        viewBox="0 0 20 20"
                        role="img"
                        aria-label="Protected role"
                        fill="none"
                        className="ml-auto h-4 w-4 shrink-0 text-white/70"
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
                    )}
                    {selected && (
                      <span className="ml-auto text-emerald-400">✓</span>
                    )}
                  </span>
                  <span className="mt-2 block text-xs text-white/70">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
          {!selectedRole && <p className="mt-2 text-sm text-white/65">There are no roles you can assign.</p>}
          <label className="mt-3 block text-sm">
            Personal Welcome Message{" "}
            <span className="text-white/50">(Optional)</span>
            <textarea
              rows={3}
              value={welcome}
              onChange={(e) => setWelcome(e.target.value)}
              className={field + " h-auto py-2"}
            />
          </label>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-300">
              {error}
            </p>
          )}
        </section>
        <aside className="grid gap-4">
          <section className={box}>
            <h2 className="text-base font-semibold">
              Role Permissions Preview
            </h2>
            <p className="mt-1 text-sm text-white/60">
              {selectedRole?.name ?? "Choose a role"}
            </p>
            <ul className="mt-4 space-y-3 border-t border-white/10 pt-4">
              {selectedRole && roleModules.map(({ id, title }) => (
                <li key={id} className="flex justify-between gap-2 text-sm">
                  {title}
                  <span className="text-white/65">{accessLabels[selectedRole.access[id] ?? "none"]}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className={box}>
            <h2 className="text-base font-semibold">
              Invitation Summary &amp; Seat Usage
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-white/55">Workspace</dt>
                <dd>TechNova Solutions</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-white/55">Plan Seats</dt>
                <dd>{Math.max(9, readTeam().length + 3)} of 15 seats used</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-white/55">Invite Expiry</dt>
                <dd>
                  <select
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    className="bg-transparent text-right"
                  >
                    {["1 day", "3 days", "7 days", "14 days", "30 days"].map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-white/55">Invited Member</dt>
                <dd className="text-right">
                  {name} · {email}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-white/55">Assigned Role</dt>
                <dd>{selectedRole?.name ?? "—"}</dd>
              </div>
            </dl>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Link
                data-workspace-button="secondary"
                href={base}
                className="rounded-lg border border-white/15 px-3 py-2 text-center text-sm text-white"
              >
                Cancel
              </Link>
              <button
                data-workspace-button="primary"
                type="submit"
                disabled={!selectedRole}
                className="rounded-lg bg-[#20b987] px-3 py-2 text-sm font-semibold text-white"
              >
                Send Invitation
              </button>
            </div>
          </section>
        </aside>
      </form>
      {notice && (
        <p
          role="status"
          className="fixed bottom-5 right-5 rounded-lg bg-[#173328] px-4 py-3 text-sm text-emerald-100"
        >
          {notice}
        </p>
      )}
    </OwnerWorkspacePage>
  );
}
