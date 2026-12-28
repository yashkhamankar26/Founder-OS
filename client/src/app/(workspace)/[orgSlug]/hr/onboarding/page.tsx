"use client";
import {useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Users,UserPlus,SignOut,Calendar,CheckCircle,Funnel,DotsThree,Plus} from "@phosphor-icons/react";
import {useHr,panel,control} from "../hr-shell";
import {primary} from "../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";
import {Avatar} from "@/components/ui/avatar";

const tabs=[["","Employee Lifecycle"],["details","Onboarding"],["exits","Offboarding"],["templates","Task Templates"],["checklist","Checklists"],["settings","Settings"]];
const tasks=[["Verify documents","Collect signed contract","Set up payroll","Create work email","Issue equipment","Arrange orientation","Introduce team","Confirm access"],["Knowledge Transfer","Asset Return","Access Revocation","Payroll Settlement","Exit Interview","Final Documentation"]];
const examples=[
 ["Aman Patil","Software Engineer","Onboarding Started","Onboarding checklist assigned (8 tasks)","Dec 28, 2026, 10:24 AM","In Progress"],
 ["Sneha Kulkarni","Product Designer","Start Date Confirmed","Joining on Jan 5, 2027","Dec 27, 2026, 4:12 PM","Upcoming"],
 ["Rohit Sharma","Tech Lead","Exit Request","Resignation submitted, notice till Jan 31, 2027","Dec 27, 2026, 1:30 PM","Notice Period"],
 ["Priya Gawande","HR Executive","Onboarding Completed","All tasks completed, employee activated","Dec 26, 2026, 5:48 PM","Completed"],
 ["Nikhil Thakre","QA Engineer","Offboarding Completed","Knowledge transfer and asset return completed","Dec 25, 2026, 3:20 PM","Completed"]
];
const colors=["bg-green-950 text-green-300","bg-orange-950 text-orange-300","bg-blue-950 text-blue-300","bg-purple-950 text-purple-300"];
export default function Lifecycle(){
 const {data,base,submit}=useHr();
 const path=base+"onboarding";
 const route=usePathname().split("/").pop()||"onboarding";
 const overview=route==="onboarding";
 const exit=route==="exits"||route==="checklist";
 const records=data.records.filter(r=>r.kind==="onboarding");
 const [preview,setPreview]=useState(false);
 const [month,setMonth]=useState(preview?"2026-12":data.today.slice(0,7));
 const [filter,setFilter]=useState("");
 const [creating,setCreating]=useState(route==="start");
 const [busy,setBusy]=useState(false);
 const [saved,setSaved]=useState(false);
 const [error,setError]=useState("");
 const [detail,setDetail]=useState("");
 const template=data.lifecycleSettings??tasks;
 const [templateId,setTemplateId]=useState("");
 const chosen=data.templates?.find(t=>t.id===templateId);
 const sample=preview&&month==="2026-12";
 const activities=records.filter(r=>(r.startedAt||r.at||r.day).startsWith(month));
 const pending=activities.filter(r=>r.status==="Pending"||r.exit&&r.status==="Approved");
 const checks=activities.filter(r=>!r.exit).flatMap(r=>r.tasks??[]);
 const upcoming=data.members.filter(m=>m.joined&&m.joined>data.today&&m.joined<=new Date(Date.parse(data.today)+14*86400000).toISOString().slice(0,10));
 const cards=[
 [UserPlus,"Active Onboardings",sample?5:pending.filter(r=>!r.exit).length,"↑ +25%","Employees in onboarding workflow"],
 [SignOut,"Pending Exit Requests",sample?3:pending.filter(r=>r.exit&&r.status==="Pending").length,"↑ +50%","Employees in offboarding / notice"],
 [Calendar,"Upcoming Start Dates",sample?4:upcoming.length,"Next 14 days","Confirmed joiners"],
 [CheckCircle,"Completion Rate",sample?"92%":(checks.length?Math.round(checks.filter(t=>t.done).length*100/checks.length):0)+"%","↑ +4 pp","Onboarding tasks completed"]
 ] as const;
 const rows=preview?(sample?examples:[]).map(([name,title,activity,detail,date,status],i)=>({name,title,activity,detail,date,status,id:String(i),avatar:undefined as string|undefined})):activities.map(r=>{
   const m=data.members.find(m=>m.id===r.employee);
   return {name:m?.name||"Employee",title:m?.title,avatar:m?.avatar,activity:r.status==="Closed"?(r.exit?"Offboarding Completed":"Onboarding Completed"):r.exit?"Exit Request":"Onboarding Started",detail:r.detail,date:new Date(r.at||r.day).toLocaleString("en-US",{timeZone:"Asia/Kolkata"}),status:r.status==="Closed"?"Completed":r.exit?r.status==="Rejected"?"Rejected":"Notice Period":"In Progress",id:r.id};
 }).reverse();
 async function save(change:object){
   setBusy(true);setError("");
   try{await submit(change);setSaved(true);setCreating(false);setPreview(false);setMonth(data.today.slice(0,7))}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex items-center gap-5"><Users size={60} className="rounded-2xl bg-green-950 p-3 text-green-300"/><div><h1 className="text-3xl font-bold">Onboarding & Offboarding</h1><p className="text-base">Manage the complete employee lifecycle from joining to exit.</p></div></header>
 <nav className="flex flex-wrap gap-4 border-b border-white/10 pb-3">{tabs.map(([key,label])=><Link key={key} href={path+(key?"/"+key:"")} className={"rounded-xl px-6 py-3 text-base "+((key||"onboarding")===route?"bg-green-950 font-bold text-green-300":"hover:bg-white/5")}>{label}</Link>)}</nav>
 {overview?<><div className="flex flex-wrap items-center gap-4"><div className="mr-auto"><h2 className="text-2xl font-bold">Employee Lifecycle Overview</h2><p>A real-time view of onboarding, exits, and upcoming employee movements.</p></div>
 <button className={control} onClick={()=>{setPreview(!preview);setMonth(preview?data.today.slice(0,7):"2026-12");setFilter("");setDetail("")}}>{preview?"Reference preview · View workspace":"View reference preview"}</button>
 <input type="month" aria-label="Reporting month" className={control} value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value)}}/></div>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,label,n,hint,description],i)=><section key={label} className={panel+" flex gap-5 border-b-2 p-5 "+["border-b-green-500","border-b-orange-500","border-b-blue-500","border-b-purple-500"][i]}>
 <Icon size={58} className={"shrink-0 rounded-2xl p-3 "+colors[i]}/><div><b className="text-base">{label}</b><p className="my-2 text-3xl font-bold">{n} {(sample||i===2)&&<span className={"rounded-full px-3 py-1 text-xs "+colors[i]}>{hint}</span>}</p><p className="text-xs">{description}</p></div></section>)}</div>
 <section className={panel+" p-4"}><header className="mb-4 flex flex-wrap items-center gap-3"><div className="mr-auto"><h2 className="text-xl font-bold">Recent Employee Lifecycle Activity</h2><p>Latest onboarding, offboarding and status updates.</p></div>
 <label className={control+" flex gap-3"}><Funnel size={20}/><select className="bg-transparent" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All Activity</option>{[...new Set(rows.map(r=>r.activity))].map(a=><option key={a}>{a}</option>)}</select></label></header>
 <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left [&_td]:p-3 [&_th]:p-3"><thead className="bg-white/5"><tr>{["Employee","Activity","Details","Date","Status",""].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{rows.filter(r=>!filter||r.activity===filter).map((r,i)=><tr key={r.id} className="border-b border-white/10"><td><div className="flex items-center gap-3"><Avatar size={40} src={r.avatar} className="bg-blue-950">{r.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</Avatar><div><b>{r.name}</b><p>{r.title}</p></div></div></td>
 <td><span className={"rounded-lg px-3 py-2 "+colors[[0,2,1,0,3][i%5]]}>{r.activity}</span></td><td>{r.detail}</td><td>{r.date}</td><td><span className={"rounded-full px-3 py-1 text-xs "+colors[r.status==="Completed"?0:r.status==="Notice Period"?1:r.status==="Upcoming"?3:2]}>{r.status}</span></td>
 <td><button aria-label="Activity details" onClick={()=>setDetail(r.id)}><DotsThree size={22}/></button></td></tr>)}</tbody></table></div>
 {!rows.length&&<p className="p-6 text-center">No activity for this period.</p>}
 {rows.filter(r=>r.id===detail).map(r=><div key={r.id} className="mt-3 rounded-xl bg-white/5 p-4"><button className="float-right" onClick={()=>setDetail("")}>Close</button><b>{r.name} · {r.activity}</b><p>{r.detail}</p>{!preview&&<Link href={path+(r.activity.startsWith("On")?"/details?id="+r.id:"/exits?id="+r.id)} className="text-green-300">View checklist</Link>}</div>)}</section></>:route==="templates"||route==="settings"?<section className={panel+" space-y-4 p-5"}>
 <h2 className="text-xl font-bold">{route==="templates"?"Onboarding Templates":"Settings"}</h2>
 <form className="space-y-4" action={f=>save({action:"lifecycleSettings",lists:["onboarding","offboarding"].map(key=>String(f.get(key)).split("\n").map(t=>t.trim()).filter(Boolean))})}>
 {template.map((list,i)=><label key={i} className="grid gap-2">{i?"Offboarding":"Onboarding"}<textarea className={control} name={i?"offboarding":"onboarding"} required rows={8} defaultValue={list.join("\n")}/></label>)}
 <button className={primary} disabled={busy}>Save Settings</button>{saved&&<p>Settings saved.</p>}{error&&<p role="alert">{error}</p>}</form>
 <p className="text-white/65">Customize the task list when starting each workflow.</p></section>:<>
 <div className="flex items-center justify-between"><h2 className="text-2xl font-bold">{route==="start"?"Start Onboarding":route==="exits"?"Exit Requests":"Offboarding Checklist"}</h2>
 <button className={primary} onClick={()=>setCreating(true)}><Plus/>{exit?"Exit Request":"Start Onboarding"}</button></div>
 {creating&&<form className={panel+" grid gap-4 p-5"} action={f=>save({action:"lifecycle",templateId:exit?undefined:templateId||undefined,employee:f.get("employee"),day:f.get("day"),detail:f.get("detail"),exit,tasks:String(f.get("tasks")).split("\n").map(s=>s.trim()).filter(Boolean)})}>
 <select required name="employee" className={control}><option value="">Select employee</option>{data.members.filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
 <label>{exit?"Last working day":"Start date"}<input className={control+" ml-3"} type="date" required defaultValue={data.today} name="day"/></label>
 {!exit&&<select className={control} value={templateId} onChange={e=>setTemplateId(e.target.value)}><option value="">Default checklist</option>{data.templates?.filter(t=>t.status==="Active").map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>}
 <input name="detail" required className={control} placeholder="Details"/><textarea className={control} name="tasks" required rows={8} key={templateId} defaultValue={(!exit&&chosen?chosen.tasks:template[exit?1:0]).join("\n")}/>
 <div className="flex gap-3"><button type="button" className={control} onClick={()=>setCreating(false)}>Cancel</button><button className={primary} disabled={busy}>Save</button></div></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 {records.filter(r=>!!r.exit===exit&&r.status!=="Rejected"&&(!r.exitType||r.status!=="Pending")).map(r=><section className={panel+" space-y-3 p-5"} key={r.id}><Link className="text-green-300" href={path+"/details?id="+r.id}>{data.members.find(m=>m.id===r.employee)?.name} · {r.day} · {r.status}</Link><p>{r.detail}</p>
 {r.tasks?.map((t,i)=><label key={i} className="block"><input type="checkbox" className="mr-3 accent-green-500" disabled={busy} checked={t.done} onChange={e=>save({action:"task",id:r.id,index:i,done:e.target.checked})}/>{t.name}</label>)}</section>)}
 </>}
 </div>
}
