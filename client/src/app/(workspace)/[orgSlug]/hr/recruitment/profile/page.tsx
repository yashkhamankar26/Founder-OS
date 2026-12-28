"use client";
import {useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {ArrowLeft,Calendar,Envelope,Phone,MapPin,Target,Check,Clock,FileText,Stack,Briefcase,GraduationCap,DotsThreeVertical,X,GridFour,ClockCounterClockwise} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";
import {examples} from "../examples";

const reference={name:"Rohit Bodalkar",role:"Frontend Developer",email:"rohit.bodalkar@gmail.com",phone:"+91 98765 43210",source:"Company Website",experience:1.9,stage:"In Interview",at:"2026-12-26",id:""};
const stages=["In Screening","In Interview","Offer Stage","Hired","Rejected"];
const tabs=["Overview","Resume","Application","Interviews","Notes","Activity"];
const title="text-lg font-bold flex items-center gap-3";
const icon="text-green-300";
const date=(s:string)=>new Date(s).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"Asia/Kolkata"});
export default function CandidateProfile(){
 const {data,base,submit}=useHr();
 const params=useSearchParams();
 const id=params.get("candidate");
 const example=params.get("example");
 const saved=data.candidates?.find(c=>c.id===id);
 const full=!id&&example===null;
 const candidate=saved??(full?reference:examples[Number(example)]);
 const [tab,setTab]=useState(0);
 const [form,setForm]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [menu,setMenu]=useState(false);
 const path=base+"recruitment/candidates";
 if(!candidate||id&&!saved)return <Link href={path}>Candidate unavailable. Back to directory</Link>;
 const events=saved?.events??[];
 const stage=full?"Technical Interview":candidate.stage;
 const step=[1,2,4,5,-1][stages.indexOf(candidate.stage)];
 async function save(type:string,detail:string){
   if(!saved||busy)return;
   setBusy(true);setError("");
   try{await submit({action:"candidateEvent",type,detail,id:saved.id});setForm("")}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 const application=<section className={panel+" p-4"}>
 <div className="flex flex-wrap items-center gap-6"><div className="grid size-28 place-items-center rounded-3xl bg-green-950 text-3xl font-bold text-green-200">{candidate.name.split(" ").map(n=>n[0]).join("")}</div>
 <div><h2 className="text-2xl font-bold">{candidate.name} <span className="ml-2 rounded-full bg-green-950 px-3 py-1 text-xs text-green-300">{step<0?"Rejected":step===5?"Hired":"✓ Actively Applying"}</span></h2>
 <p className="text-base">{candidate.role}</p><div className="mt-5 flex flex-wrap gap-4 text-xs"><span><Envelope className="mr-2 inline" size={18}/>{candidate.email}</span>
 {candidate.phone&&<span><Phone className="mr-2 inline" size={18}/>{candidate.phone}</span>}
 {full&&<><span><MapPin className="mr-2 inline" size={18}/>Nagpur, Maharashtra</span><span>in　linkedin.com/in/rohitbodalkar</span></>}</div></div></div>
 <div className="mt-4 grid gap-3 rounded-xl bg-white/5 p-3 sm:grid-cols-5">{[["Applied For",candidate.role],["Application Date",saved?date(saved.created||saved.at):full?"Dec 26, 2026":"—"],["Source",candidate.source],["Experience",candidate.experience+" Years"],["Expected CTC",full?"₹8.0 – ₹10.0 LPA":"—"]].map(([label,v])=><div key={label} className="border-r border-white/10 px-2"><p className="text-xs text-white/70">{label}</p><b>{v}</b></div>)}</div>
 </section>;
 const interviews=<section className={panel+" p-5"}>
 <button className="float-right text-green-300" onClick={()=>setTab(3)}>View All</button><h2 className={title}><Calendar className={icon}/>Interview History</h2>
 {full&&[["Screening Call","Dec 27, 2026 · 30 min","Completed"],["Technical Interview","Dec 30, 2026 · 60 min","Scheduled"]].map(([name,time,status],i)=><div key={name} className="flex items-center gap-4 border-b border-white/10 py-4">{i?<Clock size={24}/>:<Check size={24} className={icon}/>}<div className="mr-auto"><b>{name}</b><p>{time}</p></div><span className="rounded-lg bg-white/10 px-3 py-1 text-xs">{status}</span></div>)}
 {events.filter(e=>e.type==="Interview").map((e,i)=><p key={i} className="border-b border-white/10 py-3">{e.detail} · {e.feedback||"Scheduled"}</p>)}
 {!full&&!events.some(e=>e.type==="Interview")&&<p className="mt-3 text-white/60">No interviews scheduled.</p>}</section>;
 const notes=<section className={panel+" p-5"}><button disabled={!saved} className="float-right text-green-300 disabled:opacity-50" onClick={()=>setForm("Note")}>Add Note</button><h2 className={title}><FileText className={icon}/>Recruiter Notes</h2>
 {full&&<div className="mt-4 rounded-xl border border-white/10 p-3"><b>Sahil Bhagwat</b><p className="text-xs">Dec 27, 2026, 4:20 PM</p><p className="mt-3 rounded-lg bg-white/5 p-3">Good communication, strong understanding of React and Next.js. Proceeding to technical interview.</p></div>}
 {events.filter(e=>e.type==="Note").map((e,i)=><div key={i} className="mt-3 rounded-xl bg-white/5 p-3"><b>{e.actor}</b> · {date(e.at)}<p className="break-words">{e.detail}</p></div>)}
 {!full&&!events.some(e=>e.type==="Note")&&<p className="mt-3 text-white/60">No recruiter notes.</p>}</section>;
 return <div className="space-y-4 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-4"><Link href={path} className={control} aria-label="Back to candidates"><ArrowLeft size={20}/></Link>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Candidate Profile</h1>Detailed information, application progress and hiring activities.</div>
 {!saved&&<span className="text-xs text-white/65">Reference preview</span>}
 <select aria-label="Move Stage" className={control} disabled={!saved||busy} value="" onChange={e=>void save("Stage",e.target.value)}><option value="" disabled>Move Stage</option>{stages.map(s=><option key={s}>{s}</option>)}</select>
 <button className={control+" flex gap-3 !border-green-700 text-green-300"} disabled={!saved} onClick={()=>setForm("Interview")}><Calendar size={20}/>Schedule Interview</button>
 <button className={control+" flex gap-2 !border-red-700 text-red-300"} disabled={!saved||busy||step<0} onClick={()=>{if(confirm("Reject this candidate?"))void save("Stage","Rejected")}}><X size={20}/>Reject</button>
 <button className={control} aria-label="More actions" onClick={()=>setMenu(!menu)}><DotsThreeVertical size={20}/></button></header>
 {menu&&<div className={panel+" flex justify-end gap-5 p-4"}><Link href={path}>Candidate Directory</Link><button onClick={()=>setTab(5)}>Activity</button></div>}
 {form&&<form className={panel+" flex flex-wrap items-center gap-3 p-4"} action={f=>save(form,form==="Note"?String(f.get("detail")):String(f.get("detail"))+" · "+String(f.get("time"))+" IST · "+String(f.get("duration"))+" min")}>
 <input required name="detail" maxLength={form==="Note"?200:100} placeholder={form==="Note"?"Recruiter note":"Interview title"} className={control+" flex-1"}/>
 {form==="Interview"&&<><input required type="datetime-local" name="time" className={control}/><input required type="number" min="1" max="480" name="duration" defaultValue="60" aria-label="Duration in minutes" className={control}/></>}
 <button type="button" className={control} onClick={()=>setForm("")}>Cancel</button><button className={primary} disabled={busy}>Save {form}</button></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="grid items-start gap-4 xl:grid-cols-[1.6fr_1fr]">
 <div className="space-y-4">{application}
 <nav className={panel+" flex flex-wrap justify-between px-2"}>{tabs.map((t,i)=>{const Icon=[GridFour,FileText,FileText,Calendar,FileText,ClockCounterClockwise][i];return <button key={t} className={"flex items-center gap-2 border-b-2 px-3 py-3 "+(tab===i?"border-green-400 text-green-300":"border-transparent")} onClick={()=>setTab(i)}><Icon size={19}/>{t}</button>})}</nav>
 {tab<2&&full&&<>
 <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]"><section className={panel+" p-4"}><h2 className={title}><FileText className={icon}/>Resume Summary</h2><p className="mt-3">Frontend developer with ~2 years of experience building responsive, scalable web applications using React, Next.js and TypeScript. Strong focus on UI/UX, performance and clean, maintainable code.</p></section>
 <section className={panel+" p-4"}><h2 className={title}><Stack className={icon}/>Key Skills</h2><div className="mt-3 flex flex-wrap gap-2">{["React.js","Next.js","TypeScript","Tailwind CSS","JavaScript","Git & GitHub","REST APIs","Figma"].map(s=><span key={s} className="rounded-full bg-green-950 px-3 py-1 text-xs text-green-200">{s}</span>)}</div></section></div>
 <section className={panel+" p-4"}><h2 className={title}><Briefcase className={icon}/>Experience</h2>
 <div className="ml-4 mt-3 space-y-4 border-l border-white/20 pl-8"><div><b>Frontend Developer</b><p>PixelBench Technologies · Dec 2025 – Present (1.1 yrs)</p><ul className="ml-4 list-disc"><li>Built and maintained client-facing modules using Next.js and Tailwind CSS.</li><li>Improved page performance by ~40% through code-splitting and optimization.</li><li>Worked closely with product and design teams to deliver new features.</li></ul></div>
 <div><b>Frontend Developer (Intern)</b><p>CodeCraft Labs · Mar 2025 – Nov 2025 (8 mos)</p><ul className="ml-4 list-disc"><li>Developed reusable UI components in React.</li><li>Integrated REST APIs and handled state management (Zustand).</li><li>Fixed UI bugs and improved responsiveness across devices.</li></ul></div></div></section>
 <section className={panel+" p-4"}><h2 className={title}><GraduationCap className={icon}/>Education</h2><div className="ml-8"><b>B.Tech – Computer Science & Engineering</b><p>Rashtrasant Tukadoji Maharaj Nagpur University · 2021 – 2025 · CGPA: 8.4 / 10</p></div></section></>}
 {tab<2&&!full&&<section className={panel+" p-5"}>No résumé details available.</section>}
 {tab===2&&<section className={panel+" p-5"}>{candidate.role} · {candidate.source} · {stage}</section>}
 {tab===3&&interviews}{tab===4&&notes}
 {tab===5&&<section className={panel+" p-5"}>{events.map((e,i)=><p className="border-b border-white/10 py-3" key={i}>{date(e.at)} · {e.actor} · {e.type} · {e.detail}</p>)}{full&&"Dec 26, 2026 · Applied — Dec 27, 2026 · Screening completed"}{!full&&!events.length&&"No activity recorded."}</section>}
 </div>
 <aside className="space-y-4"><section className={panel+" p-5"}><span className="float-right rounded-full bg-green-950 px-3 py-1 text-xs">{step<0?"Rejected":step===5?"Hired":"In Progress"}</span><h2 className={title}><Target className={icon}/>Application Status</h2>
 <div className="my-7 grid grid-cols-5 text-center text-xs">{["Applied","Screening","Technical Interview","HR Interview","Offer"].map((s,i)=><div key={s}><span className={"mx-auto mb-2 grid size-7 place-items-center rounded-full border "+(i<step?"bg-green-600":i===step?"border-green-400 text-green-300":"border-white/30")}>{i<step?<Check/>:i===step?"●":""}</span><b>{s}</b>{full&&i<2&&<p>Dec {26+i}</p>}</div>)}</div>
 <b>Current Stage</b><div className="mt-2 rounded-xl bg-green-950 p-4"><b className="text-base">{stage}</b>{full&&<p>Next: Technical interview with Engineering team</p>}</div></section>
 {tab!==3&&interviews}{tab!==4&&notes}</aside>
 </div></div>
}
