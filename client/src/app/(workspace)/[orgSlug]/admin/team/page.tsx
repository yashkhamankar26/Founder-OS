"use client";

import { resendInvitation } from "@/app/(workspace)/[orgSlug]/owner/team-store";

import { useMemo, useState, useSyncExternalStore } from "react";
import { getAccount, getEmptyRoleCatalog, getRoleCatalog, subscribe } from "@/lib/workspace-state";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DashboardIcon, useAdminShell } from "../admin-shell";
import {
  readTeam,
  saveTeam,
  subscribeToTeam,
  type TeamMember,
} from "../../owner/team-store";

const adminSeed: TeamMember[] = [
  { id: "MEM-1001", name: "Aarav Mehta", email: "aarav@technova.in", role: "Owner / Founder", department: "Executive", lastActive: "Online now", status: "Active", joinedDate: "Jan 10, 2024", title: "Founder" },
  { id: "MEM-1002", name: "Rahul Sharma", email: "rahul@technova.in", role: "Member", department: "Development", lastActive: "Online now", status: "Active", joinedDate: "Feb 14, 2024", title: "Software Engineer" },
  { id: "MEM-1003", name: "Sneha Patel", email: "sneha@technova.in", role: "Finance Manager", department: "Finance", lastActive: "12 mins ago", status: "Active", joinedDate: "Mar 02, 2024", title: "Finance Manager" },
  { id: "MEM-1004", name: "Amit Kumar", email: "amit@technova.in", role: "Member", department: "Operations", lastActive: "2 hours ago", status: "Active", joinedDate: "Apr 18, 2024", title: "Operations Associate" },
  { id: "MEM-1005", name: "Kavita Nair", email: "kavita@technova.in", role: "Member", department: "Design", lastActive: "Invited 10d ago", status: "Pending", joinedDate: "Nov 28, 2026", title: "Product Designer" },
  { id: "MEM-1006", name: "Rohan Verma", email: "rohan@technova.in", role: "Member", department: "Development", lastActive: "Invited 4d ago", status: "Pending", joinedDate: "Dec 04, 2026", title: "Developer" },
  { id: "MEM-1007", name: "Priya Nair", email: "priya@technova.in", role: "Finance Manager", department: "Finance", lastActive: "Yesterday", status: "Active", joinedDate: "May 20, 2024", title: "Senior Accountant" },
  { id: "MEM-1008", name: "Vikram Desai", email: "vikram@technova.in", role: "Member", department: "Operations", lastActive: "Yesterday", status: "Active", joinedDate: "Jun 12, 2024", title: "Operations Analyst" },
  { id: "MEM-1009", name: "Ananya Iyer", email: "ananya@technova.in", role: "Member", department: "Design", lastActive: "3 hours ago", status: "Active", joinedDate: "Jul 08, 2024", title: "UX Designer" },
];

const fieldClass = "mt-1 h-10 w-full rounded-lg border border-white/[.13] bg-[#151718] px-3 text-sm text-white outline-none focus:border-[#31bd91]";
const gradients = ["from-[#1e694e] to-[#205344]", "from-[#35414d] to-[#252b31]", "from-[#24677a] to-[#2d4173]", "from-[#4b3660] to-[#30314e]", "from-[#9c713c] to-[#66451f]", "from-[#626d7d] to-[#343d48]"];

function Metric({ title, value, caption, color, icon }: { title: string; value: string; caption: string; color: string; icon: "team" | "userPlus" | "notifications" | "sparkle" }) {
  return <div className={`rounded-[11px] border p-3 ${color}`}><div className="flex items-center justify-between text-[13px]"><span>{title}</span><span className="grid h-7 w-7 place-items-center rounded-md bg-white/15"><DashboardIcon name={icon} className="h-4 w-4" /></span></div><strong className="mt-1 block text-[25px] leading-none">{value}</strong><p className="mt-2 text-[12px] text-white/65">{caption}</p></div>;
}

function ActionIcon({ name }: { name: "view" | "edit" | "mail" | "trash" }) {
  const path: Record<typeof name, React.ReactNode> = {
    view: <><path d="M2 10s2.8-5 8-5 8 5 8 5-2.8 5-8 5-8-5-8-5Z"/><circle cx="10" cy="10" r="2"/></>,
    edit: <path d="m12.8 4.2 3 3M3 17l3.5-.7L16.3 6.5a2.1 2.1 0 0 0-3-3L3.5 13.3 3 17Z"/>,
    mail: <><rect x="2" y="4" width="16" height="12" rx="2"/><path d="m3 6 7 5 7-5"/></>,
    trash: <><path d="M3 5h14M8 5V3h4v2m3 0-.7 12H5.7L5 5m3 3v6m4-6v6"/></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">{path[name]}</svg>;
}

export default function AdminTeamPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const { query: globalQuery } = useAdminShell();
  const members = useSyncExternalStore(subscribeToTeam, () => readTeam(adminSeed), () => adminSeed);
  const catalog = useSyncExternalStore(subscribe, getRoleCatalog, getEmptyRoleCatalog);
  const assignable = catalog.filter((item) => item.assignable);
  const canEdit = (member: TeamMember) => member.email !== getAccount()?.user.email && assignable.some(({ id }) => id === member.roleId);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All Departments");
  const [role, setRole] = useState("All Roles");
  const [status, setStatus] = useState("All Status");
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<TeamMember | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", department: "", role: "" });
  const base = `/${encodeURIComponent(orgSlug)}/admin`;

  const active = members.filter((member) => member.status === "Active").length;
  const pending = members.filter((member) => member.status === "Pending").length;
  const departments = Array.from(new Set(members.map((member) => member.department).filter((item) => item !== "Executive")));
  const allDepartments = Array.from(new Set(members.map((member) => member.department)));
  const roles = Array.from(new Set([...catalog.map(({ name }) => name), ...members.map((member) => member.role)]));
  const editRoles = Array.from(new Set([selected?.role ?? "", ...assignable.filter(({ system }) => system).map(({ name }) => name)]));
  const filtered = useMemo(() => {
    const query = `${globalQuery} ${search}`.trim().toLowerCase();
    return members.filter((member) => `${member.name} ${member.email} ${member.department} ${member.role}`.toLowerCase().includes(query) && (department === "All Departments" || member.department === department) && (role === "All Roles" || member.role === role) && (status === "All Status" || (status === "Invited" ? member.status === "Pending" : member.status === status)));
  }, [members, globalQuery, search, department, role, status]);
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  function exportDirectory() {
    const csv = [["Name", "Email", "Department", "Role", "Joined Date", "Status"], ...filtered.map((member) => [member.name, member.email, member.department, member.role, member.joinedDate ?? "", member.status])].map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "founder-os-team-directory.csv"; anchor.click(); URL.revokeObjectURL(url);
  }
  function openMember(member: TeamMember, edit = false) {
    setSelected(member); setEditing(edit); setForm({ name: member.name, email: member.email, department: member.department, role: member.role });
  }
  async function saveMember() {
    if (!selected || !canEdit(selected) || !form.name.trim() || !form.email.trim()) return;
    if (!(await saveTeam(members.map((member) => member.id === selected.id ? { ...member, name: form.name.trim(), email: form.email.trim(), department: form.department, role: form.role } : member)))) return;
    setSelected(null); setNotice("Team member updated."); window.setTimeout(() => setNotice(""), 2500);
  }
  async function resend(member: TeamMember) {
    if (!(await resendInvitation(member))) return;
    setNotice(`Invitation resent to ${member.email}.`); window.setTimeout(() => setNotice(""), 2500);
  }
  async function cancelInvite(member: TeamMember) {
    if (!(await saveTeam(members.filter((item) => item.id !== member.id)))) return;
    setNotice(`Invitation for ${member.name} was cancelled.`); window.setTimeout(() => setNotice(""), 2500);
  }
  function initials(name: string) { return name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase(); }

  return <div className="bg-[#0c0d0d] px-3 py-3 text-white sm:px-4 lg:px-[14px]">
    <div className="mb-3 text-[12px] text-white/60">Workspace&nbsp; / &nbsp;<span className="text-white">Team Members</span></div>
    <header className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-[26px] font-bold tracking-[-.03em]">Team Members</h1><p className="mt-0.5 text-[14px] text-white/60">Manage your organization&apos;s directory, department assignments, and active member invitations.</p></div><div className="flex gap-2"><button data-workspace-button="secondary" onClick={exportDirectory} className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"><DashboardIcon name="receipt" className="h-4 w-4" />Export Directory</button>{assignable.length > 0 && <Link data-workspace-button="primary" href={`${base}/team/invite`} className="inline-flex h-[34px] items-center gap-2 rounded-[7px] bg-[#22c592] px-3 text-[12px] font-medium text-white hover:bg-[#31d2a1]"><DashboardIcon name="plus" className="h-4 w-4" />Invite Member</Link>}</div></header>
    <div className="mb-[10px] grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
      <Metric title="Total Members" value={String(members.length)} caption="+2 joined this month" icon="team" color="border-[#37a980] bg-gradient-to-br from-[#12563f] to-[#164e3f] text-[#e9fff5]" />
      <Metric title="Active Members" value={String(active)} caption="Currently active in workspace" icon="userPlus" color="border-[#447fbd] bg-gradient-to-br from-[#163c65] to-[#1c4167] text-[#edf6ff]" />
      <Metric title="Pending Invitations" value={String(pending)} caption="Awaiting acceptance" icon="notifications" color="border-[#b68a37] bg-gradient-to-br from-[#583e13] to-[#52390f] text-[#fff6db]" />
      <Metric title="Departments" value={String(departments.length)} caption={departments.join(", ") || "No departments yet"} icon="sparkle" color="border-[#79529a] bg-gradient-to-br from-[#4c2855] to-[#482650] text-[#fff1ff]" />
    </div>
    <section className="rounded-[11px] border border-white/[.12] bg-[linear-gradient(145deg,#171919,#121414)] p-[12px] shadow-[0_5px_18px_rgba(0,0,0,.14)]">
      <div className="mb-[12px] flex flex-wrap items-center gap-2">
        <label className="flex h-[32px] w-full max-w-[324px] items-center gap-2 rounded-[7px] border border-white/[.12] bg-[#191a1a] px-[10px] text-white/55"><DashboardIcon name="search" className="h-4 w-4 shrink-0" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder="Search by name, email, or department..." aria-label="Search team members" className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-white/45" /></label>
        {[[department, setDepartment, "All Departments", allDepartments], [role, setRole, "All Roles", roles], [status, setStatus, "All Status", ["Active", "Invited", "Suspended"]]] .map(([value, setter, placeholder, options]) => <select key={placeholder as string} aria-label={placeholder as string} value={value as string} onChange={(event) => { (setter as (value: string) => void)(event.target.value); setPage(0); }} className="h-[32px] rounded-[7px] border border-white/[.12] bg-[#191a1a] px-2.5 text-[12px] text-white/85 outline-none focus:border-[#31bd91]"><option>{placeholder as string}</option>{(options as string[]).map((option) => <option key={option}>{option}</option>)}</select>)}
        <span className="ml-auto text-[11px] text-white/50">Showing {rows.length} of {filtered.length} members</span>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-left text-[12px]"><thead><tr className="bg-white/[.075] text-white/65"><th className="px-[11px] py-[9px] font-medium">Member</th><th className="px-[11px] py-[9px] font-medium">Department</th><th className="px-[11px] py-[9px] font-medium">Role</th><th className="px-[11px] py-[9px] font-medium">Joined Date</th><th className="px-[11px] py-[9px] font-medium">Status</th><th className="px-[11px] py-[9px] text-right font-medium">Actions</th></tr></thead><tbody>
        {rows.map((member, index) => <tr key={member.id} className="border-b border-white/[.1] last:border-0 hover:bg-white/[.025]"><td className="px-[11px] py-[8px]"><div className="flex items-center gap-2"><span className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradients[index % gradients.length]} text-[12px] font-medium`}>{initials(member.name)}</span><span><strong className="block text-[12px] font-medium">{member.name}</strong><small className="text-[11px] text-white/55">{member.email}</small></span></div></td><td className="whitespace-nowrap px-[11px] py-[8px]">{member.department}</td><td className="px-[11px] py-[8px]"><span className={`whitespace-nowrap rounded-full border px-2 py-1 text-[10px] ${member.role.toLowerCase().includes("finance") ? "border-violet-400/25 bg-violet-500/20 text-violet-200" : member.role.toLowerCase().includes("owner") ? "border-amber-400/25 bg-amber-500/20 text-amber-200" : "border-blue-400/25 bg-blue-500/15 text-blue-200"}`}>{member.role}</span></td><td className="whitespace-nowrap px-[11px] py-[8px]">{member.joinedDate ?? (member.status === "Pending" ? member.lastActive : "—")}</td><td className="px-[11px] py-[8px]"><span className={`rounded-full border px-2 py-1 text-[10px] ${member.status === "Active" ? "border-emerald-400/25 bg-emerald-500/15 text-emerald-300" : member.status === "Pending" ? "border-amber-400/25 bg-amber-500/15 text-amber-300" : "border-white/15 bg-white/10 text-white/65"}`}>{member.status === "Pending" ? "Invited" : member.status}</span></td><td className="px-[11px] py-[8px]"><div className="flex items-center justify-end gap-2 whitespace-nowrap">{member.status === "Pending" ? (canEdit(member) && <><button onClick={() => resend(member)} className="inline-flex items-center gap-1.5 text-[11px] text-white/80 hover:text-white"><ActionIcon name="mail" />Resend Invite</button><button onClick={() => cancelInvite(member)} className="ml-2 inline-flex items-center gap-1.5 text-[11px] text-white/80 hover:text-rose-300"><ActionIcon name="trash" />Cancel Invite</button></>) : <>
  <Link href={`${base}/team/${encodeURIComponent(member.id)}`} aria-label={`View ${member.name}`} title={`View ${member.name}`} className="group inline-flex h-7 items-center gap-0 whitespace-nowrap text-white/60 transition-colors hover:text-white focus-visible:text-white">
    <ActionIcon name="view" />
    <span className="max-w-0 overflow-hidden opacity-0 transition-all duration-200 group-hover:max-w-[76px] group-hover:pl-1 group-hover:opacity-100 group-focus-visible:max-w-[76px] group-focus-visible:pl-1 group-focus-visible:opacity-100">View Profile</span>
  </Link>
  {canEdit(member) && <button type="button" onClick={() => openMember(member, true)} className="inline-flex items-center gap-1 text-[11px] text-white/75 hover:text-white"><ActionIcon name="edit" />Edit</button>}
</>}</div></td></tr>)}
        {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-12 text-center text-sm text-white/50">No team members match these filters.</td></tr>}
      </tbody></table></div>
      <footer className="mt-2 flex items-center justify-between border-t border-white/[.08] pt-2 text-[11px] text-white/55"><span>Showing {filtered.length ? currentPage * pageSize + 1 : 0}–{Math.min((currentPage + 1) * pageSize, filtered.length)} of {filtered.length} members</span><div className="flex gap-1"><button data-workspace-button="secondary" disabled={currentPage === 0} onClick={() => setPage(0)} className="h-7 rounded border border-white/10 px-2 disabled:opacity-30">|‹</button><button data-workspace-button="secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} className="h-7 rounded border border-white/10 px-2 disabled:opacity-30">‹</button><span className="grid h-7 min-w-7 place-items-center rounded bg-white/[.08] px-2">{currentPage + 1}</span><button data-workspace-button="secondary" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)} className="h-7 rounded border border-white/10 px-2 disabled:opacity-30">›</button><button data-workspace-button="secondary" disabled={currentPage >= pageCount - 1} onClick={() => setPage(pageCount - 1)} className="h-7 rounded border border-white/10 px-2 disabled:opacity-30">›|</button></div></footer>
    </section>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section role="dialog" aria-modal="true" aria-labelledby="team-member-title" className="w-full max-w-[480px] rounded-xl border border-white/15 bg-[#191b1b] p-5 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-xs uppercase tracking-wide text-white/45">{editing ? "Edit team member" : "Member profile"}</p><h2 id="team-member-title" className="mt-1 text-xl font-semibold">{editing ? "Update member details" : selected.name}</h2><p className="text-sm text-white/55">{selected.email}</p></div><button onClick={() => setSelected(null)} aria-label="Close" className="text-xl text-white/55">×</button></div>{editing ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{([["Full name", "name"], ["Work email", "email"]] as const).map(([label, key]) => <label key={key} className="text-xs text-white/65">{label}<input value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={fieldClass} /></label>)}<label className="text-xs text-white/65">Department<select value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} className={fieldClass}>{allDepartments.map((value) => <option key={value}>{value}</option>)}</select></label><label className="text-xs text-white/65">Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className={fieldClass}>{editRoles.map((value) => <option key={value}>{value}</option>)}</select></label></div> : <dl className="mt-5 space-y-3 text-sm">{[["Department", selected.department], ["Role", selected.role], ["Status", selected.status], ["Joined date", selected.joinedDate ?? "—"], ["Last active", selected.lastActive], ["Job title", selected.title ?? "—"]].map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-white/[.08] pb-2 last:border-0"><dt className="text-white/55">{label}</dt><dd className="text-right">{value}</dd></div>)}</dl>}<div className="mt-5 flex justify-end gap-2"><button data-workspace-button="secondary" onClick={() => setSelected(null)} className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/[.06]">Close</button>{editing && <button data-workspace-button="primary" onClick={saveMember} className="rounded-lg bg-[#20b987] px-3 py-2 text-sm font-medium hover:bg-[#36c99b]">Save Changes</button>}</div></section></div>}
    {notice && <div role="status" className="fixed bottom-5 right-5 z-40 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg">{notice}</div>}
  </div>;
}
