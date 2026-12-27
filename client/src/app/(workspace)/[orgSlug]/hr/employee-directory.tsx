"use client";

import Link from "next/link";
import { useState } from "react";

import { ArrowsDownUp, CalendarDots, CaretLeft, CaretRight, CheckCircle, ClockCounterClockwise, DotsThreeVertical, FileText, Hourglass, MagnifyingGlass, MapPin, Plus, UserPlus, Users, UserMinus, UploadSimple, ArrowCounterClockwise } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";


import { control, panel, useHr } from "./hr-shell";

const tabs = [
  ["Employee Directory", Users], ["Add Employee", UserPlus], ["Bulk Import", UploadSimple],
  ["Employee Documents", FileText], ["Employment History", ClockCounterClockwise],
] as const;
const filters = [["department", "Department"], ["status", "Status"], ["location", "Location"], ["employment", "Employment Type"]] as const;
const columns = [["name", "Employee"], ["employeeId", "Employee ID"], ["department", "Department"], ["title", "Designation"],
  ["manager", "Manager"], ["joined", "Joining Date"], ["location", "Location"], ["status", "Status"]] as const;
const tones: Record<string, string> = {
  Active: "bg-[#0c4026] text-[#00f66c]", "On Probation": "bg-[#493f12] text-[#ffdb55]",
  "On Leave": "bg-[#30284c] text-[#c38aff]", Inactive: "bg-[#432225] text-[#ff7373]", Pending: "bg-[#19334d] text-[#57bfff]",
};
const primary = "inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#00b947] px-4 py-2.5 font-semibold text-white hover:bg-green-600 disabled:opacity-50";
const date = (value?: string) => value ? new Date(value).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "Asia/Kolkata" }) : "—";
const normalize = (value?: string) => (value ?? "").trim().toLowerCase();
export function EmployeeTabs({ tab }: { tab: number }) {
  const { base } = useHr();
  const paths = ["", "?add=1", "?bulk=1", "?documents=1", "?history=1"];
  return <nav className="flex flex-wrap gap-3">{tabs.map(([label, Icon], index) =>
    <Link key={label} href={base + "employees" + paths[index]} aria-current={tab === index ? "page" : undefined}
      className={control + " flex h-10 items-center gap-2 !px-4 font-semibold " + (index === tab ? "!border-[#00dc60] !bg-[#074425]" : "hover:bg-white/10")}>
      <Icon size={21} />{label}
    </Link>)}</nav>;
}

export default function EmployeeDirectory({ initialTab: tab }: { initialTab: number }) {
  const { data, base } = useHr();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: typeof columns[number][0]; direction: number }>();
  const [page, setPage] = useState(1);
  const [menu, setMenu] = useState("");
  const profile = (id: string) => base + "employees?employee=" + encodeURIComponent(id);
  const members = data.members.map(row => {
    const records = data.records.filter(record => record.employee === row.id);
    const leave = records.some(record => record.day === data.today && ((record.kind === "leave" && record.status === "Approved") || record.presence === "On Leave"));
    const probation = records.some(record => record.kind === "probation" && record.status === "Pending");
    const status = row.status === "Suspended" ? "Inactive" : row.status !== "Active" ? row.status : leave ? "On Leave" : probation ? "On Probation" : "Active";
    return { ...row, status, records, probation, leave };
  });
  const active = members.filter(row => row.status !== "Pending" && row.status !== "Inactive");
  const metrics = [
    ["Total Employees", members.length, Users, tones.Pending], ["Active", active.length, CheckCircle, tones.Active],
    ["On Probation", active.filter(row => row.probation).length, Hourglass, tones["On Probation"]],
    ["On Leave", active.filter(row => row.leave).length, CalendarDots, tones["On Leave"]],
    ["Inactive", members.filter(row => row.status === "Inactive").length, UserMinus, tones.Inactive],
  ] as const;
  const rows = members.filter(row => [row.name, row.email, row.employeeId].some(value => normalize(value).includes(normalize(search))) &&
    filters.every(([key]) => !selected[key] || selected[key] === row[key]));
  if (sort) rows.sort((a, b) => sort.direction * (a[sort.key] ?? "").localeCompare(b[sort.key] ?? "", "en", { numeric: true }));
  const pages = Math.ceil(rows.length / 8);
  const current = Math.min(page, pages || 1);
  const offset = (current - 1) * 8;
  const visible = rows.slice(offset, offset + 8);
  return <div className="space-y-4 text-sm">
    <header className="flex items-center gap-4">
      <span className="grid size-[60px] place-items-center rounded-2xl bg-[#19334d] text-[#57bfff]"><Users size={36} /></span>
      <div><h1 className="text-[26px] font-bold leading-tight">Employees</h1><p className="text-white/80">Manage your organization&apos;s workforce, profiles, and employment details.</p></div>
    </header>
    <EmployeeTabs tab={tab} />
    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
      {metrics.map(([label, count, Icon, color]) => <div key={label} className={panel + " flex min-h-[90px] items-center gap-4 px-4"}>
        <span className={color + " grid size-12 place-items-center rounded-2xl"}><Icon size={28} /></span>
        <div>{label}<strong className="block text-[28px] leading-tight">{count}</strong></div>
      </div>)}
    </div>
    <section className={panel + " space-y-4 p-4"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-xl bg-[#19334d] text-[#57bfff]"><Users size={28} /></span>
          <div><h2 className="text-xl font-bold">{tabs[tab][0]}</h2>
            {tab === 0 && <p className="text-white/80">A complete list of all employees in your organization.</p>}</div>
        </div>
        {tab === 0 && <Link className={primary} href={base + "employees?add=1"}><Plus size={20} />Add Employee</Link>}
      </div>
      {tab === 0 && <>
        <div className="flex flex-wrap items-center gap-3">
          <label className={control + " flex min-w-[260px] flex-1 items-center gap-3"}><MagnifyingGlass size={20} />
            <input className="w-full bg-transparent outline-none" placeholder="Search employees by name, ID or email..." value={search}
              onChange={event => { setSearch(event.target.value); setPage(1); }} />
          </label>
          {filters.map(([key, label]) => <select key={key} className={control} aria-label={label} value={selected[key] ?? ""}
            onChange={event => { setSelected({ ...selected, [key]: event.target.value }); setPage(1); }}>
            <option value="">{label}</option>
            {[...new Set(members.map(row => row[key]).filter(Boolean))].sort().map(value => <option key={value}>{value}</option>)}
          </select>)}
          <button className="flex items-center gap-2 px-4" onClick={() => { setSearch(""); setSelected({}); setSort(undefined); setPage(1); }}><ArrowCounterClockwise size={18} />Reset</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left">
            <thead className="bg-[#24282c] text-[13px]"><tr>
              {columns.map(([key, label]) => <th key={key} className="px-3 py-2.5" aria-sort={sort?.key === key ? sort.direction === 1 ? "ascending" : "descending" : undefined}>
                <button className="flex items-center gap-2" onClick={() => { setSort({ key, direction: sort?.key === key ? -sort.direction : 1 }); setPage(1); }}>
                  {label}<ArrowsDownUp size={14} className={sort?.key === key ? "text-green-400" : "text-white/60"} />
                </button>
              </th>)}<th aria-label="Actions" />
            </tr></thead>
            <tbody>{visible.map(row => <tr key={row.id} className="border-b border-white/10 hover:bg-white/[0.03]">
              <td className="px-3 py-1.5"><Link href={profile(row.id)} className="flex items-center gap-4">
                <Avatar size={40} src={row.avatar} className="bg-[#225fb9] font-bold">{row.name.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase()}</Avatar>
                <span><strong className="block">{row.name}</strong><span className="text-xs text-white/75">{row.email}</span></span>
              </Link></td>
              <td className="px-3">{row.employeeId || "—"}</td><td className="px-3">{row.department || "—"}</td>
              <td className="px-3">{row.title || "—"}</td><td className="px-3">{row.manager || "—"}</td>
              <td className="px-3">{date(row.joined)}</td><td className="px-3">{row.location ? <span className="flex gap-1"><MapPin size={17} />{row.location}</span> : "—"}</td>
              <td className="px-3"><span className={tones[row.status] + " inline-flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold"}><i className="size-2.5 rounded-full bg-current" />{row.status}</span></td>
              <td className="relative px-2"><button aria-label={"Actions for " + row.name} aria-expanded={menu === row.id} onClick={() => setMenu(menu === row.id ? "" : row.id)}><DotsThreeVertical size={22} weight="bold" /></button>
                {menu === row.id && <div className={panel + " absolute bottom-1 right-8 z-10 grid w-40 gap-2 p-3 shadow-xl"}>
                  <Link href={profile(row.id)}>View Profile</Link>
                  {row.role === "Employee" && <Link href={profile(row.id) + "&edit=1"}>Edit Employee</Link>}
                </div>}
              </td>
            </tr>)}</tbody>
          </table>
          {!rows.length && <p className="p-6 text-center">No employees found.</p>}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-3">
          <span>Showing {rows.length ? offset + 1 : 0}–{offset + visible.length} of {rows.length} employees</span>
          <div className="flex items-center gap-1.5">
            <button aria-label="Previous page" className={control + " disabled:opacity-40"} disabled={current === 1} onClick={() => setPage(current - 1)}><CaretLeft /></button>
            {Array.from({ length: Math.min(pages, 5) }, (_, i) => Math.max(1, Math.min(current - 2, pages - 4)) + i).map(n =>
              <button key={n} aria-current={n === current ? "page" : undefined} className={control + (n === current ? " !bg-[#00b947]" : "")} onClick={() => setPage(n)}>{n}</button>)}
            <button aria-label="Next page" className={control + " disabled:opacity-40"} disabled={current >= pages} onClick={() => setPage(current + 1)}><CaretRight /></button>
          </div>
        </footer>
      </>}
      {tab >= 3 && members.map(row => <Link key={row.id} className="block border-b border-white/10 py-3" href={profile(row.id) + (tab === 3 ? "&documents=1" : "")}>
        <strong>{row.name}</strong>
        {tab === 3 ? row.documents?.length ? row.documents.map((doc, i) => <p key={i}>{doc.name} · {doc.verified ? "Verified" : "Pending"}</p>) : <p>No documents recorded</p>
          : <><p>Joining Date · {date(row.joined)}</p>{row.history?.map((item, i) => <p key={i}>{date(item.at)} · {item.detail}</p>)}</>}
      </Link>)}
    </section>
  </div>;
}
