"use client";
import {useState} from "react";
import Link from "next/link";
import {useRouter,useSearchParams} from "next/navigation";
import {Calendar,Users,CurrencyInr,Minus,Wallet,Check,Warning,FileText,Eye,Pencil,DotsThreeVertical,DownloadSimple,MagnifyingGlass,ArrowBendUpLeft} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {Avatar} from "@/components/ui/avatar";
import {errorMessage} from "@/lib/api";
import {defaults} from "../templates";

const money=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
const badge="rounded-full px-3 py-1 text-xs font-semibold ";
export default function PayrollReview(){
 const {data,base,submit}=useHr();
 const router=useRouter();
 const path=base+"payroll/";
 const runs=data.payroll??[];
 const period=useSearchParams().get("period")||runs.find(r=>r.stage===1)?.period||data.today.slice(0,7);
 const run=runs.find(r=>r.period===period);
 const [search,setSearch]=useState("");
 const [department,setDepartment]=useState("");
 const [status,setStatus]=useState("");
 const [selected,setSelected]=useState<number[]>([]);
 const [detail,setDetail]=useState<number>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const month=new Date(period+"-01");
 const label=month.toLocaleDateString("en-US",{month:"short",year:"numeric",timeZone:"UTC"});
 const last=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
 const prev=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()-1,1)).toISOString().slice(0,7);
 const prior=runs.find(r=>r.period===prev);
 const rows=(run?.lines??[]).map((line,i)=>{
   const member=data.members.find(m=>m.id===line.employee);
   const old=prior?.lines.find(l=>l.employee&&l.employee===line.employee);
   const assignment=data.salaryAssignments?.find(a=>a.employee===line.employee);
   const structure=[...data.structures,...defaults].find(t=>t.id===assignment?.structure||t.employees.includes(line.employee||""));
   const alert=old&&line.gross>old.gross?"Gross pay increased ("+money(old.gross)+" → "+money(line.gross)+")":old&&line.deduction>old.deduction?"Higher deduction than last month: "+money(line.deduction):line.deduction>line.gross?"Deductions exceed gross pay":"";
   const reviewed=!!run&&(run.stage>1||run.reviewed?.includes(i));
   return {...line,i,member,structure:structure?.name||"—",alert,reviewed,status:reviewed?"Reviewed":alert?"Exception":"Pending Review"};
 });
 const alerts=rows.filter(r=>r.alert);
 const reviewed=rows.filter(r=>r.reviewed).length;
 const visible=rows.filter(r=>(!status||r.status===status)&&(!department||r.member?.department===department)&&[r.name,r.member?.employeeId,r.member?.department].join(" ").toLowerCase().includes(search.toLowerCase()));
 const checked=rows.filter(r=>selected.includes(r.i));
 const totals=(items:typeof rows)=>{
   const gross=items.reduce((n,r)=>n+r.gross,0),deductions=items.reduce((n,r)=>n+r.deduction,0);
   return [gross,deductions,gross-deductions];
 };
 const amounts=totals(rows);
 const current=rows.find(r=>r.i===detail);
 const ready=run?.stage===1;
 async function decide(decision:string,indices=selected){
   if(busy)return;
   setBusy(true);setError("");
   try{
     await submit({action:"reviewPayroll",period,decision,indices});
     setSelected([]);
     if(decision!=="review")router.push(path+(decision==="return"?"run":"details")+"?period="+period);
   }catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 function exportCsv(){
   const csv=[["Employee","Employee ID","Department","Salary Structure","Gross Pay","Deductions","Net Pay","Review Status"],...visible.map(r=>[r.name,r.member?.employeeId,r.member?.department,r.structure,r.gross,r.deduction,r.gross-r.deduction,r.status])].map(row=>row.map(v=>'"'+String(v??"").replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=period+"-review.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 const cards=[[Calendar,"Payroll Period",label,label.split(" ")[0]+" 1 – "+last+", "+period.slice(0,4),"bg-green-950 text-green-300"],[Users,"Employees in Payroll",rows.length,rows.filter(r=>r.member?.joined?.startsWith(period)).length+" New Joiners","bg-cyan-950 text-cyan-300"],[CurrencyInr,"Total Gross Pay",money(amounts[0]),"","bg-yellow-950 text-yellow-300"],[Minus,"Total Deductions",money(amounts[1]),"","bg-red-950 text-red-300"],[Wallet,"Net Payable",money(amounts[2]),"","bg-cyan-950 text-cyan-300"]] as const;
 return <div className="space-y-4 text-sm text-white [color-scheme:dark]">
 <header className="flex items-center gap-5"><Calendar size={54} className="rounded-xl bg-green-950 p-3 text-green-300"/><div className="mr-auto"><h1 className="text-3xl font-bold">Payroll Review</h1>Review employee payroll details, verify calculations and approve for payout.</div>
 <select className={control} aria-label="Payroll period" value={period} onChange={e=>{setSelected([]);setDetail(undefined);router.replace(path+"review?period="+e.target.value)}}>{[...new Set([period,...runs.map(r=>r.period)])].map(p=><option key={p} value={p}>{p}</option>)}</select></header>
 {!run||!run.stage?<section className={panel+" p-5"}><Link className="text-green-300" href={path+"run?period="+period}>Prepare payroll for {label} to begin review.</Link></section>:<>
 <section className="flex flex-wrap items-center gap-5 rounded-xl border border-green-600 bg-green-950/60 px-5 py-3"><Check size={34} className="rounded-full bg-green-500 p-2 text-black"/><div className="mr-auto"><b className="text-base">{ready?"Payroll is ready for review":"Payroll approved"}</b><p className="text-xs">{ready?"All calculations are completed for "+label+". Review the summary, check exceptions and approve to release payroll.":"Review completed for "+label+"."}</p></div><span className={badge+"border border-green-400"}>Review Due: {label.split(" ")[0]} {last-1}, {period.slice(0,4)}</span></section>
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([Icon,title,value,hint,color])=><div key={title} className={panel+" flex items-center gap-4 p-4"}><Icon size={50} className={"rounded-xl p-3 "+color}/><div>{title}<p className="text-2xl font-bold">{value}</p><small>{hint}</small></div></div>)}</div>
 <section className={panel+" flex flex-wrap items-center justify-between gap-4 p-4"}><b className="text-base">Approval Workflow</b>{["Payroll Calculation","Payroll Review","Approval","Payout & Payslips"].map((t,i)=><div key={t} className="flex items-center gap-3"><span className={"grid size-9 place-items-center rounded-full border "+(i<run.stage?"bg-green-700":i===run.stage?"border-green-400":"border-white/30")}>{i<run.stage?<Check/>:i+1}</span><div><b>{t}</b><p className="text-xs">{i<run.stage?"Completed":i===run.stage?"In Progress":"Pending"}</p></div></div>)}</section>
 <div className="grid gap-4 xl:grid-cols-[1fr_2.6fr]">
 <section className={panel+" p-4"}><h2 className="mb-2 text-base font-bold"><FileText className="mr-2 inline"/>Review Summary</h2>{[["Total Employees",rows.length],["Reviewed",reviewed],["With Exceptions",alerts.length],["Pending Review",rows.length-reviewed]].map(([t,n])=><div key={t} className="flex justify-between border-t border-white/10 py-1.5">{t}<b>{n}</b></div>)}</section>
 <section className={panel+" p-4"}><h2 className="mb-2 text-base font-bold"><Warning className="mr-2 inline text-red-400"/>Exceptions & Alerts ({alerts.length})</h2>
 {alerts.map(r=><button key={r.i} className="grid w-full grid-cols-[1fr_1.5fr_auto] gap-3 border-t border-white/10 py-2 text-left" onClick={()=>setDetail(r.i)}><span>{r.name} ({r.member?.employeeId})</span><span>{r.alert}</span><span className={badge+"bg-yellow-950 text-yellow-300"}>Verify</span></button>)}
 {!alerts.length&&<p className="text-white/60">{prior?"No pay increases or higher deductions found.":"No previous payroll available for comparison."}</p>}</section></div>
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 {current&&<section className={panel+" space-y-2 p-4"}><button className="float-right" onClick={()=>setDetail(undefined)}>Close</button><b>{current.name} · {current.structure}</b><p>{current.alert}</p><p>Gross {money(current.gross)} − Deductions {money(current.deduction)} = {money(current.gross-current.deduction)}</p>{ready&&<button className={primary} disabled={busy} onClick={()=>decide("review",[current.i])}>Mark Reviewed</button>}</section>}
 <section className={panel+" overflow-hidden"}>
 <header className="flex flex-wrap items-center gap-3 p-3"><h2 className="mr-auto text-lg font-bold">Employee Payroll ({rows.length})</h2><label className={control+" flex min-w-60 flex-1 gap-2"}><MagnifyingGlass size={18}/><input className="w-full bg-transparent" placeholder="Search by name, employee ID or department..." value={search} onChange={e=>setSearch(e.target.value)}/></label>
 <select className={control} aria-label="Department" value={department} onChange={e=>setDepartment(e.target.value)}><option value="">Department: All</option>{[...new Set(rows.map(r=>r.member?.department).filter(Boolean))].map(d=><option key={d}>{d}</option>)}</select>
 <select className={control} aria-label="Review status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Review Status: All</option><option>Reviewed</option><option>Exception</option><option>Pending Review</option></select>
 <button className={control+" flex gap-2"} onClick={exportCsv}><DownloadSimple size={18}/>Export</button></header>
 <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left [&_td]:p-2 [&_th]:p-3"><thead className="bg-white/5"><tr><th><input type="checkbox" aria-label="Select all" checked={!!visible.length&&visible.every(r=>selected.includes(r.i))} onChange={e=>setSelected(e.target.checked?visible.map(r=>r.i):[])}/></th>{["Employee","Employee ID","Department","Salary Structure","Gross Pay","Deductions","Net Pay","Review Status","Actions"].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{visible.map(r=><tr key={r.i} className="border-t border-white/10"><td><input type="checkbox" aria-label={r.name} checked={selected.includes(r.i)} onChange={e=>setSelected(e.target.checked?[...selected,r.i]:selected.filter(i=>i!==r.i))}/></td><td><div className="flex items-center gap-3"><Avatar size={30} src={r.member?.avatar} className="bg-blue-700">{r.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar>{r.name}</div></td><td>{r.member?.employeeId}</td><td>{r.member?.department}</td><td>{r.structure}</td><td>{money(r.gross)}</td><td>{money(r.deduction)}</td><td>{money(r.gross-r.deduction)}</td><td><span className={badge+(r.reviewed?"bg-green-950 text-green-300":r.alert?"bg-red-950 text-red-300":"bg-yellow-950 text-yellow-300")}>{r.status}</span></td>
 <td><div className="flex gap-4"><button aria-label="View details" onClick={()=>setDetail(r.i)}><Eye size={19}/></button><Link aria-label="Edit salary assignment" href={path+"assign?employee="+encodeURIComponent(r.employee||"")}><Pencil size={18}/></Link><button aria-label="Review details" onClick={()=>setDetail(r.i)}><DotsThreeVertical size={19}/></button></div></td></tr>)}</tbody></table></div>
 <footer className="flex flex-wrap items-center gap-5 border-t border-white/10 p-4"><span className="mr-auto">Selected: {checked.length} employees</span>{totals(checked).map((n,i)=><div key={i} className="border-r border-white/10 pr-5 text-xs">{["Gross Pay","Deductions","Net Pay"][i]} (Selected)<p className="text-lg font-bold">{money(n)}</p></div>)}
 {ready&&<><button disabled={busy||!checked.length} className={control} onClick={()=>decide("review")}>Mark Reviewed</button><button disabled={busy} className={control+" flex gap-2"} onClick={()=>decide("return")}><ArrowBendUpLeft size={20}/>Send Back</button><button disabled={busy||reviewed!==rows.length} className={primary} onClick={()=>decide("approve",[])}><Check size={20}/>Approve Payroll</button></>}</footer></section>
 </>}
 </div>
}
