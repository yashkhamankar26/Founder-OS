"use client";

import Link from "next/link";
import { useState } from "react";
import { Calendar, CaretLeft, CaretRight, Clock, FileText, Pencil, AirplaneTilt, MagnifyingGlass, XCircle, Sun, CheckCircle, ListChecks } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { control, panel, useHr } from "../../hr-shell";
import { timeLabel, tones } from "../attendance-utils";

const weekdays = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const categories = [
  ["Present", CheckCircle], ["Absent", XCircle], ["Late", Clock], ["On Leave", AirplaneTilt],
  ["Holiday", Sun], ["Weekend", Calendar]
] as const;
const colors: Record<string,string> = { ...tones, Holiday:"bg-blue-950 text-blue-300", Weekend:"bg-white/5 text-white/60" };
const iso = (d:Date) => d.toISOString().slice(0,10);
const title = (d:Date) => d.toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"});

export default function AttendanceCalendar() {
  const { data, base } = useHr();
  const [day,setDay] = useState(data.today);
  const [department,setDepartment] = useState("");
  const [employee,setEmployee] = useState("");
  const [query,setQuery] = useState("");
  const [status,setStatus] = useState("All");
  const [page,setPage] = useState(1);
  const month = day.slice(0,7);
  const first = new Date(month+"-01T00:00:00Z");
  const year = first.getUTCFullYear();
  const index = first.getUTCMonth();
  const offset = (first.getUTCDay()+6)%7;
  const length = new Date(Date.UTC(year,index+1,0)).getUTCDate();
  const active = data.members.filter(m=>m.status==="Active");
  const departments = [...new Set(active.map(m=>m.department || "Unassigned"))].sort();
  const team = active.filter(m=>!department || (m.department || "Unassigned")===department);
  const members = team.filter(m=>!employee || m.id===employee);
  const ids = new Set(members.map(m=>m.id));
  const records = new Map<string,typeof data.records[number]>();
  for (const row of data.records) {
    if (!row.employee || !ids.has(row.employee) || !row.day.startsWith(month)) continue;
    const key = row.day+"/"+row.employee;
    if (row.kind==="leave" && row.status==="Approved") records.set(key,row);
    if (row.kind==="attendance" && records.get(key)?.kind!=="leave") records.set(key,row);
  }
  function state(row?:typeof data.records[number]) {
    return row?.kind==="leave" ? "On Leave" : row?.late ? "Late" : row?.presence || "Not Recorded";
  }
  const days = Array.from({length:Math.ceil((offset+length)/7)*7},(_,i)=>{
    const date = new Date(Date.UTC(year,index,i-offset+1));
    const key = iso(date);
    const inside = key.startsWith(month);
    const states = new Set(members.map(m=>state(records.get(key+"/"+m.id))));
    const badge = !inside ? "" : ["Holiday","Absent","Late","On Leave","Present"].find(s=>states.has(s)) || (i%7>=5?"Weekend":"");
    return {key,date,inside,badge};
  });
  const rows = members.map(m=>{
    const record = records.get(day+"/"+m.id);
    return {m,record,state:state(record)};
  });
  const tabs = ["All","Present","Absent","Late","On Leave"];
  if (rows.some(r=>r.state==="Not Recorded")) tabs.push("Not Recorded");
  if (rows.some(r=>r.state==="Holiday")) tabs.push("Holiday");
  const filtered = rows.filter(({m,state})=>(!tabs.includes(status) || status==="All" || status===state) &&
    (m.name+" "+(m.employeeId || "")).toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1,Math.ceil(filtered.length/5));
  const current = Math.min(page,pages);
  const start = (current-1)*5;
  function choose(key:string) {
    setDay(key);
    setPage(1);
    setStatus("All");
  }
  function move(step:number) {
    const next = iso(new Date(Date.UTC(year,index+step,1)));
    choose(data.today.startsWith(next.slice(0,7)) ? data.today : next);
  }
  return <div className="space-y-5 text-white [color-scheme:dark]">
    <header className="flex items-center gap-5">
      <Calendar size={66} className="rounded-xl bg-[#00b947] p-4"/>
      <div><h1 className="text-3xl font-bold">Attendance Calendar</h1>
        <p className="text-white/75">View and manage employee attendance for a selected month.</p></div>
    </header>
    <nav className="flex flex-wrap gap-3 text-sm font-semibold">
      {([
        ["Attendance Calendar","attendance/calendar",Calendar],["Attendance Records","attendance/logs",ListChecks],
        ["Attendance Corrections","attendance/regularization",CheckCircle],["Manual Entry","attendance/manual",Pencil],["Reports","reports",FileText]
      ] as const).map(([label,path,Icon],i)=><Link key={path} href={base+path} aria-current={i===0?"page":undefined}
        className={(i===0?"rounded-[10px] bg-[#00b947] px-4 py-3":control)+" flex items-center gap-2"}><Icon size={20}/>{label}</Link>)}
    </nav>
    <section className={panel+" grid gap-4 px-5 py-3 text-sm font-semibold lg:grid-cols-3"}>
      <label className="grid gap-1">Department<select value={department} className={control} onChange={e=>{setDepartment(e.target.value);setEmployee("");choose(day)}}>
        <option value="">All Departments</option>{departments.map(d=><option key={d}>{d}</option>)}</select></label>
      <label className="grid gap-1">Employee<select value={employee} className={control} onChange={e=>{setEmployee(e.target.value);choose(day)}}>
        <option value="">All Employees</option>{team.map(m=><option value={m.id} key={m.id}>{m.name} {m.employeeId}</option>)}</select></label>
      <div>Month<div className="mt-1 flex gap-2">
        <button className={control} aria-label="Previous month" onClick={()=>move(-1)}><CaretLeft/></button>
        <input className={control+" min-w-0 flex-1"} aria-label="Month" type="month" value={month} onChange={e=>{if(e.target.value) choose(e.target.value+"-01")}}/>
        <button className={control} aria-label="Next month" onClick={()=>move(1)}><CaretRight/></button>
      </div></div>
    </section>
    <div className="grid gap-3 xl:grid-cols-[1.12fr_1fr]">
      <section className={panel+" min-w-0 space-y-5 p-4"}>
        <div className="flex justify-between"><h2 className="text-2xl font-bold">{title(first)}</h2>
          <button className={control} onClick={()=>choose(data.today)}>Today</button></div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {categories.map(([label,Icon])=><div key={label} className={colors[label]+" flex items-center justify-center gap-2 rounded-lg p-2"}>
            <Icon size={22}/><div><b className="text-lg text-white">{days.filter(d=>d.badge===label).length}</b><p className="text-xs">{label}</p></div>
          </div>)}
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-sm">
          {weekdays.map(d=><b className="py-2 text-center" key={d}>{d}</b>)}
          {days.map(({date,key,inside,badge})=>{
            const Icon = categories.find(([name])=>name===badge)?.[1];
            return <button key={key} aria-label={key+" "+badge} aria-pressed={key===day} onClick={()=>choose(key)}
              className={"relative h-14 rounded-lg border border-white/10 p-2 text-left align-top "+(colors[badge] || "bg-white/[.025]")+" "+(inside?"":"opacity-40")+" "+(key===day?"ring-2 ring-green-400":"hover:border-white/50")}>
              <span className="absolute left-2 top-1 text-white">{date.getUTCDate()}</span>
              {Icon && badge!=="Weekend" && <Icon size={16} weight="fill" className="mx-auto mt-4"/>}
            </button>;
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><b>Legend:</b>
          {categories.map(([label,Icon])=><span key={label} className="flex items-center gap-1"><Icon size={17} className={colors[label]+" rounded-full"}/>{label==="On Leave"?"Leave":label}</span>)}
        </div>
      </section>
      <section className={panel+" min-w-0 space-y-4 p-4"}>
        <div className="flex items-center gap-4"><Calendar size={50} className="rounded-xl bg-white/5 p-2 text-green-300"/>
          <div><h2 className="text-2xl font-bold">{new Date(day+"T00:00:00Z").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric",timeZone:"UTC"})}</h2>
          <p className="text-sm text-white/75">Attendance details for this day.</p></div>
        </div>
        <div className="flex flex-wrap rounded-lg border border-white/10 text-sm">
          {tabs.map(t=><button key={t} aria-pressed={status===t} className={"flex-1 whitespace-nowrap rounded-lg px-2 py-2 "+(status===t?"bg-[#00b947]":"hover:bg-white/5")}
            onClick={()=>{setStatus(t);setPage(1)}}>{t==="On Leave"?"Leave":t} ({rows.filter(r=>t==="All"||r.state===t).length})</button>)}
        </div>
        <label className={control+" flex items-center gap-2"}><MagnifyingGlass size={19}/><input className="w-full bg-transparent" placeholder="Search employee..." value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></label>
        <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-sm [&_td]:p-2 [&_th]:p-2">
          <thead className="bg-white/5"><tr>{["Employee","Department","Check In","Check Out","Status"].map(t=><th key={t}>{t}</th>)}</tr></thead>
          <tbody>{filtered.slice(start,start+5).map(({m,record,state})=><tr key={m.id} className="border-b border-white/10">
            <td><Link href={base+"employees/"+encodeURIComponent(m.id)} className="flex items-center gap-2">
              <Avatar size={35} src={m.avatar} className="bg-[#19334d]">{m.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar>
              <div><b>{m.name}</b><p className="text-xs text-white/65">{m.employeeId}</p></div></Link></td>
            <td>{m.department || "Unassigned"}</td><td>{record?.checkIn?timeLabel(record.checkIn):"—"}</td><td>{record?.checkOut?timeLabel(record.checkOut):"—"}</td>
            <td><span className={"rounded-lg px-2 py-1 text-xs font-semibold "+colors[state]}>{state}</span></td>
          </tr>)}</tbody>
        </table></div>
        {!filtered.length && <p className="py-6 text-center text-white/70">No matching employees.</p>}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs">
          <span>Showing {filtered.length?start+1:0}–{Math.min(start+5,filtered.length)} of {filtered.length} employees</span>
          <div className="flex items-center gap-1">
            <button aria-label="Previous page" disabled={current===1} onClick={()=>setPage(current-1)} className="p-2 disabled:opacity-40"><CaretLeft/></button>
            {Array.from({length:Math.min(5,pages)},(_,i)=>i+Math.max(1,Math.min(current-2,pages-4))).map(n=><button key={n} onClick={()=>setPage(n)} className={"rounded-lg px-3 py-2 "+(n===current?"bg-[#00b947]":"bg-white/5")}>{n}</button>)}
            <button aria-label="Next page" disabled={current===pages} onClick={()=>setPage(current+1)} className="p-2 disabled:opacity-40"><CaretRight/></button>
          </div>
        </footer>
      </section>
    </div>
  </div>;
}
