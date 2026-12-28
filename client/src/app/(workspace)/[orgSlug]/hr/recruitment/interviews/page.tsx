"use client";
import {useState} from "react";
import Link from "next/link";
import {Calendar,Users,CheckCircle,Briefcase,Gear,Plus,CaretLeft,CaretRight,MagnifyingGlass,Funnel,DotsThreeVertical,FileText} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

const sample=[
 ["Rohit Sharma","rohit.sharma@gmail.com","Frontend Developer","FO-128","SB AP","18","11:00","45"],
 ["Priya Deshmukh","priya.d@email.com","Product Manager","FO-124","MK RS","18","14:00","60"],
 ["Aman Tiwari","aman.tiwari@gmail.com","UI/UX Designer","FO-130","AP","19","10:00","45"],
 ["Sneha Patil","sneha.patil@email.com","Backend Developer","FO-127","SB MK","19","15:00","60"],
 ["Karan Mehta","karan.mehta@email.com","QA Engineer","FO-129","RS","22","11:30","45"]
].map(([name,email,role,code,interviewer,day,time,duration],i)=>({name,email,role,code,interviewer,day:"2026-03-"+day,time,duration,mode:i===2?"In-person":"Virtual",status:i===3?"Feedback Pending":"Scheduled",id:"",index:i,feedback:"",feedbackAt:"",title:"Interview"}));
const add=(d:string,n:number)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
const date=(d:string)=>new Date(d).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const time=(t:string)=>new Date("2000-01-01T"+t).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"});
const tabs=["All","Today","This Week","Pending Feedback"];
const actions=["Schedule Interview","Manage Interview Templates","Manage Interviewers","Interview Settings"];
type Row=typeof sample[number];

export default function Interviews(){
 const {data,base,submit}=useHr();
 const saved=(data.candidates??[]).flatMap(c=>(c.events??[]).flatMap((e,index)=>{
   if(e.type!=="Interview")return [];
   const [title,when,length]=e.detail.split(" · ");
   const [day,clock]=when?.split("T")??[];
   return [{name:c.name,email:c.email,role:c.role,code:"",id:c.id,index,title,day:day||e.at.slice(0,10),time:clock?.slice(0,5)||"09:00",duration:length?.split(" ")[0]||"60",mode:e.mode||"Virtual",interviewer:e.interviewer||e.actor,feedback:e.feedback||"",feedbackAt:e.feedbackAt||"",status:e.feedback?"Completed":day<data.today?"Feedback Pending":"Scheduled"}];
 }));
 const [preview,setPreview]=useState(!saved.length);
 const today=preview?"2026-03-18":data.today;
 const [day,setDay]=useState(today);
 const [view,setView]=useState("Month");
 const [tab,setTab]=useState(0);
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState("");
 const [showFilter,setShowFilter]=useState(false);
 const [selected,setSelected]=useState<number[]>([]);
 const [editing,setEditing]=useState<Row>();
 const [form,setForm]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [allFeedback,setAllFeedback]=useState(false);
 const [duration,setDuration]=useState("60");
 const [mode,setMode]=useState("Virtual");
 const items=preview?sample:saved.sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time));
 const first=day.slice(0,7)+"-01";
 const week=add(day,-new Date(day).getUTCDay());
 const start=view==="Month"?add(first,-new Date(first).getUTCDay()):view==="Week"?week:day;
 const length=view==="Month"?Math.ceil((new Date(first).getUTCDay()+new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7),0)).getUTCDate())/7)*7:view==="Week"?7:1;
 const month=new Date(day).toLocaleDateString("en-US",{month:"short",year:"numeric",timeZone:"UTC"});
 const upcoming=items.filter(r=>r.status!=="Completed");
 const groups=[upcoming,upcoming.filter(r=>r.day===today),upcoming.filter(r=>r.day>=add(today,-new Date(today).getUTCDay())&&r.day<=add(today,6-new Date(today).getUTCDay())),upcoming.filter(r=>r.status==="Feedback Pending")];
 const rows=groups[tab].filter(r=>(!filter||r.mode===filter)&&[r.name,r.role,r.interviewer].join(" ").toLowerCase().includes(query.toLowerCase())&&(view==="Month"?r.day.startsWith(day.slice(0,7)):r.day>=start&&r.day<add(start,length)));
 const counts=preview?[12,3,7,5]:groups.map(g=>g.length);
 const feedback=preview?[["Sneha Patil","UI/UX Designer","Strong Fit","Mar 17, 2026"],["Devansh Borkar","Backend Developer","Consider","Mar 16, 2026"],["Neha Kulkarni","Product Manager","Not a Fit","Mar 15, 2026"]]:items.filter(r=>r.feedback&&(allFeedback||r.feedbackAt.slice(0,10)>=add(today,-6))).map(r=>[r.name,r.role,r.feedback,date(r.feedbackAt)]);
 const cards=[[Calendar,"Scheduled",preview?12:items.filter(r=>r.status==="Scheduled").length,"+20%"],[Users,"Completed",preview?28:items.filter(r=>r.feedback).length,"+12%"],[CheckCircle,"Feedback Pending",counts[3],"-17%"],[Briefcase,"Offers in Progress",preview?3:data.candidates.filter(c=>c.stage==="Offer Stage").length,"+50%"]] as const;
 function open(label:string,row?:Row){
   setForm(label);setEditing(row);setError("");
   if(label===actions[0]&&!row){setPreview(false);setDay(data.today)}
 }
 function move(n:number){
   setDay(view==="Month"?new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7)-1+n,1)).toISOString().slice(0,10):add(day,n*length));
 }
 async function save(f:FormData){
   const value=(key:string)=>String(f.get(key)||"");
   const detail=editing&&form==="Add Feedback"?editing.title:value("title")+" · "+value("time")+" IST · "+value("duration")+" min";
   setBusy(true);
   try{
     await submit({action:"interview",id:editing?.id||value("candidate"),index:editing?.index,detail,mode:value("mode")||editing?.mode,interviewer:value("interviewer")||editing?.interviewer,feedback:value("feedback")||undefined});
     setForm("");setTab(0);if(value("time"))setDay(value("time").slice(0,10));
   }catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 const heading="text-lg font-bold";
 const button=control+" flex items-center gap-2";
 return <div className="space-y-4 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-4"><Calendar size={60} className="rounded-2xl bg-green-950 p-3 text-green-300"/>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Interview Management</h1>Plan, track and manage candidate interviews in one place.</div>
 <button className={control} onClick={()=>{setPreview(!preview);setDay(preview?data.today:"2026-03-18");setForm("");setSelected([])}}>{preview?"Reference preview · View workspace":"View reference preview"}</button>
 <button className={button} onClick={()=>open(actions[3])}><Gear size={20}/>Interview Settings</button>
 <button className={primary} onClick={()=>open(actions[0])}><Plus size={20}/>Schedule Interview</button></header>
 {form&&<section className={panel+" space-y-4 p-4"}><button className="float-right" onClick={()=>setForm("")}>Close</button><h2 className={heading}>{form}</h2>
 {form===actions[3]||form===actions[1]?<div className="flex gap-4"><label>Default duration <select className={control} value={duration} onChange={e=>setDuration(e.target.value)}>{[30,45,60,90].map(n=><option key={n}>{n}</option>)}</select></label><label>Type <select className={control} value={mode} onChange={e=>setMode(e.target.value)}><option>Virtual</option><option>In-person</option></select></label></div>:form===actions[2]?<Link className="text-green-300" href={base+"employees"}>View employee directory</Link>:
 <form key={form+editing?.index} action={save} className="flex flex-wrap gap-3">
 {form==="Add Feedback"?<select name="feedback" className={control}><option>Strong Fit</option><option>Consider</option><option>Not a Fit</option></select>:<>
 {!editing&&<select required name="candidate" className={control}><option value="">Select candidate</option>{data.candidates.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
 <input required name="title" className={control} defaultValue={editing?.title||"Technical Interview"}/><input required name="time" type="datetime-local" className={control} defaultValue={editing?editing.day+"T"+editing.time:day+"T10:00"}/>
 <input required name="duration" type="number" min="1" max="480" aria-label="Duration" className={control} defaultValue={editing?.duration||duration}/>
 <input required name="interviewer" placeholder="Interviewer" className={control} defaultValue={editing?.interviewer}/>
 <select name="mode" className={control} defaultValue={editing?.mode||mode}><option>Virtual</option><option>In-person</option></select></>}
 <button className={primary} disabled={busy}>Save</button></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}</section>}
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,label,n,change],i)=><div key={label} className={panel+" flex items-center gap-4 p-5"}>
 <Icon size={56} className={"rounded-2xl bg-white/5 p-3 "+["text-green-300","text-purple-300","text-yellow-300","text-blue-300"][i]}/><div><b>{label}</b><p className="text-3xl font-bold">{n}</p></div>
 {preview&&<div className="ml-auto text-right"><b className={i===2?"text-red-300":"text-green-300"}>{i===2?"↓":"↑"} {change}</b><p className="text-xs">vs. last 7 days</p></div>}</div>)}</div>
 <div className="grid gap-4 xl:grid-cols-[1fr_3fr]">
 <section className={panel+" p-4"}><h2 className={heading}>Interview Calendar</h2>
 <div className="my-4 flex items-center justify-between gap-2"><button aria-label="Previous" onClick={()=>move(-1)}><CaretLeft/></button><b>{month}</b><button aria-label="Next" onClick={()=>move(1)}><CaretRight/></button>
 {["Month","Week","Day"].map(v=><button className={"rounded-lg px-2 py-1 text-xs "+(view===v?"bg-green-700":"")} key={v} onClick={()=>setView(v)}>{v}</button>)}</div>
 <div className="grid grid-cols-7 gap-1 text-center">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><b key={d}>{d}</b>)}
 {Array.from({length},(_,i)=>{const d=add(start,i);return <button key={d} className={"rounded-lg py-2 "+(day===d?"bg-green-700":d.slice(0,7)!==day.slice(0,7)?"text-white/40":"")} onClick={()=>{setDay(d);setView("Day")}}>{Number(d.slice(-2))}<span className="block h-2 text-green-400">{items.some(r=>r.day===d)||preview&&d.startsWith("2026-03")&&[10,12,16,20,24,26].includes(Number(d.slice(-2)))?"•":""}</span></button>})}</div>
 <div className="mt-5 border-t border-white/10 pt-4">● Interview ({counts[0]})　<button onClick={()=>setDay(today)}>● Today</button></div></section>
 <section className={panel+" min-w-0 p-4"}><div className="flex flex-wrap items-center gap-3"><h2 className={heading+" mr-auto"}>Upcoming Interviews ({counts[0]})</h2>
 <label className={button}><MagnifyingGlass size={18}/><input className="w-64 bg-transparent text-xs" placeholder="Search by candidate, role or interviewer..." value={query} onChange={e=>setQuery(e.target.value)}/></label><button aria-label="Filter" className={control} onClick={()=>setShowFilter(!showFilter)}><Funnel size={18}/></button></div>
 {showFilter&&<select className={control} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All types</option><option>Virtual</option><option>In-person</option></select>}
 <nav className="flex flex-wrap gap-4">{tabs.map((t,i)=><button key={t} className={"border-b-2 px-2 py-3 "+(i===tab?"border-green-400 text-green-300":"border-transparent")} onClick={()=>{setTab(i);setDay(today);setView(i===2?"Week":"Month");setSelected([])}}>{t} ({counts[i]})</button>)}</nav>
 <div className="overflow-x-auto"><table className="w-full min-w-[925px] text-left text-xs [&_td]:p-2 [&_th]:p-2"><thead className="bg-white/5"><tr><th><input type="checkbox" aria-label="Select all" checked={!!rows.length&&selected.length===rows.length} onChange={e=>setSelected(e.target.checked?rows.map((_,i)=>i):[])}/></th>{["Candidate","Job Role","Interviewers","Date & Time","Type","Status","Actions"].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{rows.map((r,i)=><tr key={r.id+":"+r.index} className="border-t border-white/10"><td><input type="checkbox" aria-label={r.name} checked={selected.includes(i)} onChange={e=>setSelected(e.target.checked?[...selected,i]:selected.filter(n=>n!==i))}/></td>
 <td><div className="flex items-center gap-2"><b className="rounded-full bg-purple-950 p-2">{r.name.split(" ").map(n=>n[0]).join("")}</b><div><b>{r.name}</b><p>{r.email}</p></div></div></td>
 <td>{r.role}<p>{r.code&&"("+r.code+")"}</p></td><td>{r.interviewer}</td><td>{date(r.day)}<p>{time(r.time)} – {time(new Date(Date.parse("2000-01-01T"+r.time+"Z")+Number(r.duration)*60000).toISOString().slice(11,16))}</p></td>
 <td>{r.mode}</td><td><span className={"rounded-full px-2 py-1 "+(r.status==="Scheduled"?"bg-green-950 text-green-300":"bg-yellow-950 text-yellow-300")}>{r.status}</span></td>
 <td><div className="flex gap-2"><button className={control} disabled={preview} onClick={()=>open("Reschedule",r)}>Reschedule</button><button className={control} disabled={preview} onClick={()=>open("Add Feedback",r)}>Add Feedback</button><Link aria-label="Candidate profile" href={base+"recruitment/profile"+(r.id?"?candidate="+r.id:"")}><DotsThreeVertical size={18}/></Link></div></td></tr>)}</tbody></table></div>
 {!rows.length&&<p className="p-6 text-center">No matching interviews.</p>}</section></div>
 <div className="grid gap-4 xl:grid-cols-[1.2fr_1.3fr_1fr]">
 <section className={panel+" p-4"}><button className="float-right text-green-300" onClick={()=>setAllFeedback(!allFeedback)}>{allFeedback?"Recent":"View All →"}</button><h2 className={heading}>Recent Interview Feedback <small>(Last 7 Days)</small></h2>
 {feedback.map(([name,role,result,d],i)=><div key={i} className="flex items-center justify-between gap-2 border-t border-white/10 py-3"><div><b>{name}</b><p className="text-xs">{role}</p></div><span className="rounded-full bg-green-950 px-3 py-1 text-xs">{result}</span>{d}</div>)}</section>
 <section className={panel+" p-4"}><h2 className={heading}>Interview Funnel <small>({month})</small></h2><div className="mt-10 flex gap-2">{["Applied","Shortlisted","Interviewed","Offer"].map((t,i)=><div key={t} className={panel+" flex-1 p-3 text-center "+(i===2?"!bg-green-950":"")}>{t}<p className="text-2xl font-bold">{preview?[48,18,12,3][i]:[data.candidates.length,data.candidates.filter(c=>c.stage==="In Interview").length,items.filter(r=>r.feedback).length,cards[3][2]][i]}</p></div>)}</div></section>
 <section className={panel+" p-4"}><h2 className={heading}>Quick Actions</h2>{actions.map((label,i)=>{const Icon=[Calendar,FileText,Users,Gear][i];return <button key={label} className="flex w-full items-center gap-4 border-b border-white/10 py-3" onClick={()=>open(label)}><Icon className="text-green-300" size={19}/>{label}<CaretRight className="ml-auto"/></button>})}</section>
 </div></div>
}
