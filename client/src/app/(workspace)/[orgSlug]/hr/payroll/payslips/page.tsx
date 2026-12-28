"use client";
import {useState} from "react";
import {useSearchParams} from "next/navigation";
import Link from "next/link";
import {Users,FileText,Clock,Warning,Eye,DownloadSimple,DotsThreeVertical,CaretLeft,CaretRight,MagnifyingGlass,Calendar,User,CheckCircle} from "@phosphor-icons/react";
import {useHr,control,panel} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {Avatar} from "@/components/ui/avatar";
import {errorMessage} from "@/lib/api";
import {getWorkspace} from "@/lib/workspace-state";

const money=(n:number)=>n.toLocaleString("en-IN",{maximumFractionDigits:2});
const month=(p:string)=>new Date(p+"-01").toLocaleDateString("en-US",{month:"short",year:"numeric",timeZone:"UTC"});
export default function Payslips(){
 const {data}=useHr();
 const runs=(data.payroll??[]).slice().sort((a,b)=>b.period.localeCompare(a.period));
 const [period,setPeriod]=useState(useSearchParams().get("period")||runs.find(r=>r.stage===4)?.period||runs[0]?.period||data.today.slice(0,7));
 return <List key={period} period={period} setPeriod={setPeriod}/>;
}
function List({period,setPeriod}:{period:string;setPeriod:(p:string)=>void}){
 const {data,base,submit}=useHr();
 const [department,setDepartment]=useState("");
 const [employee,setEmployee]=useState("");
 const [search,setSearch]=useState("");
 const [page,setPage]=useState(1);
 const [selected,setSelected]=useState<number[]>([]);
 const [detail,setDetail]=useState<number>();
 const [menu,setMenu]=useState(false);
 const [busy,setBusy]=useState(false);
 const [failed,setFailed]=useState<number[]>([]);
 const [error,setError]=useState("");
 const runs=data.payroll??[];
 const run=runs.find(r=>r.period===period);
 const rows=(run?.lines??[]).map((r,i)=>{
   const m=data.members.find(m=>m.id===r.employee);
   return {...r,i,id:r.employeeId||m?.employeeId||"—",member:m,slip:run?.payslips?.find(s=>s.index===i)};
 });
 const visible=rows.filter(r=>(!department||r.member?.department===department)&&(!employee||String(r.i)===employee)&&[r.name,r.id,r.member?.email].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
 const checked=visible.filter(r=>selected.includes(r.i));
 const target=checked.length?checked:visible;
 const pending=target.filter(r=>!r.slip);
 const generated=rows.filter(r=>r.slip).length;
 const pages=Math.ceil(visible.length/8);
 const shown=visible.slice((page-1)*8,page*8);
 const current=rows.find(r=>r.i===detail);
 const share=(n:number)=> (rows.length?(100*n/rows.length).toFixed(1):0)+"% of total";
 const cards=[[Users,"Total Employees",rows.length,"In payroll for "+month(period),"bg-blue-950 text-blue-300"],[FileText,"Generated",generated,share(generated),"bg-green-950 text-green-300"],[Clock,"Pending",rows.length-generated-failed.length,share(rows.length-generated-failed.length),"bg-yellow-950 text-yellow-300"],[Warning,"Failed",failed.length,failed.length?"Retry generation":"No failed generations","bg-red-950 text-red-300"]] as const;
 async function generate(indices:number[]){
   if(busy||!indices.length)return;
   setBusy(true);setError("");
   try{await submit({action:"generatePayslips",period,indices});setSelected([]);setFailed(old=>old.filter(i=>!indices.includes(i)))}
   catch(e){setFailed(old=>[...new Set([...old,...indices])]);setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 function download(items:typeof rows,report=false){
   const csv=[["Employee","Employee ID","Department","Pay Period","Gross Pay (INR)","Deductions (INR)","Net Pay (INR)","Status"],...items.map(r=>[r.name,r.id,r.member?.department,period,r.gross,r.deduction,r.gross-r.deduction,r.slip?"Generated":failed.includes(r.i)?"Failed":"Pending"])].map(row=>row.map(v=>'"'+String(v??"").replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
   const a=document.createElement("a");
   a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
   a.download=period+(report?"-payslip-list":"-payslip-"+items[0].id)+".csv";
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 function reset(){setPage(1);setSelected([])}
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header><h1 className="text-3xl font-bold">Payslip Management</h1><p className="mt-1 text-base">Generate, manage and distribute employee payslips for each pay period.</p></header>
 <div className="flex flex-wrap items-center gap-4">
 {([[Calendar,"Pay Period",period],[Calendar,"Department",department],[User,"Employee",employee]] as const).map(([Icon,label,value],i)=><label key={label} className={panel+" flex min-w-48 flex-1 items-center gap-4 px-4 py-2"}>
 <Icon size={22}/><div className="flex-1 text-xs">{label}<select className="block w-full bg-transparent text-sm font-bold" value={value} onChange={e=>{reset();if(!i)setPeriod(e.target.value);else if(i===1){setDepartment(e.target.value);setEmployee("")}else setEmployee(e.target.value)}}>
 {i===0?[...new Set([period,...runs.map(r=>r.period)])].sort().reverse().map(p=><option key={p} value={p}>{month(p)}</option>):i===1?<><option value="">All Departments</option>{[...new Set(rows.map(r=>r.member?.department).filter(Boolean))].map(d=><option key={d}>{d}</option>)}</>:<><option value="">All Employees</option>{rows.filter(r=>!department||r.member?.department===department).map(r=><option value={r.i} key={r.i}>{r.name}</option>)}</>}
 </select></div></label>)}
 <label className={control+" flex flex-1 items-center gap-3"}><MagnifyingGlass size={21}/><input className="min-w-0 flex-1 bg-transparent" placeholder="Search by name, ID or email..." value={search} onChange={e=>{setSearch(e.target.value);reset()}}/></label>
 <button className={primary} disabled={busy||run?.stage!==4||!pending.length} onClick={()=>generate(pending.map(r=>r.i))}><FileText size={20}/>Generate Payslips</button>
 </div>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,title,count,hint,color])=><section className={panel+" flex items-center gap-5 p-5"} key={title}><Icon size={54} className={"rounded-2xl p-3 "+color}/><div><b>{title}</b><p className="text-3xl font-bold">{count}</p><p className="text-white/75">{hint}</p></div></section>)}</div>
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 {run&&run.stage!==4&&<Link className="text-yellow-300" href={base+"payroll/details?period="+period}>Complete payroll before generating payslips.</Link>}
 <section className={panel+" p-3"}>
 <header className="flex items-center gap-3 p-3"><div className="mr-auto"><h2 className="text-xl font-bold">Payslip List</h2>All employees in the selected pay period.</div>
 <button className={control+" flex gap-2"} onClick={()=>download(target,true)}><DownloadSimple size={18}/>Export</button>
 <div className="relative"><button className={control} aria-label="More actions" onClick={()=>setMenu(!menu)}><DotsThreeVertical size={20}/></button>
 {menu&&<div className={panel+" absolute right-0 z-10 grid w-48 gap-3 p-4"}><Link href={base+"payroll/details?period="+period}>Payroll Run Details</Link><button onClick={()=>{setDepartment("");setEmployee("");setSearch("");reset();setMenu(false)}}>Reset filters</button></div>}</div></header>
 <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left [&_td]:p-2 [&_th]:p-3">
 <thead className="bg-white/5"><tr><th><input type="checkbox" aria-label="Select all" checked={!!visible.length&&checked.length===visible.length} onChange={e=>setSelected(e.target.checked?visible.map(r=>r.i):[])}/></th>
 {["Employee","Employee ID","Department","Pay Period","Gross Pay (₹)","Deductions (₹)","Net Pay (₹)","Status","Actions"].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{shown.map(r=><tr key={r.i} className="border-b border-white/10">
 <td><input type="checkbox" aria-label={r.name} checked={selected.includes(r.i)} onChange={e=>setSelected(e.target.checked?[...selected,r.i]:selected.filter(n=>n!==r.i))}/></td>
 <td><div className="flex items-center gap-3"><Avatar size={36} src={r.member?.avatar} className="bg-blue-900">{r.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar><div><b>{r.name}</b><p className="text-xs text-white/65">{r.member?.email}</p></div></div></td>
 <td>{r.id}</td><td>{r.member?.department}</td><td>{month(period)}</td><td>{money(r.gross)}</td><td>{money(r.deduction)}</td><td className="font-bold">{money(r.gross-r.deduction)}</td>
 <td><span className={"inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs "+(r.slip?"bg-green-950 text-green-300":"bg-yellow-950 text-yellow-300")}>{r.slip?<><CheckCircle/>Generated</>:failed.includes(r.i)?<><Warning/>Failed</>:<><Clock/>Pending</>}</span></td>
 <td><div className="flex items-center gap-5">{r.slip?<><button aria-label={"View "+r.name} onClick={()=>setDetail(r.i)}><Eye size={20}/></button><button aria-label={"Download "+r.name} onClick={()=>download([r])}><DownloadSimple size={20}/></button></>:<button className={control+" flex gap-2"} disabled={busy||run?.stage!==4} onClick={()=>generate([r.i])}><FileText size={16}/>Generate</button>}
 <button aria-label={"Details for "+r.name} onClick={()=>setDetail(r.i)}><DotsThreeVertical size={20}/></button></div></td></tr>)}</tbody></table></div>
 {!visible.length&&<p className="p-8 text-center text-white/60">No employees found for this pay period.</p>}
 <footer className="flex flex-wrap items-center gap-2 p-4"><span className="mr-auto">Showing {visible.length?(page-1)*8+1:0}–{Math.min(page*8,visible.length)} of {visible.length} employees</span>
 <button disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>{Array.from({length:pages},(_,i)=><button key={i} className={control+(page===i+1?" !bg-green-700":"")} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button disabled={page>=pages} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </section>
 {current&&<div className="fixed inset-0 z-[90] grid place-items-center bg-black/70"><section role="dialog" aria-label="Payslip details" className={panel+" w-[min(440px,92vw)] space-y-4 p-6"}>
 <h2 className="text-xl font-bold">{getWorkspace()?.name} · {month(period)}</h2><p>{current.name} · {current.id}</p>
 {["Gross Pay","Deductions","Net Pay"].map((t,i)=><div key={t} className="flex justify-between border-t border-white/10 pt-3">{t}<b>₹{money([current.gross,current.deduction,current.gross-current.deduction][i])}</b></div>)}
 <p>{current.slip?"Generated by "+current.slip.actor+" · "+new Date(current.slip.at).toLocaleString():"Pending generation"}</p>
 <div className="flex justify-end gap-3"><button className={control} onClick={()=>setDetail(undefined)}>Close</button>{current.slip&&<button className={primary} onClick={()=>download([current])}>Download CSV</button>}</div></section></div>}
 </div>
}
