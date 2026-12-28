"use client";

import {useState} from "react";
import {Calendar,Check,X,Hourglass,FileText,Plus,DownloadSimple,DotsThreeVertical,ArrowLeft,ArrowRight} from "@phosphor-icons/react";
import {Avatar} from "@/components/ui/avatar";
import {errorMessage} from "@/lib/api";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";

import {LeaveForm,types} from "../leave-form";
const colors:Record<string,string>={Approved:"bg-green-950 text-green-300",Pending:"bg-yellow-950 text-yellow-300",Rejected:"bg-red-950 text-red-300","Sick Leave":"bg-red-950 text-red-300","Casual Leave":"bg-blue-950 text-blue-300","Earned Leave":"bg-green-950 text-green-300"};
const badge=(label:string)=><span className={"inline-block rounded-full px-2 py-1 text-xs "+(colors[label]||"bg-purple-950 text-purple-200")}>{label}</span>;
const date=(value:string)=>new Date(value).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"Asia/Kolkata"});
const stamp=(value?:string)=>value?date(value)+" "+new Date(value).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"}):"—";

export default function LeaveRequests(){
  const {data,submit}=useHr();
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const [type,setType]=useState("");
  const [month,setMonth]=useState("");
  const [page,setPage]=useState(1);
  const [checked,setChecked]=useState<string[]>([]);
  const [detail,setDetail]=useState<string>();
  const [creating,setCreating]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const groups=new Map<string,typeof data.records>();
  for(const r of data.records){
    if(r.kind!=="leave")continue;
    const key=r.requestId||r.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(r);
  }
  const requests=[...groups.values()].map(group=>{
    const r=group[0];
    const member=data.members.find(m=>m.id===r.employee);
    const end=group[group.length-1].day;
    return {...r,member,end,duration:group.length+" day"+(group.length===1?"":"s"),
      range:r.day===end?date(r.day):date(r.day).split(",")[0]+" – "+date(end),
      submitted:r.submittedAt||r.at,category:r.leaveType||types.find(t=>r.detail.toLowerCase().includes(t.toLowerCase()))||"Other"};
  }).sort((a,b)=>(b.submitted||"").localeCompare(a.submitted||""));
  const rows=requests.filter(r=>(!status||r.status===status)&&(!type||r.category===type)&&(!month||r.day.slice(0,7)<=month&&r.end.slice(0,7)>=month)&&
    ((r.member?.name||"")+" "+r.detail).toLowerCase().includes(query.toLowerCase()));
  const shown=rows.slice((page-1)*8,page*8);
  const current=detail===undefined?shown[0]:requests.find(r=>r.id===detail);
  const cards=[["Total Requests",FileText,"text-green-300"],["Pending",Hourglass,"text-yellow-300"],["Approved",Check,"text-green-300"],["Rejected",X,"text-red-300"]] as const;
  async function save(change:object){
    if(busy)return;
    setBusy(true);
    setError("");
    try{await submit(change);setCreating(false);setPage(1);}
    catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  function actions(r:typeof requests[number],full=false){
    return r.status==="Pending"&&(["Approved","Rejected"] as const).map((decision,i)=>{
      const Icon=i?X:Check;
      const label=i?"Reject Request":"Approve Request";
      return <button key={decision} disabled={busy} aria-label={label} className={"flex items-center justify-center gap-2 rounded-lg p-2 "+(i?"bg-red-800":"bg-green-700")+(full?" flex-1":"")}
        onClick={()=>void save({action:"resolve",id:r.id,status:decision})}><Icon size={16}/>{full&&label}</button>;
    });
  }
  function download(){
    const selected=rows.filter(r=>checked.includes(r.id));
    const csv=[["Employee","Leave Type","Date Range","Duration","Reason","Submitted On","Status"],...(selected.length?selected:rows).map(r=>[r.member?.name,r.category,r.range,r.duration,r.detail,stamp(r.submitted),r.status])]
      .map(row=>row.map(v=>'"'+(v||"").replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
    a.download="leave-requests.csv";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
    <header className="flex flex-wrap items-center gap-5">
      <Calendar size={56} className="rounded-xl bg-[#0b3924] p-3 text-green-300"/>
      <div className="mr-auto"><h1 className="text-3xl font-bold">Leave Requests</h1>Review, approve or reject employee leave requests.</div>
      <button className={primary} onClick={()=>setCreating(true)}><Plus size={20}/>Create Leave Request</button>
    </header>
    {creating&&<LeaveForm day={data.today} busy={busy} onSave={save} onCancel={()=>setCreating(false)}/>}
    {error&&<p role="alert" className="text-red-300">{error}</p>}
    <div className={"grid items-start gap-4 "+(current?"xl:grid-cols-[minmax(0,2.4fr)_minmax(340px,1fr)]":"")}>
      <div className="min-w-0 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([label,Icon,color])=><div key={label} className={panel+" flex gap-4 p-4"}>
          <Icon size={44} className={"rounded-xl bg-white/5 p-3 "+color}/><div>{label}<p className="text-2xl font-bold">{requests.filter(r=>label==="Total Requests"||r.status===label).length}</p><small className="text-white/65">All requests</small></div>
        </div>)}</div>
        <div className="flex flex-wrap gap-3 text-xs">
          <input className={control+" min-w-48 flex-1"} placeholder="Search by employee name, reason..." value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/>
          <select aria-label="Status" className={control} value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Status: All Status</option><option>Pending</option><option>Approved</option><option>Rejected</option></select>
          <select aria-label="Leave Type" className={control} value={type} onChange={e=>{setType(e.target.value);setPage(1)}}><option value="">Leave Type: All Leave Types</option>{[...new Set([...types,...data.leaveTypes.map(t=>t.name)])].map(t=><option key={t}>{t}</option>)}</select>
          <input aria-label="Date Range" type="month" className={control} value={month} onChange={e=>{setMonth(e.target.value);setPage(1)}}/>
          <button className={control} aria-label="Export CSV" onClick={download}><DownloadSimple size={18}/></button>
        </div>
        <div className={panel+" overflow-x-auto"}><table className="w-full min-w-[880px] text-left text-xs [&_td]:p-2 [&_th]:p-3">
          <thead><tr><th><input aria-label="Select all" type="checkbox" checked={shown.length>0&&shown.every(r=>checked.includes(r.id))} onChange={e=>setChecked(e.target.checked?shown.map(r=>r.id):[])}/></th>
            {["Employee","Leave Type","Date Range","Duration","Reason","Submitted On","Status","Actions"].map(t=><th key={t}>{t}</th>)}</tr></thead>
          <tbody>{shown.map(r=><tr key={r.id} className={"border-t border-white/10 "+(current?.id===r.id?"bg-white/[.035]":"")}>
            <td><input type="checkbox" aria-label={"Select "+r.member?.name} checked={checked.includes(r.id)} onChange={e=>setChecked(e.target.checked?[...checked,r.id]:checked.filter(id=>id!==r.id))}/></td>
            <td><button className="flex items-center gap-2 text-left" onClick={()=>setDetail(r.id)}><Avatar size={34} src={r.member?.avatar} className="bg-blue-700">{r.member?.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar><div><b>{r.member?.name}</b><p>{r.member?.title}</p></div></button></td>
            <td>{badge(r.category)}</td><td>{r.range}</td><td>{r.duration}</td><td className="max-w-32 break-words">{r.detail}</td><td>{stamp(r.submitted)}</td><td>{badge(r.status)}</td>
            <td><div className="flex gap-1">{actions(r)}<button aria-label="View details" onClick={()=>setDetail(r.id)}><DotsThreeVertical size={22}/></button></div></td>
          </tr>)}</tbody>
        </table>{!rows.length&&<p className="p-8 text-center">No leave requests found.</p>}</div>
        <footer className="flex items-center gap-2"><span className="mr-auto">Showing {rows.length?(page-1)*8+1:0}–{Math.min(page*8,rows.length)} of {rows.length} requests</span>
          <button className={control} disabled={page===1} onClick={()=>setPage(page-1)}><ArrowLeft/></button>
          {Array.from({length:Math.ceil(rows.length/8)},(_,i)=><button key={i} className={control+(i+1===page?" !bg-green-700":"")} onClick={()=>setPage(i+1)}>{i+1}</button>)}
          <button className={control} disabled={page*8>=rows.length} onClick={()=>setPage(page+1)}><ArrowRight/></button>
        </footer>
      </div>
      {current&&<aside className={panel+" space-y-4 p-4"}>
        <header className="flex justify-between border-b border-white/10 pb-4"><h2 className="text-xl font-bold">Leave Request Details</h2><button aria-label="Close details" onClick={()=>setDetail("")}><X size={20}/></button></header>
        <div className="flex items-center gap-3"><Avatar size={44} src={current.member?.avatar} className="bg-blue-700">{current.member?.name.slice(0,2)}</Avatar>
          <div className="mr-auto"><b>{current.member?.name}</b><p>{current.member?.title} · {current.member?.employeeId}</p></div>{badge(current.status)}</div>
        {[
          ["Request Information",[["Leave Type",current.category],["Date Range",current.range],["Duration",current.duration],["Reason",current.detail]]],
          ["Additional Information",[["Submitted On",stamp(current.submitted)],["Attachment","None"],["Leave Balance",current.member?.leave==null?"Unavailable":current.member.leave-data.records.filter(r=>r.kind==="leave"&&r.employee===current.employee&&r.status==="Approved"&&r.day.startsWith(data.today.slice(0,4))&&r.day<=data.today).length+" days remaining"]]],
          ["Approver & History",[["Reporting Manager",current.member?.manager||"—"],["Request History","Submitted · "+stamp(current.submitted)],["Reviewed By",current.reviewer||"—"]]]
        ].map(([heading,fields])=><section key={heading as string} className={panel+" p-3"}><h3 className="mb-3 font-bold">{heading as string}</h3>
          {(fields as string[][]).map(([label,value])=><div key={label} className="grid grid-cols-2 gap-3 border-t border-white/5 bg-white/[.025] p-3 text-xs"><span>{label}</span><span className="break-words">{value}</span></div>)}</section>)}
        <div className="flex gap-3">{actions(current,true)}</div>
      </aside>}
    </div>
  </div>;
}

