"use client";

import { api } from "@/lib/api";
import { Avatar } from "@/components/ui/avatar";
import { useImageUpload } from "@/hooks/use-image-upload";

import { getAccount, getWorkspace, readResource, saveResource, subscribe, workspaceAction } from "@/lib/workspace-state";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#191c1d,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.16)]";
const inputClass =
  "h-9 w-full rounded-lg border border-white/[.13] bg-[#202325] px-3 text-sm outline-none focus:border-emerald-400/60";
const storageKey = "founder-os-finance-user-profile";
type Profile = {
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  location: string;
  avatar: string;
  twoFactor: boolean;
};
const initial: Profile = {
  name: "", email: "", phone: "", designation: "Finance", department: "", location: "", avatar: "",
  twoFactor: true,
};
type ActiveSession = { id: string; device: string; createdAt: string; current: boolean };

function LineIcon({
  path,
  className = "h-5 w-5",
}: {
  path: string;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={path} />
    </svg>
  );
}

export default function FinanceProfilePage() {
  const workspace = useSyncExternalStore(subscribe, getWorkspace, () => undefined);
  const [profile, setProfile] = useState(() => ({ ...initial, ...readResource<Partial<Profile>>(storageKey, {}), name: readResource<Partial<Profile>>(storageKey, {}).name || getAccount()?.user.name || "", email: getAccount()?.user.email || "" }));
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const { uploadImage: uploadPhoto, isReading } = useImageUpload(
    (avatar) => setProfile((current) => ({ ...current, avatar })),
    setNotice,
  );
  useEffect(() => {
    void workspaceAction(() => api<ActiveSession[]>("/auth/sessions")).then((rows) => { if (rows) setSessions(rows); });
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isReading) return;
    if (!(await saveResource(storageKey, profile))) return;
    setNotice("Profile changes saved successfully.");
  }
  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 10) {
      setNotice("Password must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setNotice("Passwords do not match.");
      return;
    }
    const result = await workspaceAction(() => api("/auth/password", "POST", { currentPassword, password: newPassword }));
    if (result) window.location.assign("/login");
  }
  const fields = [
    { title: "Full Name", key: "name" },
    { title: "Work Email", key: "email" },
    { title: "Phone Number", key: "phone" },
    { title: "Designation", key: "designation" },
    { title: "Department", key: "department" },
    { title: "Location", key: "location" },
  ] as const;

  return (
    <main className="w-full min-w-0 space-y-3 px-3 pb-6 pt-4 text-white sm:px-4 lg:px-[17px]">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[25px] font-bold tracking-tight">My Profile</h1>
          <p className="text-sm text-white/60">
            Manage your personal details, account security, and workspace
            preferences.
          </p>
        </div>
        <div className="flex">
          <button
            data-workspace-button="primary"
            form="finance-profile"
            disabled={isReading}
            className="h-9 rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-4 text-sm font-semibold disabled:opacity-50"
          >
            ✓ Save Changes
          </button>
        </div>
      </header>
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
        >
          {notice}
        </p>
      )}
      <form
        id="finance-profile"
        onSubmit={save}
        className="grid gap-2.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <div className="space-y-3">
          <section className={`${panel} p-3 sm:p-4`}>
            <h2 className="text-xl">Profile Summary</h2>
            <div className="mt-4 flex items-center gap-4 border-b border-white/[.12] pb-4">
              <Avatar src={profile.avatar} size={86} label="Profile photo" className="border border-white/15 bg-gradient-to-br from-[#dce5ec] to-[#70859b] text-2xl font-semibold text-[#263140]">
                SP
              </Avatar>
              <div>
                <h3 className="text-2xl">{profile.name}</h3>
                <p className="text-white/60">
                  {profile.designation} • {profile.department} Department
                </p>
                {workspace?.name && <p className="text-white/60">{workspace.name}</p>}
                <label data-workspace-button="secondary" className="mt-2 inline-flex cursor-pointer rounded-md border border-white/[.14] px-2.5 py-1.5 text-xs hover:bg-white/[.06] focus-within:ring-2 focus-within:ring-emerald-400">
                  Upload New Photo
                  <input type="file" accept="image/*" onChange={uploadPhoto} className="sr-only" />
                </label>
              </div>
            </div>
            <div className="space-y-3.5 pt-4 text-base">
              <p className="flex items-center gap-3">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0"><path d="M12 2.5 21 6v5.5c0 5.3-3.8 8.8-9 10.5-5.2-1.7-9-5.2-9-10.5V6l9-3.5Z" fill="#20b982"/><path d="m7.8 11.8 2.7 2.7 5.8-6" fill="none" stroke="#073a2b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                <span className="rounded-md border border-emerald-400/30 bg-emerald-500/20 px-2 py-1 text-emerald-300">
                  Active Status
                </span>
              </p>
              <p className="flex items-center gap-3 text-white/80">
                <LineIcon
                  path="M8 3v3m8-3v3M4 8h16M5 5h14v16H5z"
                  className="h-6 w-6 shrink-0 text-white/55"
                />
                Member since Jan 2025
              </p>
              <p className="flex items-center gap-3 text-white/80">
                <LineIcon
                  path="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-5v6m3-3h-6"
                  className="h-6 w-6 shrink-0 text-white/55"
                />
                Direct Report: Organization Owner
              </p>
            </div>
          </section>
          <section className={`${panel} min-h-[290px] p-3 sm:p-4`}>
            <h2 className="text-xl">Role &amp; Permissions</h2>
            <h3 className="mt-2 text-lg">Read-only role access</h3>
            <div className="mt-2 rounded-lg border border-white/[.12] bg-white/[.025] p-3">
              <p>Finance Manager</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  "Approve Expenses",
                  "Manage Accounts",
                  "View Financial Reports",
                  "Reconcile Ledger",
                ].map((item) => (
                  <span
                    key={item}
                    className="rounded-md border border-white/[.12] bg-white/[.08] px-2 py-1 text-sm"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
            <p className="mt-2 text-sm text-white/50">
              Role managed by Organization Owner
            </p>
          </section>
        </div>
        <div className="space-y-3">
          <section className={`${panel} p-3 sm:p-4`}>
            <h2 className="text-xl">Personal Information</h2>
            <div className="mt-3 space-y-3">
              {fields.map(({ title, key }) => (
                <div key={key} className={key === "department" ? "border-t border-white/[.12] pt-3" : ""}>
                  <label className={`grid gap-1 text-sm text-white/85 ${key === "name" ? "grid-cols-1" : "sm:grid-cols-[120px_1fr] sm:items-center"}`}>
                    <span className={key === "name" ? "mb-0.5" : ""}>{title}</span>
                    <input required={key === "name" || key === "email"} type={key === "email" ? "email" : "text"} value={profile[key]} onChange={(event) => setProfile((current) => ({ ...current, [key]: event.target.value }))} className={inputClass}/>
                  </label>
                </div>
              ))}
            </div>
          </section>
          <section className={`${panel} p-3 sm:p-4`}>
            <h2 className="text-xl">Security &amp; Active Sessions</h2>
            <h3 className="mt-3 text-lg">
              A. Password &amp; Two-Factor Authentication
            </h3>
            <button
              data-workspace-button="secondary"
              type="button"
              onClick={() => setPasswordOpen(true)}
              className="mt-2 rounded-md border border-white/[.14] bg-white/[.04] px-3 py-1.5 text-sm hover:bg-white/[.08]"
            >
              ♙　Change Password
            </button>
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-white/[.12] px-3 py-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-md bg-amber-500/15 text-amber-300">
                <LineIcon path="M7 10V7a5 5 0 0 1 10 0v3m-12 0h14v11H5z" />
              </span>
              <span className="flex-1 text-sm">
                Email verification{" "}<span className="ml-1 text-xs text-emerald-300">Verified with a one-time code</span>
              </span>
            </div>
            <h3 className="mt-4 text-lg">B. Active Sessions</h3>
            <div className="mt-2 divide-y divide-white/[.1]">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="flex flex-wrap items-center gap-2 py-2.5 text-sm"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${session.current ? "bg-emerald-400" : "bg-amber-400"}`}
                  />
                  <span className="flex-1">
                    {session.device}{" "}
                    <span className="text-white/50">({new Date(session.createdAt).toLocaleString()})</span>
                  </span>
                  {session.current ? (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-xs text-emerald-300">
                      Current Session
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        const result = await workspaceAction(() => api("/auth/sessions/" + session.id, "DELETE"));
                        if (!result) return;
                        setSessions((current) =>
                          current.filter((item) => item.id !== session.id),
                        );
                        setNotice(`${session.device} session revoked.`);
                      }}
                      className="text-blue-300 hover:text-blue-200"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </form>
      {passwordOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPasswordOpen(false);
          }}
        >
          <form
            onSubmit={updatePassword}
            className="w-full max-w-md space-y-3 rounded-xl border border-white/15 bg-[#171a1b] p-5 shadow-2xl"
          >
            <h2 className="text-lg font-semibold">Change Password</h2>
            <label className="block text-sm">Current password<input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass + " mt-1"} /></label>
            <label className="block text-sm">
              New password
              <input
                required
                minLength={10}
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="block text-sm">
              Confirm password
              <input
                required
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                type="button"
                onClick={() => setPasswordOpen(false)}
                className="h-9 rounded-lg border border-white/15 px-4 text-sm"
              >
                Cancel
              </button>
              <button data-workspace-button="primary" className="h-9 rounded-lg bg-emerald-500 px-4 text-sm font-semibold">
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
