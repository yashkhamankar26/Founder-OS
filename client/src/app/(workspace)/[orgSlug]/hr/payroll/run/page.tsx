"use client";
import {useState} from "react";
import Link from "next/link";
import {useSearchParams,useRouter} from "next/navigation";
import {Calendar,Wallet,Database,Stack,Users,Percent,Bank,FileText,Gear,DownloadSimple,Play,CaretRight,CaretLeft,Check} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {Avatar} from "@/components/ui/avatar";
import {errorMessage} from "@/lib/api";

const money=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
export default function RunPayroll(){
 const {data,base}=useHr();
 const [period,setPeriod]=useState(useSearchParams().get("period")||data.today.slice(0,7));
 return <Preview key={period} period={period} setPeriod={setPeriod} path={base+"payroll/"}/>;
}
function Preview({period,setPeriod,path}:{period:string;setPeriod:(p:string)=>void;path:string}){
 const {data,submit}=useHr();
 const router=useRouter();
 const run=data.payroll?.find(r=>r.period===period);
 const locked=!!run?.stage;
 const staff=data.members.filter(m=>m.status==="Active"&&m.salary);
 const [selected,setSelected]=useState(run?run.lines.map(l=>l.employee||""):staff.map(m=>m.id));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [page,setPage]=useState(1);
 const month=new Date(period+"-01").toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"});
 const rows=locked?run!.lines.map((l,i)=>({...l,id:l.employee||String(i),member:data.members.find(m=>m.id===l.employee)})):staff.map(m=>({id:m.id,name:m.name,member:m,gross:Math.round(m.salary!*100/12)/100,deduction:m.deduction??0}));
 const lines=rows.filter(r=>locked||selected.includes(r.id));
 const gross=lines.reduce((s,l)=>s+l.gross,0);
 const deductions=lines.reduce((s,l)=>s+l.deduction,0);
 const attendance=lines.filter(l=>data.records.some(r=>r.kind==="attendance"&&r.employee===l.id&&r.day.startsWith(period))).length;
 const valid=lines.filter(l=>l.deduction<=l.gross).length;
 const checks=[
  [Calendar,"Attendance Validation","Verify and lock attendance for "+month+".",attendance+"/"+lines.length,attendance===lines.length,"../attendance/logs"],
  [Stack,"Salary Assignments","Confirm salary structure, allowances and variable pay.",lines.length+"/"+lines.length,true,"assign"],
  [Percent,"Tax Calculations","Calculate TDS and other statutory deductions.",valid+"/"+lines.length,valid===lines.length,"tax"],
  [Bank,"Bank Details","Verify active bank accounts for salary payout.","Unverified",false,"details"]
 ] as const;
 const href=(key:string)=>path+key+"?period="+period;
 async function save(stage:number){
   if(busy||!lines.length)return;
   setBusy(true);setError("");
   try{
     await submit({action:"payrollRun",period,stage,employees:lines.map(l=>l.id)});
     if(stage)router.push(href("review"));
   }catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 function exportCsv(){
   const csv=[["Employee","Designation","Gross Pay","Deductions","Net Pay"],...lines.map(l=>[l.name,l.member?.title,l.gross,l.deduction,l.gross-l.deduction])].map(row=>row.map(v=>'"'+String(v??"").replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=period+"-payroll.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex items-center gap-5"><Calendar size={55} className="rounded-2xl bg-green-950 p-3 text-green-300"/><div><h1 className="text-3xl font-bold">Run Monthly Payroll</h1>Process salaries, deductions and payouts for your team.</div></header>
 <nav className="flex flex-wrap gap-3">{([[Bank,"Run Payroll","run"],[Wallet,"Payroll History","details"],[Calendar,"Salary Structure","structures"],[FileText,"Deductions & Benefits","assign"],[Percent,"Compliance (TDS, PF, ESI)","tax"],[Database,"Bank Payouts","review"],[Gear,"Settings","tax"]] as const).map(([Icon,label,key],i)=><Link key={label} href={href(key)} className={control+" flex items-center gap-3 "+(!i?"!border-green-500 !bg-green-950":"")}><Icon size={19}/>{label}</Link>)}</nav>
 <div className="flex flex-wrap items-end gap-6">
 <label className="grid gap-1">Payroll Period<input className={control+" w-72"} type="month" value={period} onChange={e=>{if(e.target.value)setPeriod(e.target.value)}}/></label>
 <div>Employee Count<div className={control+" mt-1 flex gap-3"}><Users size={20}/>{lines.length} Employees</div></div>
 <div className="ml-auto py-3">Payroll Status <b className="ml-3 rounded-full bg-white/10 px-4 py-2">{run?["Draft","Prepared","Approved","In Progress","Completed"][run.stage]:"Not Started"}</b></div>
 <Link href={href("tax")} className={control+" flex gap-2"}><Gear size={20}/>Payroll Settings</Link>
 </div>
 <div className="grid gap-4 md:grid-cols-3">{([[Wallet,"Total Gross Pay",gross,"Basic + Allowances + Other Earnings"],[Stack,"Estimated Deductions",deductions,"PF + TDS + ESI + Other Deductions"],[Database,"Net Payroll (Payout)",gross-deductions,"Amount to be paid to employees"]] as const).map(([Icon,title,n,hint],i)=><div key={title} className={panel+" flex gap-5 p-5 "+(i===2?"!border-green-500 !bg-green-950":"")}><Icon size={60} className="rounded-2xl bg-white/10 p-3"/><div>{title}<p className="my-1 text-2xl font-bold">{money(n)}</p>{hint}</div></div>)}</div>
 <div className="grid gap-5 xl:grid-cols-[1fr_1.65fr]">
 <section className={panel+" p-5"}><span className="float-right rounded-full bg-green-950 px-3 py-1 text-green-300">{lines.length?checks.filter(c=>c[4]).length:0} of 4 complete</span>
 <h2 className="text-xl font-bold">Payroll Checklist</h2><p className="mb-3">Complete the required steps before running payroll.</p>
 {checks.map(([Icon,label,hint,count,done,key],i)=><Link key={label} href={href(key)} className="flex items-center gap-4 border-t border-white/10 py-4">
 <span className="grid size-5 shrink-0 place-items-center rounded bg-white/10">{done&&lines.length>0&&<Check className="text-green-400"/>}</span>
 <Icon size={46} className="shrink-0 rounded-xl bg-white/5 p-3"/><div className="flex-1"><b>{label}</b><p className="text-xs">{hint}</p></div><span className="rounded-full bg-white/5 px-2 py-1">{count}</span><CaretRight/></Link>)}
 <p className="text-xs text-white/65">Attendance shows recorded entries. Deductions use saved monthly amounts. Bank verification is external.</p>
 </section>
 <section className={panel+" min-w-0 p-4"}><button className={control+" float-right flex gap-2"} onClick={exportCsv}><DownloadSimple size={18}/>Export</button>
 <h2 className="text-xl font-bold">Employee Payroll Preview</h2><p>Review employee-wise salary details for {month}.</p>
 <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[650px] text-left [&_td]:p-2 [&_th]:p-2">
 <thead className="bg-white/5"><tr><th><input type="checkbox" aria-label="Select all" disabled={locked} checked={!!rows.length&&lines.length===rows.length} onChange={e=>setSelected(e.target.checked?rows.map(r=>r.id):[])}/></th>{["Employee","Designation","Gross Pay","Deductions","Net Pay"].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{rows.slice((page-1)*5,page*5).map(r=><tr key={r.id} className="border-t border-white/10">
 <td><input type="checkbox" aria-label={r.name} disabled={locked} checked={locked||selected.includes(r.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.id]:selected.filter(id=>id!==r.id))}/></td>
 <td><div className="flex items-center gap-3"><Avatar size={34} src={r.member?.avatar} className="bg-blue-700">{r.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar><div><b>{r.name}</b><p className="text-xs">{r.member?.employeeId}</p></div></div></td>
 <td>{r.member?.title}</td><td>{money(r.gross)}</td><td>{money(r.deduction)}</td><td className="font-bold text-green-300">{money(r.gross-r.deduction)}</td></tr>)}</tbody></table></div>
 {!rows.length&&<Link href={href("assign")} className="text-green-300">Assign employee salaries to start payroll.</Link>}
 <footer className="mt-4 flex items-center gap-2"><span className="mr-auto">Showing {Math.min(5,rows.length-(page-1)*5)} of {rows.length} employees</span>
 <button disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>{Array.from({length:Math.ceil(rows.length/5)},(_,i)=><button key={i} className={"rounded p-2 "+(page===i+1?"bg-green-700":"")} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button disabled={page*5>=rows.length} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </section></div>
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <footer className="flex justify-end gap-4">{locked?<Link className={primary} href={href("review")}>Payroll Review</Link>:<>
 <button disabled={busy||!lines.length} className={control+" flex items-center gap-3 px-6"} onClick={()=>save(0)}><FileText size={20}/>Save as Draft</button>
 <button disabled={busy||!lines.length} className={primary+" px-8 py-4"} onClick={()=>save(1)}><Play size={20}/>Run Payroll</button></>}</footer>
 </div>
}
