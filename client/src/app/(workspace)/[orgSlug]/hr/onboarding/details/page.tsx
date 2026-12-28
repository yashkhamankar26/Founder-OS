"use client";
import {useState} from "react";
import Link from "next/link";
import {useSearchParams,useRouter} from "next/navigation";
import {ArrowLeft,Pencil,Check,DotsThree,ClipboardText,Clock,Calendar,Flag,User,FileText,Chats,Envelope,Phone,Stack} from "@phosphor-icons/react";
import {useHr,control,panel} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {Avatar} from "@/components/ui/avatar";
import {errorMessage} from "@/lib/api";

const owners=["HR – Priya Kulkarni","IT – Rohit Patil","Me – Kunal Deshmukh","Manager – Neha Agrawal"];
const sample=[
 ["Send offer acceptance & joining confirmation",0,5],["Collect required documents (ID, address, PAN, etc.)",0,6],
 ["Create employee account (email, HRMS, tools)",1,8],["Arrange laptop and accessories",1,10],["Share Day 1 plan and office joining details",0,12],
 ["Office orientation (team, workspace, policies)",0,15],["Complete mandatory trainings (security, compliance)",0,17],
 ["Meet the team (Engineering & Product)",2,17],["Set up development environment",1,18],["Assign first small task / onboarding project",2,19],["1:1 check-in – week 1",3,20],
 ["Review onboarding goals",3,22],["Complete product training",2,25],["Review first project",3,27],["Confirm system access",1,29],
 ["Complete team feedback",2,32],["Monthly manager check-in",3,39],["Onboarding sign-off",0,46]
] as const;
const add=(d:string,n:number)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
const date=(d:string)=>new Date(d).toLocaleDateString("en-US",{month:"short",day:"2-digit",year:"numeric",timeZone:"UTC"});
const tabs=["Onboarding Checklist","Employee Details","Documents","Activity & Notes"];
const groups=["Before First Day","First Week","First Month"];
export default function Details(){
 const {data,base}=useHr();
 const router=useRouter();
 const path=base+"onboarding";
 const id=useSearchParams().get("id");
 const records=data.records.filter(r=>r.kind==="onboarding"&&!r.exit);
 const row=id?records.find(r=>r.id===id):records.at(-1);
 return <div className="space-y-4 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-4"><Link href={path} className={control} aria-label="Back"><ArrowLeft size={20}/></Link>
 <div className="mr-auto"><h1 className="text-2xl font-bold">Employee Onboarding Details</h1>Track onboarding progress, tasks and key information for the new employee.</div>
 <select aria-label="Employee onboarding" className={control} value={id??row?.id??""} onChange={e=>router.replace(path+"/details?id="+e.target.value)}>
 <option value="">Select employee</option><option value="sample">Reference preview</option>{records.map(r=><option key={r.id} value={r.id}>{data.members.find(m=>m.id===r.employee)?.name} · {r.day}</option>)}</select>
 <Link className={control} href={path+"/start"}>Start Onboarding</Link></header>
 {!id&&!row?<p>No onboarding records yet. Start onboarding or select the reference preview.</p>:id&&id!=="sample"&&!row?<p>Onboarding record unavailable.</p>:<Profile key={row?.id||"sample"} row={row}/>}
 </div>
}
type RecordRow=ReturnType<typeof useHr>["data"]["records"][number];
function Profile({row}:{row?:RecordRow}){
 const {data,base,submit}=useHr();
 const [tab,setTab]=useState(0);
 const [editing,setEditing]=useState(false);
 const [task,setTask]=useState<number>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [menu,setMenu]=useState(false);
 const m=data.members.find(m=>m.id===row?.employee);
 const name=row?m?.name||"Employee":"Aditi Sharma";
 const role=row?m?.title:"Frontend Developer";
 const start=row?.day||"2027-01-15";
 const target=row?.target||add(start,31);
 const buddy=row?row.buddy||"Unassigned":"Kunal Deshmukh";
 const email=row?m?.email:"aditi.sharma@acme.in";
 const phone=row?m?.phone:"+91 98765 43210";
 const department=row?m?.department:"Engineering";
 const tasks=(row?row.tasks??[]:sample.map(([name,owner,day],i)=>({name,owner:owners[owner],due:add("2027-01-01",day-1),done:i<9||i>=11&&i<15}))).map((t,i)=>({...t,i,group:t.due?t.due<start?0:t.due<add(start,7)?1:2:1}));
 const done=tasks.filter(t=>t.done).length;
 const progress=tasks.length?Math.round(done*100/tasks.length):0;
 const week=add(data.today,-(new Date(data.today).getUTCDay()+6)%7);
 const due=row?tasks.filter(t=>!t.done&&t.due&&t.due>=week&&t.due<add(week,7)).length:2;
 const cards=[[ClipboardText,"Total Tasks",tasks.length],[Check,"Completed",done],[Clock,"Pending",tasks.length-done],[Calendar,"Due This Week",due],[Flag,"Target Completion",date(target)]] as const;
 async function save(change:object){
   if(!row||busy)return;
   setBusy(true);setError("");
   try{await submit({...change,id:row.id});setEditing(false);setTask(undefined)}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 const line="flex items-center gap-3";
 return <>
 <div className="flex flex-wrap justify-end gap-3">
 <button className={control+" flex gap-2"} disabled={!row} onClick={()=>setEditing(!editing)}><Pencil size={18}/>Edit Details</button>
 <button className={primary} disabled={!row||busy||row.status==="Closed"||!tasks.length||done!==tasks.length} onClick={()=>save({action:"onboard"})}><Check size={20}/>Mark as Onboarded</button>
 <button aria-label="More actions" className={control} onClick={()=>setMenu(!menu)}><DotsThree size={20}/></button>
 {menu&&<button className={control} onClick={()=>window.print()}>Print checklist</button>}
 </div>
 {editing&&<form className={panel+" flex flex-wrap gap-3 p-4"} action={f=>save({action:"onboardingDetails",...Object.fromEntries(f)})}>
 <label>Start Date<input required className={control+" block"} type="date" name="day" defaultValue={start}/></label><label>Target Completion<input required className={control+" block"} type="date" name="target" defaultValue={target}/></label>
 <label>Assigned Buddy<input className={control+" block"} name="buddy" defaultValue={row?.buddy}/></label><label>Details<input required className={control+" block"} name="detail" defaultValue={row?.detail}/></label>
 <button className={primary} disabled={busy}>Save Changes</button></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <section className={panel+" flex flex-wrap items-center gap-5 p-4"}>
 <Avatar size={110} src={m?.avatar} className="rounded-2xl bg-green-950 text-3xl">{name.split(" ").map(n=>n[0]).join("")}</Avatar>
 <div className="flex-1"><h2 className="text-2xl font-bold">{name} <span className="rounded-full bg-green-950 px-3 py-1 text-xs text-green-300">{row?.status==="Closed"?"Onboarded":"Onboarding"}</span></h2><p className="text-base">{role}</p>
 <div className="mt-4 flex flex-wrap gap-6 text-xs">{([[Stack,"",department],[Calendar,"Start Date",date(start)],[User,"Assigned Buddy",buddy],[Envelope,"Email",email],[Phone,"Phone",phone]] as const).map(([Icon,label,v])=><div className={line} key={label}><Icon size={18}/><div>{label}<p className="font-semibold">{v||"—"}</p></div></div>)}</div></div>
 <div className={panel+" w-80 p-4"}><b>Onboarding Progress</b><b className="float-right text-green-300">{progress}%</b><progress className="my-3 h-3 w-full accent-green-500" value={progress} max={100}/><p>{done} of {tasks.length} tasks completed</p></div>
 </section>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([Icon,label,n],i)=><section key={label} className={panel+" flex items-center gap-4 p-3"}><Icon size={40} className={"rounded-xl bg-white/5 p-2 "+["text-green-300","text-green-300","text-yellow-300","text-purple-300","text-red-300"][i]}/><div>{label}<p className="text-xl font-bold">{n}</p></div></section>)}</div>
 <nav className="flex flex-wrap gap-4 border-b border-white/10">{tabs.map((label,i)=>{const Icon=[ClipboardText,User,FileText,Chats][i];return <button key={label} className={line+" border-b-2 px-4 py-3 "+(tab===i?"border-green-400 text-green-300":"border-transparent")} onClick={()=>setTab(i)}><Icon size={18}/>{label}</button>})}</nav>
 {tab===0&&groups.map((label,i)=>{
 const list=tasks.filter(t=>t.group===i);
 const count=list.filter(t=>t.done).length;
 return <details key={label} open={i!==2} className={panel+" overflow-hidden"}>
 <summary className="cursor-pointer bg-white/5 px-5 py-3"><span className="float-right text-xs">{count} / {list.length} completed <progress className="ml-3 accent-green-500" value={count} max={list.length||1}/></span><b className="ml-3 text-lg">{label}</b><span className="ml-3 rounded-full bg-green-950 px-3 py-1 text-xs">{list.length} tasks</span></summary>
 <div className="overflow-x-auto"><table className="w-full min-w-[840px] text-left [&_td]:px-3 [&_td]:py-2 [&_th]:p-2"><thead><tr>{["","Task","Task Owner","Due Date","Status",""].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{list.map(t=><tr key={t.i} className="border-t border-white/10"><td><input type="checkbox" aria-label={t.name} className="size-4 accent-green-600" checked={t.done} disabled={!row||busy||row.status==="Closed"} onChange={e=>save({action:"task",index:t.i,done:e.target.checked})}/></td>
 <td>{t.name}</td><td>{t.owner||"Unassigned"}</td><td>{t.due?date(t.due):"—"}</td><td><span className={"rounded-full px-3 py-1 text-xs "+(t.done?"bg-green-950 text-green-300":"bg-yellow-950 text-yellow-300")}>{t.done?"✓ Completed":"Pending"}</span></td>
 <td><button disabled={!row} aria-label={"Edit "+t.name} onClick={()=>setTask(t.i)}><DotsThree size={20}/></button></td></tr>)}</tbody></table></div>
 {list.filter(t=>t.i===task).map(t=><form key={t.i} className="flex flex-wrap gap-3 p-4" action={f=>save({action:"onboardingTask",index:t.i,...Object.fromEntries(f)})}><input name="owner" placeholder="Task owner" className={control} defaultValue={t.owner}/><input required name="due" aria-label="Due date" type="date" className={control} defaultValue={t.due||start}/><button className={primary} disabled={busy}>Save Task</button><button type="button" onClick={()=>setTask(undefined)}>Cancel</button></form>)}
 </details>
 })}
 {tab===1&&<section className={panel+" space-y-3 p-5"}><b>{name} · {role}</b><p>{department} · {m?.location}</p><p>{email} · {phone}</p><p>{row?.detail}</p>{m&&<Link className="text-green-300" href={base+"employees/"+m.id}>View Employee Profile</Link>}</section>}
 {tab===2&&<section className={panel+" p-5"}>{m?.documents?.length?m.documents.map((d,i)=><p key={i} className="py-2">{d.name} · {d.verified?"Verified":"Pending"}</p>):"No documents available."}{m&&<Link className="block text-green-300" href={base+"employees/"+m.id+"?documents=1"}>Employee Documents</Link>}</section>}
 {tab===3&&<section className={panel+" space-y-3 p-5"}><p>{row?.detail||"Onboarding checklist assigned"}</p>{row?.notes?.map((n,i)=><p key={i}>{n.actor} · {date(n.at)} · {n.text}</p>)}{row&&<form className="flex gap-3" action={f=>save({action:"onboardingNote",text:f.get("text")})}><input required name="text" maxLength={200} className={control+" flex-1"} placeholder="Add note"/><button disabled={busy} className={primary}>Save Note</button></form>}</section>}
 </>
}
