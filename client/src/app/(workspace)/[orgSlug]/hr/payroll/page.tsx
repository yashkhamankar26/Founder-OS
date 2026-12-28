"use client";
import {useState} from "react";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {Database,Plus,Calendar,Users,Wallet,Stack,Percent,DownloadSimple,House,Gear,Check,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {control,panel,useHr} from "../hr-shell";
import {primary} from "../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

const money=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
const date=(period:string,day=1)=>new Date(period+"-01T00:00:00Z").toLocaleDateString("en-US",{month:"short",year:"numeric",timeZone:"UTC",...(day?{day:"numeric"}:{})});
const last=(p:string)=>new Date(Date.UTC(+p.slice(0,4),+p.slice(5),0)).getUTCDate();
const range=(p:string)=>date(p).split(",")[0]+" – "+date(p).replace(" 1,", " "+last(p)+",");
const shift=(p:string,n:number)=>new Date(Date.UTC(+p.slice(0,4),+p.slice(5)-1+n,1)).toISOString().slice(0,7);
const labels=["Not started","Prepared","Approved","In Progress","Completed"];
const titles:Record<string,string>={payroll:"Payroll Overview",structures:"Salary Structures",assign:"Assign Employee Salary",run:"Run Monthly Payroll",review:"Payroll Review",details:"Payroll Run Details",payslips:"Payslip Management",tax:"Tax & Statutory Settings"};
export default function Payroll(){
 const {data,base,submit}=useHr();
 const route=usePathname().split("/").pop()||"payroll";
 const path=base+"payroll";
 const [period,setPeriod]=useState(useSearchParams().get("period")||data.today.slice(0,7));
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [employee,setEmployee]=useState("");
 const members=data.members.filter(m=>m.status==="Active");
 const member=members.find(m=>m.id===employee);
 const runs=(data.payroll??[]).slice().sort((a,b)=>b.period.localeCompare(a.period));
 const run=runs.find(r=>r.period===period);
 const stage=run?.stage??0;
 const lines=run?.lines??members.filter(m=>m.salary).map(m=>({name:m.name,gross:Math.round(m.salary!*100/12)/100,deduction:m.deduction??0}));
 const gross=lines.reduce((s,l)=>s+l.gross,0);
 const tax=lines.reduce((s,l)=>s+l.deduction,0);
 const next=shift(period,1);
 const link=(key:string,p=period)=>path+(key?"/"+key:"")+"?period="+p;
 async function save(change:object){
   setBusy(true);setError("");
   try{await submit(change)}catch(e){setError(errorMessage(e))}finally{setBusy(false)}
 }
 function report(){
   const csv=[["Employee","Gross","Deductions","Net"],...lines.map(l=>[l.name,l.gross,l.deduction,l.gross-l.deduction])].map(row=>row.map(v=>'"'+String(v).replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=period+"-payroll.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 const history=<section className={panel+" overflow-x-auto p-4"}>
   <Link className="float-right" href={link("details")}>View All →</Link><h2 className="mb-3 text-lg font-bold">Recent Payroll Runs</h2>
   <table className="w-full min-w-[650px] text-left [&_td]:py-2"><thead><tr>{["Period","Employees","Gross Payroll","Deductions","Net Payroll","Status","Actions"].map(t=><th key={t}>{t}</th>)}</tr></thead>
   <tbody>{runs.slice(0,route==="payroll"?4:undefined).map(r=>{
     const g=r.lines.reduce((s,l)=>s+l.gross,0),d=r.lines.reduce((s,l)=>s+l.deduction,0);
     return <tr key={r.period} className="border-t border-white/10"><td><b>{date(r.period,0)}</b><p className="text-xs">{range(r.period)}</p></td><td>{r.lines.length}</td><td>{money(g)}</td><td>{money(d)}</td><td>{money(g-d)}</td><td className="text-green-300">{r.stage?labels[r.stage]:"Draft"}</td><td><Link href={link("details",r.period)}>•••</Link></td></tr>
   })}</tbody></table>{!runs.length&&<p className="py-4 text-white/60">No payroll runs yet.</p>}
 </section>;
 return <div className="space-y-4 text-sm text-white [color-scheme:dark]">
 <header className="flex items-center gap-5"><Database size={54} className="rounded-xl bg-green-950 p-3 text-green-300"/>
 <div className="mr-auto"><h1 className="text-3xl font-bold">{titles[route]}</h1>Manage payroll, process salaries and track payroll history.</div>
 <Link className={primary} href={link("run")}><Plus size={20}/>Run Payroll</Link></header>
 <nav className="flex flex-wrap gap-3">{([[House,"Overview","payroll"],[Calendar,"Payroll Runs","details"],[Users,"Employees","assign"],[Percent,"Deductions & Taxes","tax"],[Stack,"Salary Components","structures"],[Gear,"Settings","tax"]] as const).map(([Icon,label,key])=><Link key={label} className={control+" flex gap-3 "+(route===key&&label!=="Settings"?"!bg-green-950 !border-green-500":"")} href={link(key==="payroll"?"":key)}><Icon size={20}/>{label}</Link>)}</nav>
 <div className={panel+" flex flex-wrap items-center gap-4 p-3"}>Payroll Period<input aria-label="Payroll Period" type="month" className={control} value={period} onChange={e=>{if(e.target.value)setPeriod(e.target.value)}}/>{range(period)}
 <button className={control+" ml-auto flex gap-2"} onClick={report}><DownloadSimple size={18}/>Download Report</button></div>
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 {route==="payroll"?<>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{([[Wallet,"Gross Payroll",money(gross),"Total earnings (CTC) for "+lines.length+" employees","bg-green-950 text-green-300"],[Stack,"Net Payroll",money(gross-tax),"Amount to be disbursed to employees","bg-purple-950 text-purple-300"],[Percent,"Taxes & Deductions",money(tax),"PF, ESI, TDS and other deductions","bg-red-950 text-red-300"],[Users,"Employees Paid",(stage===4?lines.length:0)+" / "+lines.length,"Employees processed this month","bg-blue-950 text-blue-300"]] as const).map(([Icon,label,value,hint,color])=><div key={label} className={panel+" flex gap-4 p-4"}><Icon size={52} className={"rounded-xl p-3 "+color}/><div>{label}<p className="text-2xl font-bold">{value}</p><small>{hint}</small></div></div>)}</div>
 <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
 <section className={panel+" p-5"}><h2 className="border-b border-white/10 pb-3 text-lg font-bold">Payroll Processing Status</h2>
 <div className="mt-4 grid gap-3 lg:grid-cols-[3fr_1fr]"><div className="grid grid-cols-4 text-center">{["Prepare Payroll","Review & Approve","Process Payment","Complete"].map((label,i)=><div key={label}><div className={"mx-auto mb-3 grid size-10 place-items-center rounded-full "+(i<stage?"bg-green-600":"bg-white/10")}>{i<stage?<Check/>:i+1}</div><b>{label}</b><p className="text-xs text-white/70">{["Earnings, deductions and approvals","HR and finance approval","Disburse salaries to employees","Generate payslips and close payroll"][i]}</p></div>)}</div>
 <div className="space-y-2 border-l border-white/10 pl-4"><b>Current Payroll</b><p className="text-green-300">{run&&!stage?"Draft":labels[stage]}</p><p>{range(period)}</p><p>Employees {lines.length}</p><p>Total Payout {money(gross-tax)}</p><progress className="w-full accent-green-500" value={stage} max={4}/>{stage*25}%</div></div></section>
 <section className={panel+" space-y-3 p-5"}><h2 className="border-b border-white/10 pb-3 text-lg font-bold">Upcoming Payroll</h2><b>{date(next,0)} Payroll</b><p>Pay Period　{range(next)}</p><p>Process By　{date(next).replace(" 1,"," "+(last(next)-1)+",")}</p><p>Payout Date　{range(next).split(" – ")[1]}</p></section>
 </div>
 <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">{history}
 <section className={panel+" p-4"}><div className="flex items-center justify-between"><h2 className="text-lg font-bold">Payroll Calendar</h2><button onClick={()=>setPeriod(shift(period,-1))}><CaretLeft/></button>{date(period,0)}<button onClick={()=>setPeriod(shift(period,1))}><CaretRight/></button></div>
 <div className="mt-4 flex gap-4"><div className="grid flex-1 grid-cols-7 text-center text-xs">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><b key={d}>{d}</b>)}{Array.from({length:new Date(period+"-01").getUTCDay()},(_,i)=><div key={i}/>)}{Array.from({length:last(period)},(_,i)=><span key={i} className={"rounded py-2 "+(i+1===last(period)?"bg-green-600":i===26?"ring-1 ring-green-400":"")}>{i+1}</span>)}</div>
 <div className="space-y-4 text-xs">{["Payroll Preparation","Review & Approval","Salary Payout"].map((t,i)=><p key={t}>{date(period,0)} · {[27,28,last(period)][i]}<br/>{t}</p>)}</div></div></section></div>
 </>:route==="assign"||route==="tax"||route==="structures"?<section className={panel+" space-y-4 p-5"}>
 <select className={control} value={employee} onChange={e=>setEmployee(e.target.value)}><option value="">Select employee</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
 {member&&<form key={employee} className="flex flex-wrap items-end gap-4" action={form=>save({action:"salary",employee,annual:Number(form.get("annual")),deduction:Number(form.get("deduction"))})}>
 <label>Annual salary<input className={control+" block"} required type="number" min="0" step=".01" name="annual" defaultValue={member.salary??0}/></label>
 <label>Monthly deductions<input className={control+" block"} required type="number" min="0" step=".01" name="deduction" defaultValue={member.deduction??0}/></label>
 <button disabled={busy} className={primary}>Save Salary</button></form>}
 {members.map(m=><p key={m.id} className="border-t border-white/10 pt-3">{m.name} · {money(m.salary??0)} annually · {money(m.deduction??0)} monthly deductions</p>)}</section>:<>
 <section className={panel+" space-y-4 p-5"}><h2 className="text-xl font-bold">{run&&!stage?"Draft":labels[stage]}</h2>
 {route==="payslips"&&stage!==4?<p>Complete payroll to view payslips.</p>:lines.map((l,i)=><div className="flex justify-between border-t border-white/10 py-3" key={i}><b>{l.name}</b><span>Gross {money(l.gross)} · Deductions {money(l.deduction)} · Net {money(l.gross-l.deduction)}</span></div>)}
 {route!=="payslips"&&stage===1?<Link className={primary} href={link("review")}>Payroll Review</Link>:route!=="payslips"&&stage<4&&<button className={primary} disabled={busy} onClick={()=>save({action:"payrollRun",period,stage:stage+1})}>{["Prepare Payroll","Approve Payroll","Mark Payment In Progress","Confirm Paid & Complete"][stage]}</button>}</section>{history}</>}
 </div>
}
