"use client";

import { useState } from "react";
import { Calendar, Check, CheckCircle, DownloadSimple, Eye, Hourglass, Plus, Users, X, XCircle, ArrowCounterClockwise } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { CorrectionForm } from "@/components/layouts/punch-clock";
import { errorMessage } from "@/lib/api";
import { control, panel, useHr } from "../../hr-shell";
import { primary, timeLabel } from "../attendance-utils";

const date = (day: string) => new Date(day + "T12:00:00").toLocaleDateString("en-US", { month:"short", day:"2-digit", year:"numeric" });
const badges: Record<string,string> = {
  Pending:"bg-amber-400/15 text-amber-300", Approved:"bg-green-400/15 text-green-300", Rejected:"bg-red-400/15 text-red-300",
  "Missed Punch":"bg-blue-400/15 text-blue-300", "Incorrect Hours":"bg-purple-400/15 text-purple-300", "Marked Absent":"bg-red-400/15 text-red-300"
};
const chip = (name:string) => <span className={"inline-block rounded-lg px-2 py-1 text-xs font-semibold " + (badges[name] || "bg-white/10")}>{name}</span>;

export default function RegularizationRequests() {
  const { data, submit } = useHr();
  const [from,setFrom] = useState("");
  const [to,setTo] = useState("");
  const [department,setDepartment] = useState("");
  const [status,setStatus] = useState("");
  const [oldest,setOldest] = useState(false);
  const [selected,setSelected] = useState<string[]>([]);
  const [detail,setDetail] = useState("");
  const [creating,setCreating] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const members = new Map(data.members.map(m => [m.id,m]));
  const requests = data.records.filter(r => r.kind === "correction").map(r => ({
    ...r, member:members.get(r.employee || ""), submitted:r.submittedAt || r.at || "",
    correction:r.checkIn ? timeLabel(r.checkIn) + " - " + timeLabel(r.checkOut) : r.detail
  }));
  const rows = requests.filter(r => (!from || r.day >= from) && (!to || r.day <= to) &&
    (!department || r.member?.department === department) && (!status || r.status === status))
    .sort((a,b) => (oldest ? 1 : -1) * a.submitted.localeCompare(b.submitted));
  const current = requests.find(r => r.id === detail);
  const checked = rows.filter(r => selected.includes(r.id));
  const cards = [
    ["Pending", "Needs your review", Hourglass, "text-blue-300 bg-blue-400/10"],
    ["Approved", "This month", CheckCircle, "text-green-300 bg-green-400/10"],
    ["Rejected", "This month", XCircle, "text-red-300 bg-red-400/10"],
    ["Total Requests", "All regularization requests", Users, "text-blue-300 bg-blue-400/10"]
  ] as const;
  async function save(change:object) {
    setBusy(true);
    setError("");
    try {
      await submit(change);
      setCreating(false);
      window.dispatchEvent(new Event("attendance-updated"));
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  function exportRows() {
    const csv = [["Employee","Employee ID","Department","Attendance Date","Issue","Requested Correction","Reason","Submitted Date","Status"],
      ...(checked.length ? checked : rows).map(r => [r.member?.name,r.member?.employeeId,r.member?.department,r.day,r.issue,r.correction,r.detail,r.submitted,r.status])]
      .map(row => row.map(value => '"' + (value || "").replace(/^([=+@-])/, "'$1").replaceAll('"','""') + '"').join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
    link.download = "regularization-requests.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),1000);
  }
  return <div className="space-y-5 text-white">
    <header className="flex flex-wrap items-center gap-5">
      <Calendar size={68} className="rounded-xl bg-[#00b947] p-4"/>
      <div className="flex-1"><h1 className="text-[30px] font-bold">Regularization Requests</h1>
        <p className="text-white/75">Review and manage attendance correction requests from employees.</p></div>
      <button className={control+" flex items-center gap-2"} onClick={exportRows}><DownloadSimple size={20}/> Export</button>
    </header>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([title,subtitle,Icon,color]) => <div key={title} className={panel+" flex gap-5 p-4"}>
        <Icon size={54} className={"rounded-full p-3 "+color}/>
        <div><strong>{title}</strong><div className="text-3xl font-bold">{title === "Total Requests" ? requests.length :
          requests.filter(r => r.status === title && (title === "Pending" || (r.reviewedAt || r.submitted).startsWith(data.today.slice(0,7)))).length}</div>
          <p className="text-sm text-white/70">{subtitle}</p></div>
      </div>)}
    </div>
    <div className={panel+" flex flex-wrap items-end gap-4 px-5 py-3 text-sm [color-scheme:dark]"}>
      <fieldset><legend>Date Range</legend><div className="flex gap-1">
        <input aria-label="From" className={control} type="date" value={from} max={to || data.today} onChange={e=>setFrom(e.target.value)}/>
        <input aria-label="To" className={control} type="date" value={to} min={from} max={data.today} onChange={e=>setTo(e.target.value)}/>
      </div></fieldset>
      <label className="grid flex-1 gap-1">Department<select className={control} value={department} onChange={e=>setDepartment(e.target.value)}>
        <option value="">All Departments</option>{Array.from(new Set(data.members.map(m=>m.department))).filter(Boolean).map(d=><option key={d}>{d}</option>)}
      </select></label>
      <label className="grid flex-1 gap-1">Status<select className={control} value={status} onChange={e=>setStatus(e.target.value)}>
        <option value="">All Status</option><option>Pending</option><option>Approved</option><option>Rejected</option>
      </select></label>
      <button className={control+" flex items-center gap-2"} onClick={()=>{setFrom("");setTo("");setStatus("");setDepartment("");setSelected([]);setOldest(false)}}><ArrowCounterClockwise/> Reset</button>
      <button className={primary} onClick={()=>setCreating(true)}><Plus/> New Request</button>
    </div>
    {creating && <section className={panel+" p-5"}><h2 className="mb-3 text-xl font-bold">New Request</h2>
      <CorrectionForm day={data.today} employees={data.members} busy={busy} onCancel={()=>setCreating(false)} onSave={(request,employee)=>void save({action:"correction",employee,request})}/>
    </section>}
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <section className={panel+" overflow-hidden"}>
      <div className="flex flex-wrap items-center justify-between gap-2 p-3"><h2 className="text-xl font-bold">Requests ({rows.length})</h2>
        <label className="text-sm">Sort by: <select className={control} value={oldest?"old":"new"} onChange={e=>setOldest(e.target.value==="old")}>
          <option value="new">Submitted Date (Newest)</option><option value="old">Submitted Date (Oldest)</option></select></label>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm [&_td]:px-3 [&_td]:py-2 [&_th]:p-3">
        <thead className="bg-white/5"><tr><th><input type="checkbox" aria-label="Select all" checked={rows.length>0 && checked.length===rows.length} onChange={e=>setSelected(e.target.checked?rows.map(r=>r.id):[])}/></th>
          {["Employee","Attendance Date","Issue","Requested Correction","Submitted Date","Status","Actions"].map(name=><th key={name}>{name}</th>)}</tr></thead>
        <tbody>{rows.map(r=><tr key={r.id} className="border-t border-white/10">
          <td><input type="checkbox" aria-label={"Select "+r.member?.name} checked={selected.includes(r.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.id]:selected.filter(id=>id!==r.id))}/></td>
          <td><div className="flex items-center gap-3"><Avatar size={38} src={r.member?.avatar} className="bg-[#19334d]">{r.member?.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar>
            <div><strong>{r.member?.name || "Employee"}</strong><p className="text-xs text-white/65">{r.member?.employeeId} {r.member?.department}</p></div></div></td>
          <td>{date(r.day)}</td><td>{chip(r.issue || "Correction")}</td>
          <td>{r.checkIn && <p>{r.issue==="Incorrect Hours"?"Update hours to":"Mark as Present"}</p>}{r.correction}</td>
          <td>{r.submitted && new Date(r.submitted).toLocaleString("en-US",{timeZone:"Asia/Kolkata",month:"short",day:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"})}</td>
          <td>{chip(r.status)}</td><td><div className="flex justify-end gap-2">
            {r.status==="Pending" && <><button disabled={busy} className="rounded-lg border border-green-500/70 px-3 text-green-300" onClick={()=>void save({action:"resolve",id:r.id,status:"Approved"})}><Check className="inline"/> Approve</button>
            <button disabled={busy} className="rounded-lg border border-red-400/70 px-3 text-red-300" onClick={()=>void save({action:"resolve",id:r.id,status:"Rejected"})}><X className="inline"/> Reject</button></>}
            <button className={control} aria-label="View details" onClick={()=>setDetail(r.id)}><Eye size={18}/></button>
          </div></td>
        </tr>)}</tbody>
      </table></div>
      {!rows.length && <p className="p-8 text-center text-white/60">No regularization requests found.</p>}
    </section>
    {current && <div className="fixed inset-0 z-[90] grid place-items-center bg-black/70"><section role="dialog" aria-label="Request details" className={panel+" w-[min(90vw,440px)] space-y-4 p-6"}>
      <h2 className="text-xl font-bold">{current.member?.name} - {date(current.day)}</h2>
      <div className="flex gap-2">{chip(current.issue || "Correction")}{chip(current.status)}</div>
      <p>{current.correction}</p><p className="break-words text-white/75">{current.detail}</p>
      <button className={control} onClick={()=>setDetail("")}>Close</button>
    </section></div>}
  </div>;
}
