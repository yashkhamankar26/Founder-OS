"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CheckIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useEmployeeWorkspace } from "@/components/employee/employee-workspace-shell";
import { WorkspaceAvatar } from "@/components/ui/avatar";
import { api, errorMessage } from "@/lib/api";
import { calendarDate } from "@/lib/reporting-dates";

type Profile = {
  name: string; email: string; role: string; status: string; workspace: string;
  title?: string; department?: string; joinedDate?: string; phone: string; location: string;
  canReadExpenses: boolean; canSubmitExpenses: boolean;
};
const card = "min-w-0 rounded-xl border border-white/15 bg-[#171a1d] p-5";
const heading = "text-xl font-semibold";
const button = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-white/20 bg-[#131619] px-3.5 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-50";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 font-semibold! text-white hover:bg-emerald-800 disabled:opacity-50";
const field = "w-full min-w-0 rounded-md border border-transparent bg-transparent px-1 py-1 font-semibold text-white hover:border-white/15 focus:border-emerald-400 focus:outline-none";
const month = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export default function EmployeeProfilePage() {
  const { orgSlug } = useParams<{orgSlug:string}>();
  const router = useRouter();
  const { openPanel } = useEmployeeWorkspace();
  const endpoint = `/workspaces/${encodeURIComponent(orgSlug)}/employee-profile`;
  const [profile, setProfile] = useState<Profile>();
  const [busy, setBusy] = useState(false);
  const [passwordForm, setPasswordForm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    api<Profile>(endpoint).then(
      (result) => { if (active) setProfile(result); },
      (failure) => { if (active) setError(errorMessage(failure)); },
    );
    return () => { active = false; };
  }, [endpoint]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setProfile(await api<Profile>(endpoint, "PATCH", { phone: profile.phone, location: profile.location }));
      setNotice("Profile changes saved.");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    if (values.get("password") !== values.get("confirm")) {
      setError("New passwords must match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/auth/password", "POST", { currentPassword: values.get("current"), password: values.get("password") });
      router.replace("/login");
      router.refresh();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const joined = calendarDate(profile?.joinedDate);
  const permissions = [
    ...(profile?.canSubmitExpenses ? ["Submit Expenses", "Upload Receipts"] : []),
    ...(profile?.canReadExpenses ? ["View Own Claims", "Track Reimbursements"] : []),
  ];

  return (
    <section className="w-full space-y-4 px-4 py-6 text-white lg:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[30px] leading-tight font-bold">My Profile</h1>
          <p className="mt-1 text-[15px] text-white/65">Manage your personal information, payout account details, and security settings.</p>
        </div>
        <button className={primary} form="employee-profile" disabled={!profile || busy} type="submit"><CheckIcon size={18} aria-hidden="true" />Save Changes</button>
      </header>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-200">{notice}</p>}
      {!profile && !error && <p role="status" className="text-sm text-white/65">Loading profile…</p>}
      {profile && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={heading}>Profile Summary</h2>
              <span className="rounded-md border border-emerald-700/50 bg-emerald-950 px-2.5 py-1 text-sm text-emerald-300">{profile.status} Status</span>
            </div>
            <div className="mt-4 flex items-center gap-4">
              <button type="button" className="shrink-0 rounded-full text-white" aria-label="Change profile photo" onClick={() => openPanel("profile")}>
                <WorkspaceAvatar size={78} className="bg-[#243d3c] text-xl font-bold text-white">{profile.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</WorkspaceAvatar>
              </button>
              <div className="min-w-0">
                <p className="break-words text-[22px] font-bold">{profile.name}</p>
                <p className="mt-0.5 text-sm text-white/75">{[profile.title, profile.department].filter(Boolean).join(" · ") || profile.role}</p>
                <p className="text-sm text-white/75">{profile.workspace}</p>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] gap-2 border-t border-white/15 pt-4 text-[15px]">
              <dt className="text-white/65">Member since</dt><dd className="font-semibold">{joined ? month.format(new Date(joined)) : "Unavailable"}</dd>
              <dt className="text-white/65">Reporting Manager</dt><dd>Unavailable</dd>
            </dl>
          </section>

          <form id="employee-profile" className={card} onSubmit={save}>
            <h2 className={heading}>Personal Information</h2>
            <div className="mt-3 grid grid-cols-[minmax(92px,0.95fr)_minmax(0,1.8fr)] items-center gap-y-1 text-[15px]">
              <span className="text-white/65">Full Name</span><strong className="px-1 break-words">{profile.name}</strong>
              <span className="text-white/65">Work Email</span><strong className="px-1 break-words">{profile.email}</strong>
              <label className="text-white/65" htmlFor="employee-phone">Phone Number</label>
              <input id="employee-phone" type="tel" className={field} placeholder="Add phone number" maxLength={30} disabled={busy} value={profile.phone} onChange={(event) => setProfile({...profile, phone:event.target.value})} />
              <span className="text-white/65">Designation</span><strong className="px-1 break-words">{profile.title || "Unavailable"}</strong>
              <span className="text-white/65">Department</span><strong className="px-1 break-words">{profile.department || "Unavailable"}</strong>
              <label className="text-white/65" htmlFor="employee-location">Location</label>
              <input id="employee-location" className={field} placeholder="Add location" maxLength={120} disabled={busy} value={profile.location} onChange={(event) => setProfile({...profile, location:event.target.value})} />
            </div>
          </form>

          <section className={card + " min-h-[240px]"}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-4">
              <h2 className={heading}>Role &amp; Permissions</h2>
              <span className="rounded-lg border border-white/15 bg-[#2b2e34] px-2.5 py-1 text-sm">{profile.role}</span>
            </div>
            <ul className="mt-4 flex flex-wrap gap-2">
              {permissions.map((permission) => <li key={permission} className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#2b2e34] px-2.5 py-1 text-sm"><CheckIcon size={15} aria-hidden="true" />{permission}</li>)}
            </ul>
            <p className="mt-4 text-sm text-white/65">Role managed by Organization Admin</p>
          </section>

          <section className={card}>
            <h2 className={heading}>Payout &amp; Security</h2>
            <dl className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1.85fr)] gap-3 text-[15px]">
              <dt className="text-white/65">Verified Payout Account</dt><dd>Verified payout details are unavailable.</dd>
            </dl>
            <button type="button" className={button + " mt-5"} aria-expanded={passwordForm} aria-controls="employee-password" onClick={() => { setError(""); setPasswordForm(!passwordForm); }}>Change Password</button>
            <p className="mt-3 flex items-center gap-2 text-sm text-white/70"><ShieldCheckIcon size={18} aria-hidden="true" />Two-Factor Authentication (2FA) · Unavailable</p>
            {passwordForm && (
              <form id="employee-password" className="mt-4 grid gap-3 border-t border-white/10 pt-4" onSubmit={changePassword}>
                <label className="grid gap-1 text-sm">Current password<input name="current" type="password" autoComplete="current-password" required className={field + " border-white/20!"} /></label>
                <label className="grid gap-1 text-sm">New password<input name="password" type="password" autoComplete="new-password" required className={field + " border-white/20!"} /></label>
                <label className="grid gap-1 text-sm">Confirm new password<input name="confirm" type="password" autoComplete="new-password" required className={field + " border-white/20!"} /></label>
                <div className="flex gap-2"><button className={primary} disabled={busy} type="submit">Update Password</button><button className={button} disabled={busy} type="button" onClick={() => setPasswordForm(false)}>Cancel</button></div>
              </form>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
