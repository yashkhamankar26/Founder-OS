"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowsDownUp, ArrowCounterClockwise, Buildings, Code, Database, DotsThreeVertical, Handshake, MagnifyingGlass, MapPin, Megaphone, Palette, Plus, TreeStructure, User, Users } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { errorMessage } from "@/lib/api";
import { activeDepartments, control, panel, useHr } from "../../hr-shell";

const primary = "rounded-xl bg-[#00b947] px-5 py-3 font-semibold text-white disabled:opacity-50";
const tile = "grid size-16 shrink-0 place-items-center rounded-xl bg-[#19334d] text-[#57bfff]";
const icons = [Code, Palette, Megaphone, Handshake, Users, Database];
export default function Teams() {
  const { data, base, submit } = useHr();
  type Team = typeof data.teams[number];
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState(0);
  const [editing, setEditing] = useState<Partial<Team>>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const employees = data.members.filter(m => m.status === "Active");
  const employee = (id: string) => employees.find(m => m.id === id);
  const departments = activeDepartments(data, data.teams.map(t => t.department));
  const count = (field: "lead" | "manager" | "department") => new Set(data.teams.map(t => t[field]).filter(id => id && (field === "department" || employee(id)))).size;
  const metrics = [["Total Teams", data.teams.length, Users], ["Total Employees", employees.length, Users], ["Team Leads", count("lead"), TreeStructure],
    ["Reporting Managers", count("manager"), User], ["Departments", count("department"), Buildings]] as const;
  const rows = data.teams.filter(t => (!status || t.status === status) && (!department || t.department === department) &&
    [t.name, employee(t.manager)?.name, employee(t.lead)?.name].some(value => value?.toLowerCase().includes(search.trim().toLowerCase())));
  if (sort) rows.sort((a,b) => sort * a.name.localeCompare(b.name));
  function person(id: string, manager = false) {
    const member = employee(id);
    if (!member) return "—";
    return <Link className="flex items-center gap-3 hover:text-green-300" href={base + "employees/" + encodeURIComponent(id)}>
      <Avatar size={36} src={member.avatar} className="bg-[#225fb9] font-bold">{member.name.split(/\s+/).slice(0,2).map(w => w[0]).join("").toUpperCase()}</Avatar>
      <span>{member.name}{manager && <small className="block text-white/70">{member.title || member.role}</small>}</span>
    </Link>;
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await submit({ action: "team", id: editing?.id, team: { code: editing?.code, ...Object.fromEntries(form), members: form.getAll("members") } });
      setEditing(undefined);
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  return <div className="space-y-6 pt-3">
    <header className="flex flex-wrap items-center gap-4">
      <span className={tile}><Users size={35} /></span>
      <div className="mr-auto"><h1 className="text-[29px] font-bold leading-tight">Teams &amp; Reporting Managers</h1>
        <p className="text-white/80">Organize teams, assign team leads, and set reporting managers across the organization.</p></div>
      <Link className={primary + " flex items-center gap-2"} href={base + "structure/teams/add"}><Plus size={22} />Add Team</Link>
    </header>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">{metrics.map(([label, value, Icon]) =>
      <div key={label} className={panel + " flex items-center gap-4 p-4"}><span className={tile}><Icon size={33} /></span>
        <div>{label}<strong className="block text-[28px] leading-tight">{value}</strong></div></div>)}</div>
    {editing && <form key={editing.id ?? "new"} className={panel + " grid gap-3 p-4 md:grid-cols-3"} onSubmit={save}>
      <input name="name" required maxLength={120} placeholder="Team Name" defaultValue={editing.name} className={control} />
      <input name="description" maxLength={250} placeholder="Description" defaultValue={editing.description} className={control} />
      <input name="location" maxLength={120} placeholder="Location" defaultValue={editing.location} className={control} />
      <select name="department" aria-label="Department" className={control} defaultValue={editing.department}><option value="">Department</option>{departments.map(d => <option key={d}>{d}</option>)}</select>
      {(["lead","manager"] as const).map(key => <select key={key} name={key} aria-label={key} className={control} defaultValue={editing[key]}>
        <option value="">{key === "lead" ? "Team Lead" : "Reporting Manager"}</option>{employees.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>)}
      <label className="grid gap-1">Team Members<select multiple name="members" className={control} defaultValue={editing.members}>{employees.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label className="grid self-start gap-1">Status<select name="status" defaultValue={editing.status ?? "In Setup"} className={control}><option>Active</option><option>In Setup</option><option>Inactive</option></select></label>
      <div className="flex items-end gap-2"><button disabled={busy} className={primary}>Save Team</button><button type="button" className={control} onClick={() => setEditing(undefined)}>Cancel</button></div>
    </form>}
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <div className="flex flex-wrap items-center gap-5">
      <label className={control + " mr-auto flex w-full max-w-[480px] items-center gap-3"}><MagnifyingGlass size={20} />
        <input className="w-full bg-transparent outline-none" placeholder="Search teams or managers..." value={search} onChange={e => setSearch(e.target.value)} /></label>
      <select className={control + " w-52"} aria-label="Department" value={department} onChange={e => setDepartment(e.target.value)}><option value="">Department: All</option>{departments.map(d => <option key={d}>{d}</option>)}</select>
      <select className={control + " w-48"} aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}><option value="">Status: All</option><option>Active</option><option>In Setup</option><option>Inactive</option></select>
      <button className={control + " flex items-center gap-2"} onClick={() => { setSearch(""); setDepartment(""); setStatus(""); setSort(0); }}><ArrowCounterClockwise size={20} />Reset</button>
    </div>
    <section className={panel + " overflow-x-auto"}>
      <table className="w-full min-w-[1100px] text-left text-sm">
        <thead className="bg-[#24282c]"><tr><th className="px-4 py-3.5"><button className="flex items-center gap-2" onClick={() => setSort(sort === 1 ? -1 : 1)}>Team Name <ArrowsDownUp /></button></th>
          {["Team Lead","Reporting Manager","Department","Team Members","Location","Status","Actions"].map(label => <th key={label} className="px-3">{label}</th>)}</tr></thead>
        <tbody>{rows.map(t => {
          const Icon = icons[data.teams.indexOf(t) % icons.length];
          return <tr key={t.id} className="border-t border-white/10">
            <td className="px-4 py-3"><div className="flex items-center gap-3"><span className={tile + " !size-12"}><Icon size={26} /></span><div><b className="block text-base">{t.name}</b><span className="text-white/75">{t.description}</span></div></div></td>
            <td className="px-3">{person(t.lead)}</td><td className="px-3">{person(t.manager,true)}</td>
            <td className="px-3"><span className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-1.5"><Buildings size={18} />{t.department || "—"}</span></td>
            <td className="px-3"><button className="flex items-center gap-2" onClick={() => setEditing(t)}><Users size={21} />{t.members.filter(employee).length}</button></td>
            <td className="px-3"><span className="flex items-center gap-2"><MapPin size={20} />{t.location || "—"}</span></td>
            <td className="px-3"><span className={"whitespace-nowrap rounded-full px-3 py-1.5 " + (t.status === "Active" ? "bg-[#0c4026] text-green-300" : "bg-[#19334d] text-sky-300")}>● {t.status}</span></td>
            <td className="px-3"><details className="relative"><summary className="cursor-pointer list-none" aria-label={"Actions for " + t.name}><DotsThreeVertical size={24} /></summary>
              <button className={panel + " absolute bottom-full right-0 z-10 w-36 p-3"} onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); setEditing(t); }}>Edit Team</button>
            </details></td>
          </tr>;
        })}</tbody>
      </table>
      {!rows.length && <p className="p-6 text-center text-white/70">{data.teams.length ? "No matching teams." : "No teams yet. Select Add Team to get started."}</p>}
    </section>
  </div>;
}
