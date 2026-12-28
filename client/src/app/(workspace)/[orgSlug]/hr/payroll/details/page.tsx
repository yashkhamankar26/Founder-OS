"use client";
import {useState} from "react";
import Link from "next/link";
import {useSearchParams,useRouter} from "next/navigation";
import {ArrowLeft,Database,Users,Wallet,ShieldCheck,Check,DownloadSimple,Bank,DotsThreeVertical,User,ChartPie,Stack,ClockCounterClockwise,MagnifyingGlass,Funnel,Eye,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {Avatar} from "@/components/ui/avatar";

const money=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
const stages=["Draft","Prepare Payroll","Review & Approve","Process Payments","Completed"];
const status=["Draft","Prepared","Approved","In Progress","Completed"];
const date=(v:string)=>new Date(v).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"Asia/Kolkata"});
const stamp=(v:string)=>date(v)+", "+new Date(v).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"});
const month=(p:string)=>new Date(p+"-01").toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"});
type Run=ReturnType<typeof useHr>["data"]["payroll"][number];
function totals(lines:Run["lines"]){
 const gross=lines.reduce((s,r)=>s+r.gross,0),deduction=lines.reduce((s,r)=>s+r.deduction,0);
 return [lines.length,gross,deduction,gross-deduction];
}
export default function Details(){
 const {data,base}=useHr();
 const router=useRouter();
 const path=base+"payroll";
 const runs=(data.payroll??[]).slice().sort((a,b)=>b.period.localeCompare(a.period));
 const period=useSearchParams().get("period")||runs[0]?.period;
 const run=runs.find(r=>r.period===period);
 return <div className="space-y-4 text-white">
 <header className="flex flex-wrap items-center gap-5"><Link className={control} href={path} aria-label="Back to payroll"><ArrowLeft size={22}/></Link>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Payroll Run Details</h1><p className="text-sm">Detailed summary, status and employee-wise breakdown for this payroll run.</p></div>
 {runs.length>0&&<select className={control} aria-label="Payroll run" value={period} onChange={e=>router.replace(path+"/details?period="+e.target.value)}>{runs.map(r=><option key={r.period} value={r.period}>{month(r.period)}</option>)}</select>}</header>
 {run?<Breakdown key={run.period} run={run} runs={runs} path={path}/>:<section className={panel+" p-6"}>No payroll run found. <Link className="text-green-300" href={path+"/run"}>Run Monthly Payroll</Link></section>}
 </div>
}
function Breakdown({run,runs,path}:{run:Run;runs:Run[];path:string}){
 const {data}=useHr();
 const [tab,setTab]=useState(0);
 const [query,setQuery]=useState("");
 const [department,setDepartment]=useState("");
 const [filters,setFilters]=useState(false);
 const [page,setPage]=useState(1);
 const [detail,setDetail]=useState<number>();
 const [menu,setMenu]=useState(false);
 const [exporting,setExporting]=useState(false);
 const p=run.period;
 const previous=new Date(Date.UTC(+p.slice(0,4),+p.slice(5)-2,1)).toISOString().slice(0,7);
 const prior=runs.find(r=>r.period===previous);
 const before=prior&&totals(prior.lines);
 const amounts=totals(run.lines);
 const history=run.history??[];
 const latest=history.at(-1);
 const end=new Date(Date.UTC(+p.slice(0,4),+p.slice(5),0)).toISOString().slice(0,10);
 const rows=run.lines.map((r,i)=>{
   const m=data.members.find(m=>m.id===r.employee);
   return {...r,i,id:r.employeeId||m?.employeeId||"—",title:r.designation||m?.title||"—",department:m?.department,avatar:m?.avatar};
 });
 const visible=rows.filter(r=>(!department||r.department===department)&&(r.name+" "+r.id).toLowerCase().includes(query.toLowerCase()));
 const pages=Math.ceil(visible.length/5);
 const current=rows.find(r=>r.i===detail);
 const payment=run.stage===4?"Paid":run.stage===3?"Processing":"Pending";
 const tabs=[[User,"Employee Payments"],[ChartPie,"Deductions Summary"],[Stack,"Earnings Summary"],[ClockCounterClockwise,"Run History"]] as const;
 function download(bank=false){
   const table=bank?[["Employee ID","Employee","Net Pay","Period"],...rows.map(r=>[r.id,r.name,r.gross-r.deduction,p])]:[["Employee","Employee ID","Designation","Gross Salary","Deductions","Net Pay","Payment Status"],...rows.map(r=>[r.name,r.id,r.title,r.gross,r.deduction,r.gross-r.deduction,payment])];
   const csv=table.map(row=>row.map(v=>'"'+String(v).replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=p+(bank?"-payout-amounts":"-payroll")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   setExporting(false);
 }
 return <div className="space-y-4 text-sm">
 <section className={panel+" flex flex-wrap items-center gap-5 p-4"}>
 <Database size={62} className="rounded-xl bg-green-950 p-3 text-green-300"/>
 <div className="mr-auto"><div className="flex items-center gap-4"><h2 className="text-2xl font-bold">{month(p)} Payroll</h2><span className="rounded-full bg-green-950 px-4 py-1 text-green-300">{status[run.stage]}</span></div>
 <div className="mt-2 flex flex-wrap gap-5 text-xs"><span>Payroll Period: {date(p+"-01")} – {date(end)}</span><span>Run Date: {latest?stamp(latest.at):"Unavailable"}</span><span>Processed by: {latest?.actor||"Unavailable"}</span></div></div>
 <div className="relative"><button className={control+" flex gap-2"} onClick={()=>setExporting(!exporting)}><DownloadSimple size={18}/>Export Report</button>
 {exporting&&<div className={panel+" absolute right-0 z-10 grid w-44 gap-3 p-3"}><button onClick={()=>download()}>Download CSV</button><button onClick={()=>window.print()}>Print / Save PDF</button></div>}</div>
 <button className={primary} disabled={run.stage<2} title="Payout amounts only. Bank details are unavailable." onClick={()=>download(true)}><Bank size={19}/>Download Bank File</button>
 <div className="relative"><button aria-label="More actions" className={control} onClick={()=>setMenu(!menu)}><DotsThreeVertical size={20}/></button>
 {menu&&<div className={panel+" absolute right-0 z-10 grid w-48 gap-3 p-4"}><Link href={path+"/review?period="+p}>Payroll Review</Link><Link href={path+"/payslips?period="+p}>Payslip Management</Link></div>}</div>
 </section>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{([Users,Wallet,ShieldCheck,Database]).map((Icon,i)=><div key={i} className={panel+" flex gap-4 p-4 "+(i===3?"!border-green-600 !bg-green-950/50":"")}>
 <Icon size={58} className="rounded-xl bg-white/10 p-3"/><div>{["Total Employees","Gross Payroll","Total Deductions","Net Payroll"][i]}<p className="text-2xl font-bold">{i?money(amounts[i]):amounts[i]}</p>
 <p className="text-xs text-green-300">{before&&before[i]?((amounts[i]-before[i])>0?"+":"")+(i?((amounts[i]-before[i])*100/before[i]).toFixed(1)+"%":amounts[i]-before[i])+" vs. "+month(previous):"No prior comparison"}</p></div></div>)}</div>
 <section className={panel+" p-4"}><h2 className="text-lg font-bold">Payroll Timeline</h2>
 <div className="mt-3 grid grid-cols-4 text-center">{stages.slice(1).map((title,i)=>{
 const event=history.slice().reverse().find(e=>e.stage===i+1);
 return <div key={title} className="relative"><div className={"mx-auto mb-2 grid size-7 place-items-center rounded-full "+(run.stage>i?"bg-green-400 text-black":"bg-white/10")}>{run.stage>i?<Check/>:i+1}</div>
 {i<3&&<div className={"absolute left-[54%] top-3 h-0.5 w-[92%] "+(run.stage>i+1?"bg-green-400":"bg-white/15")}/>}
 <b>{title}</b><p className="text-xs text-white/75">{run.stage<=i?"Pending":event?date(event.at):"Unavailable"}</p></div>
 })}</div></section>
 <nav className="flex flex-wrap gap-3">{tabs.map(([Icon,label],i)=><button key={label} className={control+" flex items-center gap-3 px-6 "+(tab===i?"!border-green-500 !bg-green-950":"")} onClick={()=>setTab(i)}><Icon size={20}/>{label}</button>)}</nav>
 <section className={panel+" p-4"}>
 {tab===3?<div>{history.length?history.slice().reverse().map((e,i)=><p key={i} className="border-b border-white/10 py-3">{stages[e.stage]} · {stamp(e.at)} · {e.actor}</p>):"No recorded history."}</div>:tab!==0?<div><h2 className="text-xl font-bold">{tabs[tab][1]} · {money(amounts[tab===1?2:1])}</h2>{rows.map(r=><div key={r.i} className="flex justify-between border-b border-white/10 py-3">{r.name}<b>{money(tab===1?r.deduction:r.gross)}</b></div>)}</div>:<>
 <header className="mb-3 flex flex-wrap items-center gap-3"><div className="mr-auto"><h2 className="text-lg font-bold">Employee Payment Breakdown</h2>Salary, allowances, deductions and net payment for each employee in this payroll run.</div>
 <label className={control+" flex gap-3"}><MagnifyingGlass size={20}/><input className="w-60 bg-transparent" placeholder="Search employee by name or ID..." value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></label>
 <button className={control+" flex gap-2"} onClick={()=>setFilters(!filters)}><Funnel size={18}/>Filters</button></header>
 {filters&&<select aria-label="Department" className={control+" mb-3"} value={department} onChange={e=>{setDepartment(e.target.value);setPage(1)}}><option value="">All Departments</option>{[...new Set(rows.map(r=>r.department).filter(Boolean))].map(d=><option key={d}>{d}</option>)}</select>}
 <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-left [&_td]:p-2 [&_th]:p-3"><thead className="bg-white/10"><tr>{["#","Employee","Employee ID","Designation","Gross Salary","Deductions","Net Pay","Payment Status",""].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{visible.slice((page-1)*5,page*5).map(r=><tr key={r.i} className="border-b border-white/10"><td>{r.i+1}</td><td><div className="flex items-center gap-3"><Avatar src={r.avatar} size={32} className="bg-green-950">{r.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar><div>{r.name}<p className="text-xs">{r.title}</p></div></div></td><td>{r.id}</td><td>{r.title}</td><td>{money(r.gross)}</td><td>{money(r.deduction)}</td><td className="font-bold">{money(r.gross-r.deduction)}</td><td><span className="rounded-full bg-green-950 px-3 py-1 text-green-300">{payment}</span></td><td><button className={control} aria-label={"View "+r.name} onClick={()=>setDetail(r.i)}><Eye size={17}/></button></td></tr>)}</tbody></table></div>
 <footer className="mt-4 flex flex-wrap items-center gap-2"><span className="mr-auto">Showing {visible.length?(page-1)*5+1:0} – {Math.min(page*5,visible.length)} of {visible.length} employees</span>
 <button disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>{Array.from({length:pages},(_,i)=><button key={i} className={control+(page===i+1?" !bg-green-700":"")} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button disabled={page>=pages} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </>}
 </section>
 {current&&<div className="fixed inset-0 z-[90] grid place-items-center bg-black/70"><section role="dialog" aria-label="Employee payment" className={panel+" space-y-4 p-6"}><h2 className="text-xl font-bold">{current.name} · {current.id}</h2><p>{current.title} · {payment}</p><p>Gross {money(current.gross)} − Deductions {money(current.deduction)} = {money(current.gross-current.deduction)}</p><button className={control} onClick={()=>setDetail(undefined)}>Close</button></section></div>}
 </div>
}
