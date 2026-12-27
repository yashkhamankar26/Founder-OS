"use client";

import { getAccount, readWorkspaceStorage, saveWorkspaceStorage, workspaceAction } from "@/lib/workspace-state";
import { api } from "@/lib/api";
import { Avatar } from "@/components/ui/avatar";
import { useImageUpload } from "@/hooks/use-image-upload";

import { useEffect, useState } from "react";
import { DashboardIcon } from "@/app/(workspace)/[orgSlug]/admin/admin-shell";

type ProfileSettings = {
  fullName: string;
  email: string;
  phone: string;
  department: string;
  employeeId: string;
  timezone: string;
  dateFormat: string;
  avatar: string;
  twoFactor: boolean;
  notifications: Record<string, boolean>;
};

const defaults: ProfileSettings = {
  fullName: "Vikram Deshmukh",
  email: "vikram.admin@technova.in",
  phone: "+91 98230 61480",
  department: "Operations & Administration",
  employeeId: "EMP-001",
  timezone: "Asia/Kolkata (IST, UTC+05:30)",
  dateFormat: "DD MMM YYYY (e.g. 12 Oct 2026)",
  avatar: "",
  twoFactor: true,
  notifications: {
    "Overdue Invoice Alerts": true,
    "Pending Expense Review Alerts": true,
    "New Customer Follow-up Reminders": true,
    "Team Invitation Updates": true,
    "Weekly Operational Summary": false,
  },
};

const storageKey = "founder-os-admin-profile";
const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] p-4 shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const input =
  "h-[35px] w-full rounded-[7px] border border-white/[.13] bg-[#161919] px-2.5 text-[12px] text-white outline-none focus:border-[#32bd92] disabled:cursor-not-allowed disabled:text-white/50";

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-[21px] w-[38px] shrink-0 rounded-full transition-colors ${checked ? "bg-[#26c493]" : "bg-white/20"}`}
    >
      <span
        className={`absolute top-[3px] h-[15px] w-[15px] rounded-full bg-white shadow transition-all ${checked ? "left-[20px]" : "left-[3px]"}`}
      />
    </button>
  );
}

export default function AdminProfilePage() {
  const [profile, setProfile] = useState<ProfileSettings>(defaults);
  const [savedProfile, setSavedProfile] = useState<ProfileSettings>(defaults);
  const [notice, setNotice] = useState("");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [password, setPassword] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [sessionsEnded, setSessionsEnded] = useState(false);
  const { uploadImage: uploadPhoto, isReading, cancelUpload } = useImageUpload(
    (photo) => update("avatar", photo),
    flash,
  );

  useEffect(() => {
    try {
      const raw = readWorkspaceStorage(storageKey);
      {
        const user = getAccount()?.user;
        const stored = { ...defaults, fullName: user?.name || "", email: user?.email || "", phone: "", employeeId: "",
          ...(raw ? JSON.parse(raw) : {}), twoFactor: true } as ProfileSettings;
        // Hydrate persisted browser settings after the server-rendered default state.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setProfile(stored);
        setSavedProfile(stored);
      }
    } catch {
      setNotice("Profile settings could not be loaded.");
    }
  }, []);

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  }

  async function saveProfile() {
    if (isReading) return;
    if (!(await saveWorkspaceStorage(storageKey, JSON.stringify(profile)))) return;
    setSavedProfile(profile);
    flash("Profile settings saved.");
  }

  function resetChanges() {
    cancelUpload();
    setProfile(savedProfile);
    flash("Unsaved changes have been reset.");
  }

  function update<K extends keyof ProfileSettings>(
    key: K,
    value: ProfileSettings[K],
  ) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.next.length < 10) {
      flash("Use a password with at least 10 characters.");
      return;
    }
    if (password.next !== password.confirm) {
      flash("The new passwords do not match.");
      return;
    }
    const result = await workspaceAction(() => api("/auth/password", "POST", { currentPassword: password.current, password: password.next }));
    if (result) window.location.assign("/login");
  }

  const notifications = [
    [
      "Overdue Invoice Alerts",
      "Notify when client invoices are 3+ days overdue",
    ],
    [
      "Pending Expense Review Alerts",
      "Alert when team submissions await admin approval",
    ],
    [
      "New Customer Follow-up Reminders",
      "Weekly summary of customers pending follow-up",
    ],
    [
      "Team Invitation Updates",
      "Notify when team members accept workspace invites",
    ],
    [
      "Weekly Operational Summary",
      "Receive a weekly digest of workspace activity",
    ],
  ] as const;

  return (
    <main className="bg-[#0c0d0d] px-3 py-3 text-white sm:px-4 lg:px-[14px]">
      <div className="mb-3 text-[12px] text-white/60">
        <p>
          Dashboard&nbsp; / &nbsp;Account&nbsp; / &nbsp;
          <span className="text-white">My Profile</span>
        </p>
      </div>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-bold tracking-[-.025em]">
            My Profile
          </h1>
          <p className="mt-0.5 text-[13px] text-white/60">
            Manage your personal account details, security preferences, and
            workspace notifications.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={resetChanges}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/[.14] bg-[#191a1a] px-4 text-[13px] text-white hover:bg-white/[.07]"
          >
            <DashboardIcon name="close" className="h-4 w-4" />
            Reset Changes
          </button>
          <button
            data-workspace-button="primary"
            type="button"
            onClick={saveProfile}
            disabled={isReading}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#26c493] px-4 text-[13px] font-medium text-white hover:bg-[#3ad5a4] disabled:opacity-50"
          >
            <DashboardIcon name="reports" className="h-4 w-4" />
            Save Profile
          </button>
        </div>
      </header>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.72fr)_minmax(330px,.9fr)]">
        <section className={panel}>
          <h2 className="text-[14px] font-semibold">
            Personal Information &amp; Account Details
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-white/[.1] pb-4">
            <Avatar src={profile.avatar} size={102} label="Profile photo" className="bg-gradient-to-br from-[#ffd887] to-[#d5923b] text-[28px] font-semibold text-[#3b2915] ring-1 ring-white/10">
              VD
            </Avatar>
            <div className="min-w-[210px] flex-1">
              <h2 className="text-[24px] font-bold leading-tight">
                {profile.fullName}
              </h2>
              <span className="mt-1 inline-flex rounded-full border border-violet-300/20 bg-violet-500/15 px-2 py-1 text-[10px] text-violet-200">
                ♡&nbsp; Organization Admin
              </span>
              <p className="mt-1 text-[11px] text-white/55">
                TechNova Solutions • Active since Jun 2024
              </p>
              <label data-workspace-button="secondary" className="mt-3 inline-flex h-[29px] cursor-pointer items-center gap-2 rounded-[7px] border border-white/[.14] px-2.5 text-[11px] hover:bg-white/[.06]">
                <DashboardIcon name="profile" className="h-3.5 w-3.5" />
                Upload New Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={uploadPhoto}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
          <div className="mt-4 grid gap-x-3 gap-y-3 sm:grid-cols-2">
            <label className="text-[11px]">
              Full Name
              <input
                className={`${input} mt-1`}
                value={profile.fullName}
                onChange={(event) => update("fullName", event.target.value)}
              />
            </label>
            <label className="text-[11px]">
              Work Email
              <input
                className={`${input} mt-1`}
                type="email"
                value={profile.email}
                onChange={(event) => update("email", event.target.value)}
              />
            </label>
            <label className="text-[11px]">
              Phone Number
              <input
                className={`${input} mt-1`}
                value={profile.phone}
                onChange={(event) => update("phone", event.target.value)}
              />
            </label>
            <label className="text-[11px]">
              Department
              <div className="relative mt-1">
                <input className={input} value={profile.department} disabled />
                <span className="absolute right-3 top-2.5 text-white/55">
                  ♙
                </span>
              </div>
            </label>
            <label className="text-[11px]">
              Assigned Role
              <div className="relative mt-1">
                <input className={input} value="Organization Admin" disabled />
                <span className="absolute right-3 top-2.5 text-white/55">
                  ♙
                </span>
              </div>
              <span className="mt-1 block text-[10px] text-white/45">
                Role changes require Workspace Owner approval
              </span>
            </label>
            <label className="text-[11px]">
              Employee ID
              <input
                className={`${input} mt-1`}
                value={profile.employeeId}
                onChange={(event) => update("employeeId", event.target.value)}
              />
            </label>
            <label className="text-[11px]">
              Timezone
              <select
                className={`${input} mt-1`}
                value={profile.timezone}
                onChange={(event) => update("timezone", event.target.value)}
              >
                {[
                  "Asia/Kolkata (IST, UTC+05:30)",
                  "America/Los_Angeles (PST)",
                  "Europe/London (GMT)",
                  "Asia/Singapore (SGT)",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px]">
              Date Format
              <select
                className={`${input} mt-1`}
                value={profile.dateFormat}
                onChange={(event) => update("dateFormat", event.target.value)}
              >
                {[
                  "DD MMM YYYY (e.g. 12 Oct 2026)",
                  "MM/DD/YYYY (e.g. 10/12/2026)",
                  "YYYY-MM-DD (e.g. 2026-10-12)",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <aside className="grid gap-3">
          <section className={panel}>
            <h2 className="text-[14px] font-semibold">
              Security &amp; Authentication
            </h2>
            <div className="mt-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[12px]">Email verification</p>
                <span
                  className={`mt-1 inline-flex rounded-full px-2 py-1 text-[10px] ${profile.twoFactor ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-white/60"}`}
                >
                  Verified
                </span>
                <p className="mt-0.5 text-[10px] text-white/50">
                  Verified with a one-time code
                </p>
              </div>
            </div>
            <button
              data-workspace-button="secondary"
              type="button"
              onClick={() => setPasswordOpen(true)}
              className="mt-3 flex h-[29px] w-full items-center justify-center gap-2 rounded-[7px] border border-white/[.14] text-[11px] text-white hover:bg-white/[.05]"
            >
              ♙&nbsp; Change Password
            </button>
            <div className="mt-3 border-t border-white/[.1] pt-3">
              <p className="text-[12px] font-medium">Active Sessions</p>
              <p className="mt-2 text-[11px]">
                {sessionsEnded
                  ? "No other active sessions"
                  : "Current session"}
              </p>
              <p className="text-[10px] text-white/50">
                <span className="text-emerald-300">● Active Now</span>
              </p>
              {!sessionsEnded && (
                <button
                  type="button"
                  onClick={async () => {
                    const result = await workspaceAction(() => api("/auth/sessions", "DELETE"));
                    if (!result) return;
                    setSessionsEnded(true);
                    flash("Signed out all other sessions.");
                  }}
                  className="mt-2 text-[10px] text-white hover:text-white"
                >
                  Log out of all other devices
                </button>
              )}
            </div>
          </section>
          <section className={panel}>
            <h2 className="text-[14px] font-semibold">
              Operational Notification Preferences
            </h2>
            <p className="mt-0.5 text-[10px] text-white/50">
              Choose which alerts you receive via email and dashboard
            </p>
            <div className="mt-3 space-y-3">
              {notifications.map(([title, description]) => (
                <div
                  key={title}
                  className="flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[11px]">{title}</p>
                    <p className="mt-0.5 text-[10px] text-white/50">
                      {description}
                    </p>
                  </div>
                  <Switch
                    checked={profile.notifications[title] ?? false}
                    onChange={() =>
                      update("notifications", {
                        ...profile.notifications,
                        [title]: !profile.notifications[title],
                      })
                    }
                    label={`Toggle ${title}`}
                  />
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg"
        >
          {notice}
        </div>
      )}
      {passwordOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <form
            onSubmit={changePassword}
            className="w-full max-w-[390px] rounded-xl border border-white/15 bg-[#171919] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Change Password</h2>
              <button
                type="button"
                onClick={() => setPasswordOpen(false)}
                aria-label="Close"
                className="text-white hover:text-white"
              >
                ×
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {(
                [
                  ["current", "Current Password"],
                  ["next", "New Password"],
                  ["confirm", "Confirm New Password"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block text-xs text-white/65">
                  {label}
                  <input
                    required
                    type="password"
                    value={password[key]}
                    onChange={(event) =>
                      setPassword((current) => ({
                        ...current,
                        [key]: event.target.value,
                      }))
                    }
                    className={`${input} mt-1`}
                    minLength={key === "current" ? undefined : 8}
                  />
                </label>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                type="button"
                onClick={() => setPasswordOpen(false)}
                className="rounded-lg border border-white/15 px-3 py-2 text-xs text-white"
              >
                Cancel
              </button>
              <button
                data-workspace-button="primary"
                type="submit"
                className="rounded-lg bg-[#26c493] px-3 py-2 text-xs font-medium text-white"
              >
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
