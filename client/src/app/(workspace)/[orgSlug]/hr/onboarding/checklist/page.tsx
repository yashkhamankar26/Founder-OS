"use client";
import {useState} from "react";
import Link from "next/link";
import {useRouter,useSearchParams} from "next/navigation";
import {ArrowLeft,CheckCircle,Check,Calendar,User,Clock,FileText,Chats,DotsThree,Briefcase} from "@phosphor-icons/react";
import {Avatar} from "@/components/ui/avatar";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

const sample=[
 ["Knowledge Transfer","Hand over ongoing work, code access, and key project documents.","Amit Khare","Team Lead",27],
 ["Asset Return","Return company laptop, charger, ID card and other assigned assets.","IT Support","IT",28],
 ["Access Revocation","Revoke access from email, tools (GitHub, Slack, Jira), and internal systems.","IT Support","IT",30],
 ["Payroll Settlement","Process final salary, leave encashment and reimbursements.","Meera Shah","Payroll",31],
 ["Exit Interview","Conduct an exit interview and record feedback.","Priya Deshmukh","HR",31],
 ["Final Documentation","Collect signed exit formalities (relieving letter, NDA acknowledgment, etc.).","Priya Deshmukh","HR",31]
] as const;
const date=(d:string)=>new Date(d).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"Asia/Kolkata"});
const stamp=(d:string)=>date(d)+", "+new Date(d).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"});
const initials=(name:string)=>name.split(" ").slice(0,2).map(n=>n[0]).join("");
type Row=ReturnType<typeof useHr>["data"]["records"][number];
export default function Checklist(){
 const {base,data}=useHr();
 const router=useRouter();
 const path=base+"onboarding";
 const id=useSearchParams().get("id");
 const exits=data.records.filter(r=>r.kind==="onboarding"&&r.exit&&r.status!=="Rejected"&&(!r.exitType||r.status!=="Pending"));
 const row=id?exits.find(r=>r.id===id):exits.at(-1);
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-3"><div className="mr-auto"><h1 className="text-3xl font-bold">Offboarding Checklist</h1><p className="mt-1 text-base">Track and manage all exit tasks for a departing employee.</p></div>
 <select className={control} aria-label="Exit request" value={id||row?.id||""} onChange={e=>router.replace(path+"/checklist?id="+e.target.value)}>
 <option value="">Select employee</option><option value="preview">Reference preview</option>{exits.map(r=><option key={r.id} value={r.id}>{data.members.find(m=>m.id===r.employee)?.name} · {date(r.day)}</option>)}</select>
 <Link href={path+"/exits"} className={control+" flex gap-2"}><ArrowLeft size={18}/>Back</Link>
 </header>
 {!id&&!row?<Link href={path+"/exits"}>No approved exits yet. View exit requests</Link>:id&&id!=="preview"&&!row?<p>Choose an approved exit request.</p>:<Details key={row?.id||"preview"} row={row}/>}
 </div>
}
function Details({row}:{row?:Row}){
 const {data,submit,base}=useHr();
 const [tab,setTab]=useState(0);
 const [editing,setEditing]=useState<number>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const m=data.members.find(m=>m.id===row?.employee);
 const name=row?m?.name||"Employee":"Rohit Bodalkar";
 const last=row?.day||"2027-01-31";
 const closed=row?.status==="Closed";
 const tasks=(row?row.tasks??[]:sample.map(([name,,owner,,day],i)=>({name,owner,due:"2027-01-"+day,done:i<3,completedAt:i===0?"2027-01-27T17:20:00+05:30":i===1?"2027-01-28T11:15:00+05:30":undefined}))).map((t,i)=>({...t,i,description:sample.find(s=>s[0]===t.name)?.[1],role:row?"":sample[i][3]}));
 const done=tasks.filter(t=>t.done).length;
 const percent=tasks.length?Math.round(done*100/tasks.length):0;
 const ready=!!tasks.length&&done===tasks.length;
 const info=[["Last Working Day",date(last)],["Exit Type",row?row.exitType||"Other":"Resignation"],["Notice Period",row?row.requested?(Date.parse(last)-Date.parse(row.requested))/86400000+" Days":"—":"30 Days"],["Offboarding Owner",row?data.members.find(m=>m.id===row.actor)?.name||"Unassigned":"Priya Deshmukh (HR)"]];
 async function save(change:object){
   if(!row||busy)return;
   setBusy(true);setError("");
   try{await submit({...change,id:row.id});setEditing(undefined)}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 const timeline=[["Offboarding Initiated",row?.startedAt?stamp(row.startedAt):row?"—":"24 Jan 2027, 10:30 AM"],...tasks.filter(t=>row||t.i!==2).map(t=>[t.done?t.name+" Completed":t.name,t.completedAt?stamp(t.completedAt):t.done?"Completed":"Due: "+date(t.due||last)])];
 return <>
 <div className="flex justify-end"><button className={primary} disabled={!row||busy||closed||!ready} onClick={()=>save({action:"finishExit"})}><CheckCircle size={20}/>{closed?"Completed":"Mark as Completed"}</button></div>
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <section className={panel+" flex flex-wrap items-center gap-6 p-5"}>
 <Avatar size={84} src={m?.avatar} className="bg-green-950 text-2xl">{initials(name)}</Avatar>
 <div className="mr-auto"><h2 className="text-xl font-bold">{name}</h2><p className="my-1">{row?m?.title:"Senior Frontend Developer"}</p><p><Briefcase className="mr-2 inline"/>{row?m?.department:"Engineering"}　 {row?m?.employeeId:"EMP0127"}</p></div>
 {info.map(([label,value],i)=><div key={label} className="min-w-40 flex-1 border-l border-white/10 px-5 py-2"><p className="text-white/75">{label}</p><b className="mt-2 flex items-center gap-2">{i===3?<User size={18}/>:<Calendar size={18}/>}{value}</b></div>)}
 </section>
 <div className="grid gap-4 lg:grid-cols-[1.75fr_1fr]">
 <section className={panel+" p-5"}><h2 className="text-lg font-bold">Offboarding Progress</h2><div className="flex items-center gap-1"><b className="text-2xl">{done}</b> of {tasks.length} tasks completed<b className="ml-auto text-green-300">{percent}%</b></div><progress className="mt-2 h-4 w-full accent-green-500" max={100} value={percent}/></section>
 <section className={panel+" p-4"}><div className="flex h-full items-center gap-4 rounded-xl bg-green-950/60 p-4"><CheckCircle size={30} className="shrink-0 text-green-300"/><div><b className="text-base">{closed?"Completed":ready?"Ready to complete":"In Progress"}</b><p>{closed?"All exit tasks are complete.":ready?"Mark the checklist as completed.":"Offboarding is underway. Complete the remaining tasks before the final exit."}</p></div></div></section>
 </div>
 <div className="grid items-start gap-4 xl:grid-cols-[2.1fr_1fr]">
 <section className={panel+" min-w-0 p-4"}>
 <nav className="mb-4 flex flex-wrap gap-3 border-b border-white/10">{["Checklist ("+tasks.length+")","Activity","Documents","Notes"].map((label,i)=>{const Icon=[CheckCircle,Clock,FileText,Chats][i];return <button key={label} className={"flex items-center gap-2 border-b-2 px-3 py-3 "+(tab===i?"border-green-400 bg-green-950 text-green-300":"border-transparent")} onClick={()=>setTab(i)}><Icon size={18}/>{label}</button>})}</nav>
 {tab===0&&<div className="overflow-x-auto"><table className="w-full min-w-[740px] text-left text-xs [&_td]:p-2 [&_th]:p-2">
 <thead className="bg-white/5"><tr>{["","#","Task","Task Owner","Due Date","Status",""].map((t,i)=><th key={i}>{t}</th>)}</tr></thead>
 <tbody>{tasks.map(t=><tr key={t.i} className="border-b border-white/10">
 <td><input type="checkbox" aria-label={t.name} className="size-4 accent-green-600" checked={t.done} disabled={!row||closed||busy} onChange={e=>save({action:"task",index:t.i,done:e.target.checked})}/></td>
 <td>{t.i+1}</td><td className="max-w-64"><b className="text-sm">{t.name}</b><p className="text-white/75">{t.description}</p></td>
 <td><div className="flex items-center gap-2">{t.owner&&<span className="grid size-8 place-items-center rounded-full bg-purple-950">{initials(t.owner)}</span>}<div>{t.owner||"Unassigned"}{t.role&&<p>({t.role})</p>}</div></div></td>
 <td className="whitespace-nowrap"><Calendar className="mr-1 inline" size={16}/>{date(t.due||last)}</td>
 <td><span className={"whitespace-nowrap rounded-full px-2 py-1 "+(t.done?"bg-green-950 text-green-300":t.i===done?"bg-yellow-950 text-yellow-300":"bg-white/10")}>{t.done?"✓ Completed":t.i===done?"In Progress":"Pending"}</span></td>
 <td><button aria-label={"Edit "+t.name} disabled={!row||closed} onClick={()=>setEditing(t.i)}><DotsThree size={20}/></button></td>
 </tr>)}</tbody></table>
 {tasks.filter(t=>t.i===editing).map(t=><form className="mt-4 flex gap-3" key={t.i} action={f=>save({action:"exitTask",index:t.i,...Object.fromEntries(f)})}>
 <input name="owner" className={control} placeholder="Task owner" defaultValue={t.owner}/><input name="due" type="date" required aria-label="Due date" className={control} defaultValue={t.due||last}/><button className={primary} disabled={busy}>Save</button><button type="button" onClick={()=>setEditing(undefined)}>Cancel</button></form>)}</div>}
 {tab===1&&timeline.map(([label,when],i)=><p key={i} className="border-b border-white/10 py-3">{label} · {when}</p>)}
 {tab===2&&<div>{m?.documents?.length?m.documents.map((d,i)=><p key={i}>{d.name} · {d.verified?"Verified":"Pending"}</p>):"No documents available."}{m&&<Link className="block text-green-300" href={base+"employees/"+m.id+"?documents=1"}>Employee Documents</Link>}</div>}
 {tab===3&&<div className="space-y-3">{row?.notes?.map((n,i)=><p key={i}>{n.actor} · {stamp(n.at)} · {n.text}</p>)}{row?<form className="flex gap-3" action={f=>save({action:"exitNote",text:f.get("text")})}><input name="text" required maxLength={200} className={control+" flex-1"} placeholder="Add note"/><button className={primary} disabled={busy}>Save Note</button></form>:"No notes."}</div>}
 </section>
 <aside className="space-y-4"><section className={panel+" p-5"}><h2 className="mb-4 text-lg font-bold">Offboarding Timeline</h2>
 {timeline.map(([label,when],i)=><div key={i} className="flex gap-4 pb-3"><span className={"grid size-6 place-items-center rounded-full border "+(i===0||label.endsWith("Completed")?"bg-green-700 border-green-400":"border-white/25")}>{(i===0||label.endsWith("Completed"))&&<Check/>}</span><div><b>{label}</b><p className="text-xs text-white/70">{when}</p></div></div>)}</section>
 <section className={panel+" p-5"}><h2 className="mb-2 text-lg font-bold">Related Information</h2>
 {[["Reason for Leaving",row?row.detail:"Better Opportunity"],["Last Working Day",date(last)],["Reporting Manager",row?m?.manager||"—":"Amit Khare"],["Rehire Eligibility",row?"Not recorded":"Eligible"]].map(([label,value])=><div className="flex justify-between gap-4 border-b border-white/10 py-3" key={label}><span>{label}</span><b className="text-right">{value}</b></div>)}</section></aside>
 </div></>
}
