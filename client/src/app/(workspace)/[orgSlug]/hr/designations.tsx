"use client";

import { useState, type FormEvent } from "react";
import { Briefcase, Buildings, CaretLeft, CaretRight, DotsThreeVertical, MagnifyingGlass, PauseCircle, Plus, Stack, TreeStructure, User, Users, ArrowsDownUp } from "@phosphor-icons/react";
import { errorMessage } from "@/lib/api";
import { control, panel, useHr } from "./hr-shell";

const levels = ["L1 · Junior", "L2 · Mid", "L3 · Senior", "L4 · Lead", "L5 · Executive"];
const primary = "rounded-xl bg-[#00b947] px-5 py-3 font-semibold text-white disabled:opacity-50";
const tile = "grid size-16 shrink-0 place-items-center rounded-xl bg-[#19334d] text-[#57bfff]";

export default function Designations() {
  const { data, submit } = useHr();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const members = data.members.filter(row => row.status === "Active");
  const departments = [...new Set([...data.departments.filter(d => !d.archived).map(d => d.name), ...data.members.map(m => m.department || "")])].filter(Boolean);
  const names = new Set([...data.designations.map(d => d.name), ...data.members.map(m => m.title || "")].filter(Boolean));
  const rows = [...names].map(name => {
    const assigned = members.filter(m => m.title === name);
    const saved = data.designations.find(d => d.name === name);
    const departments = [...new Set(assigned.map(m => m.department).filter(Boolean))];
    return { name, description: saved?.description ?? "", department: saved?.department ?? (departments.length === 1 ? departments[0]! : ""),
      active: saved?.active ?? true, level: saved?.level ?? "", count: assigned.length };
  });
  const current = rows.find(row => row.name === editing);
  const active = rows.filter(row => row.active).length;
  const metrics = [["Total Designations", rows.length, Users], ["Active Designations", active, Briefcase],
    ["Inactive Designations", rows.length - active, PauseCircle], ["Total Employees", members.length, Users]] as const;
  const filtered = rows.filter(row => row.name.toLowerCase().includes(search.trim().toLowerCase()) &&
    (!department || row.department === department) && (!level || row.level === level) && (!status || row.active === (status === "Active")));
  if (sort) filtered.sort((a,b) => sort * a.name.localeCompare(b.name));
  const pages = Math.ceil(filtered.length / 6);
  const index = Math.min(page, pages || 1);
  const offset = (index - 1) * 6;
  const visible = filtered.slice(offset, offset + 6);
  async function save(change: object) {
    setError("");
    setBusy(true);
    try { await submit({ action: "designation", ...change }); setEditing(null); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save({ previous: editing, ...Object.fromEntries(new FormData(event.currentTarget)), active: current?.active ?? true });
  }
  const filters = [
    ["All Departments", department, setDepartment, departments, Buildings],
    ["All Levels", level, setLevel, levels, Stack],
    ["All Status", status, setStatus, ["Active", "Inactive"], PauseCircle],
  ] as const;
  return <div className="space-y-5 pt-2">
    <header className="flex flex-wrap items-center gap-5">
      <span className={tile}><Stack size={36} /></span>
      <div className="mr-auto"><h1 className="text-[30px] font-bold leading-tight">Designations</h1><p className="text-white/80">Manage job titles, levels, and their associated departments.</p></div>
      <button className={primary + " flex items-center gap-2"} onClick={() => setEditing("")}><Plus size={21} />Add Designation</button>
    </header>
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{metrics.map(([label,count,Icon]) =>
      <div key={label} className={panel + " flex items-center gap-5 p-4"}><span className={tile}><Icon size={34} /></span>
        <div>{label}<strong className="block text-[30px] leading-tight">{count}</strong></div></div>)}</div>
    {editing !== null && <form key={editing} onSubmit={submitForm} className={panel + " flex flex-wrap gap-3 p-4"}>
      <input name="name" required maxLength={120} className={control} defaultValue={current?.name} placeholder="Designation" />
      <input name="description" maxLength={250} className={control + " flex-1"} defaultValue={current?.description} placeholder="Description" />
      <select name="department" className={control} defaultValue={current?.department} aria-label="Department"><option value="">Unassigned</option>{departments.map(d => <option key={d}>{d}</option>)}</select>
      <select name="level" className={control} defaultValue={current?.level} aria-label="Level"><option value="">No level</option>{levels.map(l => <option key={l}>{l}</option>)}</select>
      <button className={primary} disabled={busy}>Save Designation</button><button type="button" className={control} onClick={() => setEditing(null)}>Cancel</button>
    </form>}
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <section className={panel + " space-y-5 p-4"}>
      <div className="flex flex-wrap gap-4">
        <label className={control + " mr-auto flex w-full max-w-[480px] items-center gap-3"}><MagnifyingGlass size={20} /><input className="w-full bg-transparent outline-none" placeholder="Search designations..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label>
        {filters.map(([label,value,set,options,Icon]) => <label className={control + " flex items-center gap-3"} key={label}><Icon size={22} />
          <select className="min-w-36 bg-[#171b1f]" aria-label={label} value={value} onChange={e => { set(e.target.value); setPage(1); }}>
            <option value="">{label}</option>{options.map(option => <option key={option}>{option}</option>)}
          </select></label>)}
      </div>
      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[900px] text-left">
          <thead className="bg-[#24282c] text-sm"><tr>
            <th className="px-5 py-4"><button className="flex items-center gap-2 pl-16" onClick={() => { setSort(sort === 1 ? -1 : 1); setPage(1); }}>Designation <ArrowsDownUp /></button></th>
            {["Department","Level","Employees","Status","Actions"].map(label => <th key={label} className="px-4">{label}</th>)}
          </tr></thead>
          <tbody>{visible.map(row => <tr key={row.name} className="border-t border-white/10">
            <td className="px-5 py-2.5"><div className="flex items-center gap-4"><span className={tile + " !size-12"}><Briefcase size={25} /></span><div><b className="block text-[17px]">{row.name}</b><span className="text-sm text-white/75">{row.description}</span></div></div></td>
            <td className="px-4"><span className="flex items-center gap-3"><TreeStructure size={21} />{row.department || "—"}</span></td>
            <td className="px-4"><span className="rounded-full bg-white/10 px-3 py-1 text-sm">{row.level || "—"}</span></td>
            <td className="px-4"><span className="flex items-center gap-3"><User size={20} />{row.count}</span></td>
            <td className="px-4"><span className={"rounded-full px-3 py-1 text-sm " + (row.active ? "bg-[#0c4026] text-green-300" : "bg-white/10")}>● {row.active ? "Active" : "Inactive"}</span></td>
            <td className="px-4"><details className="relative"><summary className="cursor-pointer list-none" aria-label={"Actions for " + row.name}><DotsThreeVertical size={23} /></summary>
              <div className={panel + " absolute bottom-full right-0 z-10 grid w-44 gap-3 p-3 text-sm"}>
                <button onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); setEditing(row.name); }}>Edit Designation</button>
                <button disabled={busy} onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); const { name, description, department, level, active } = row; void save({ previous: name, name, description, department, level, active: !active }); }}>{row.active ? "Deactivate" : "Activate"}</button>
              </div></details></td>
          </tr>)}</tbody>
        </table>
        {!visible.length && <p className="p-6 text-center">No designations found.</p>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-sm">
        <span>Showing {visible.length ? offset + 1 : 0}–{offset + visible.length} of {filtered.length} designations</span>
        <div className="flex items-center gap-2">
          <button className={control} aria-label="Previous page" disabled={index === 1} onClick={() => setPage(index - 1)}><CaretLeft /></button>
          {Array.from({ length: Math.min(pages, 5) }, (_, i) => Math.max(1, Math.min(index - 2, pages - 4)) + i).map(n => <button key={n} className={control + (n === index ? " !bg-[#00b947]" : "")} onClick={() => setPage(n)}>{n}</button>)}
          <button className={control} aria-label="Next page" disabled={index >= pages} onClick={() => setPage(index + 1)}><CaretRight /></button>
        </div>
      </footer>
    </section>
  </div>;
}
