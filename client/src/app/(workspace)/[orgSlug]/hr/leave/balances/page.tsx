"use client";

import {useState} from "react";
import Link from "next/link";
import {Calendar,Stack,FileText,Gear,Plus,Clock,CheckCircle,Umbrella,DownloadSimple,DotsThreeVertical,CaretLeft,CaretRight,ArrowCounterClockwise,MagnifyingGlass} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {Avatar} from "@/components/ui/avatar";
import {errorMessage} from "@/lib/api";

const types=["Annual Leave","Sick Leave","Casual Leave","Unpaid Leave"];
const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
const percent=(n:number,total:number)=>total?Math.round(n*1000/total)/10+"%":"—";
export default function LeaveBalances(){
  const {data,base,submit}=useHr();
  const current=data.today.slice(0,4);
  const [year,setYear]=useState(current);
  const [search,setSearch]=useState("");
  const [department,setDepartment]=useState("");
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState<string[]>([]);
  const [editing,setEditing]=useState<string>();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const members=data.members.filter(m=>m.status==="Active");
  const allocations=data.allocations??[];
  const leaves=data.records.filter(r=>r.kind==="leave"&&r.day.startsWith(year));
  const years=[...new Set([current,String(Number(current)+1),String(Number(current)-1),...allocations.map(a=>a.year),...data.records.filter(r=>r.kind==="leave").map(r=>r.day.slice(0,4))])].sort().reverse();
  const rows=members.filter(m=>(!department||department===m.department)&&(m.name+" "+(m.employeeId||"")).toLowerCase().includes(search.trim().toLowerCase())).map(m=>{
    const records=leaves.filter(r=>r.employee===m.id);
    const days=allocations.find(a=>a.employee===m.id&&a.year===year)?.days??[year===current?m.leave??0:0,0,0,0];
    const balances=types.map((t,i)=>{
      const list=records.filter(r=>(r.leaveType||types.find(name=>r.detail.toLowerCase().includes(name.toLowerCase())))===t);
      const used=list.filter(r=>r.status==="Approved").length;
      return [days[i],used,days[i]-used-list.filter(r=>r.status==="Pending").length].join(" / ");
    });
    const used=records.filter(r=>r.status==="Approved").length;
    const pending=records.filter(r=>r.status==="Pending");
    return {m,days,balances,used,pending,total:sum(days)};
  });
  const total=sum(rows.map(r=>r.total));
  const used=sum(rows.map(r=>r.used));
  const pending=rows.flatMap(r=>r.pending);
  const remaining=total-used-pending.length;
  const shown=rows.slice((page-1)*7,page*7);
  const pages=Math.ceil(rows.length/7);
  const cards=[
    [Calendar,"Total Allocated",total,"Across "+rows.length+" employees","text-green-300"],
    [CheckCircle,"Total Used",used,percent(used,total)+" of allocated","text-blue-300"],
    [Clock,"Pending Requests",pending.length,new Set(pending.map(r=>r.requestId||r.id)).size+" leave requests","text-yellow-300"],
    [Umbrella,"Total Remaining",remaining,percent(remaining,total)+" remaining","text-green-300"]
  ] as const;
  function edit(id:string){
    setError("");
    setEditing(id);
  }
  async function save(form:FormData){
    setBusy(true);
    try{
      await submit({action:"allocateLeave",allocation:{employee:editing,year,days:types.map(t=>Number(form.get(t)))}});
      setEditing(undefined);
    }catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  function exportCsv(){
    const checked=rows.filter(r=>selected.includes(r.m.id));
    const csv=[["Employee","Employee ID","Department","Year",...types,"Overall Usage"],...(checked.length?checked:rows).map(r=>[r.m.name,r.m.employeeId,r.m.department,year,...r.balances,percent(r.used,r.total)])]
      .map(row=>row.map(v=>'"'+(v||"").replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
    a.download="leave-balances-"+year+".csv";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  return <div className="space-y-4 text-sm text-white [color-scheme:dark]">
    <header className="flex flex-wrap items-center gap-3">
      <div className="mr-auto"><h1 className="text-3xl font-bold">Leave Balances</h1><p>View and manage employee leave allocations, usage and remaining balance.</p></div>
      <button className={primary} onClick={()=>edit("")}><Plus size={20}/>Allocate Leave</button>
      <button className={control} aria-label="Export balances" onClick={exportCsv}><DotsThreeVertical size={20}/></button>
    </header>
    <nav className="flex flex-wrap gap-2">{([[Stack,"Balances"],[Calendar,"Requests"],[FileText,"Policies"],[Gear,"Types"]] as const).map(([Icon,label],i)=>
      <Link className={control+" flex items-center gap-3 px-6 "+(!i?"!border-green-500 !bg-[#074425]":"")} key={label} href={base+"leave/"+label.toLowerCase()}><Icon size={20}/>Leave {label}</Link>)}</nav>
    <section className={panel+" flex flex-wrap items-center gap-4 p-3"}>
      <label className={control+" flex min-w-60 flex-[1.4] items-center gap-2"}><MagnifyingGlass size={20}/><input className="w-full bg-transparent" placeholder="Search employee (e.g. Rohit, EMP-001)..." value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label>
      <select className={control+" flex-1"} aria-label="Department" value={department} onChange={e=>{setDepartment(e.target.value);setPage(1)}}><option value="">All Departments</option>{[...new Set(members.map(m=>m.department).filter(Boolean))].map(d=><option key={d}>{d}</option>)}</select>
      <select className={control+" flex-1"} aria-label="Year" value={year} onChange={e=>{setYear(e.target.value);setEditing(undefined);setSelected([])}}>{years.map(y=><option key={y} value={y}>Year: {y}</option>)}</select>
      <button className="flex items-center gap-2 text-green-300" onClick={()=>{setYear(current);setPage(1);setSearch("");setDepartment("");setSelected([]);setEditing(undefined)}}><ArrowCounterClockwise size={18}/>Reset</button>
    </section>
    {editing!==undefined&&<form action={save} className={panel+" space-y-4 p-5"}>
      <h2 className="text-xl font-bold">Allocate Leave · {year}</h2>
      <select required className={control} value={editing} onChange={e=>edit(e.target.value)}><option value="">Select employee</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
      <div className="grid gap-3 sm:grid-cols-4" key={editing}>{types.map((t,i)=><label key={t} className="grid gap-2">{t}<input type="number" min={0} max={366} required name={t} className={control} defaultValue={allocations.find(a=>a.year===year&&a.employee===editing)?.days[i]??(i===0&&year===current?members.find(m=>m.id===editing)?.leave??0:0)}/></label>)}</div>
      {error&&<p role="alert" className="text-red-300">{error}</p>}
      <div className="flex justify-end gap-3"><button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button disabled={busy} className={primary}>Save Allocation</button></div>
    </form>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,title,n,hint,color])=><div key={title} className={panel+" flex gap-4 p-4"}>
      <Icon size={48} className={"rounded-xl bg-white/5 p-3 "+color}/><div>{title}<p className="text-2xl font-bold">{n.toLocaleString("en-IN")} days</p><p className="text-white/70">{hint}</p></div>
    </div>)}</div>
    <section className={panel+" overflow-hidden"}>
      <header className="flex items-center justify-between gap-2 p-4"><div><h2 className="text-xl font-bold">Employee Leave Balances</h2><p>Leave allocation, usage and remaining balance for each employee.</p></div>
        <button className={control+" flex gap-2"} onClick={exportCsv}><DownloadSimple size={18}/>Export</button></header>
      <div className="overflow-x-auto"><table className="w-full min-w-[960px] text-left [&_td]:p-3 [&_th]:p-3">
        <thead className="bg-white/5"><tr><th><input type="checkbox" aria-label="Select all" checked={shown.length>0&&shown.every(r=>selected.includes(r.m.id))} onChange={e=>setSelected(e.target.checked?shown.map(r=>r.m.id):[])}/></th>
          {["Employee","Department",...types,"Overall Usage","Actions"].map(t=><th key={t} title="Allocated / Approved / Remaining after pending requests">{t}</th>)}</tr></thead>
        <tbody>{shown.map(r=><tr key={r.m.id} className="border-t border-white/10">
          <td><input type="checkbox" aria-label={r.m.name} checked={selected.includes(r.m.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.m.id]:selected.filter(id=>id!==r.m.id))}/></td>
          <td><div className="flex items-center gap-3"><Avatar src={r.m.avatar} size={34} className="bg-[#074425]">{r.m.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar><div><b>{r.m.name}</b><p className="text-xs text-white/65">{r.m.employeeId}</p></div></div></td>
          <td>{r.m.department}</td>{r.balances.map((v,i)=><td key={i}>{v}</td>)}
          <td><div className="flex items-center gap-3"><b>{percent(r.used,r.total)}</b><div className="h-2 w-28 rounded-full bg-white/10"><div className="h-full rounded-full bg-green-500" style={{width:(r.total?Math.min(100,r.used*100/r.total):0)+"%"}}/></div></div></td>
          <td><button aria-label={"Allocate leave for "+r.m.name} onClick={()=>edit(r.m.id)}><DotsThreeVertical size={22}/></button></td>
        </tr>)}</tbody>
      </table></div>
      <footer className="flex flex-wrap items-center gap-2 border-t border-white/10 p-4"><span className="mr-auto">Showing {rows.length?(page-1)*7+1:0}–{Math.min(page*7,rows.length)} of {rows.length} employees</span>
        <button className={control} disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>
        {Array.from({length:pages},(_,i)=>i+1).filter(n=>n===1||n===pages||Math.abs(n-page)<=1).map(n=><button key={n} className={control+(page===n?" !bg-green-700":"")} onClick={()=>setPage(n)}>{n}</button>)}
        <button className={control} disabled={page>=pages} onClick={()=>setPage(page+1)}><CaretRight/></button>
      </footer>
    </section>
  </div>;
}
