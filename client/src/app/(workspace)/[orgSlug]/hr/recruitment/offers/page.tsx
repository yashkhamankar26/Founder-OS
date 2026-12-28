"use client";
import {useState} from "react";
import Link from "next/link";
import {FileText,Clock,PaperPlaneTilt,CheckCircle,X,Plus,Calendar,MagnifyingGlass,Eye,Pencil,DownloadSimple,DotsThree,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {getWorkspace} from "@/lib/workspace-state";
import {errorMessage} from "@/lib/api";

type Offer=ReturnType<typeof useHr>["data"]["offers"][number];
const states=["Draft","Pending Approval","Sent","Accepted","Declined"];
const colors=["bg-purple-950 text-purple-300","bg-yellow-950 text-yellow-300","bg-blue-950 text-blue-300","bg-green-950 text-green-300","bg-red-950 text-red-300"];
const icons=[FileText,Clock,PaperPlaneTilt,CheckCircle,X];
const empty:Offer={id:"",candidate:"",name:"",email:"",role:"",department:"",salary:0,joining:"",created:"",status:"Draft"};
const sample:Offer[]=[
 ["Aarav Mehta","aarav.mehta@gmail.com","Frontend Developer","Engineering",1200000,"01-20",3,"10"],
 ["Riya Sharma","riya.sharma@gmail.com","Product Manager","Product",1800000,"01-27",2,"14"],
 ["Kunal Deshmukh","kunal.d@outlook.com","Backend Developer","Engineering",1400000,"02-01",1,""],
 ["Pooja Sonwane","pooja.s@gmail.com","UI/UX Designer","Design",1000000,"01-22",0,""],
 ["Rohit Kulkarni","rohit.kulkarni@gmail.com","Data Analyst","Analytics",1150000,"01-29",3,"12"],
 ["Neha Singh","neha.singh@gmail.com","QA Engineer","Engineering",900000,"02-05",4,"13"],
 ["Vivek Patil","vivek.patil@gmail.com","DevOps Engineer","Engineering",1600000,"02-08",2,"16"],
 ["Ishita Jadhav","ishita.jadhav@gmail.com","HR Associate","Human Resources",750000,"01-25",0,""]
].map(([name,email,role,department,salary,joining,status,sent],i)=>({...empty,id:String(i),name:String(name),email:String(email),role:String(role),department:String(department),salary:Number(salary),joining:"2027-"+joining,status:states[Number(status)],sent:sent?"2027-01-"+sent:undefined}));
const date=(d?:string)=>d?new Date(d).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}):"—";
const money=(n:number)=>"₹"+n.toLocaleString("en-IN");
export default function Offers(){
 const {data,base,submit}=useHr();
 const [preview,setPreview]=useState(!data.offers?.length);
 const [status,setStatus]=useState("");
 const [role,setRole]=useState("");
 const [department,setDepartment]=useState("");
 const [period,setPeriod]=useState("");
 const [query,setQuery]=useState("");
 const [page,setPage]=useState(1);
 const [size,setSize]=useState(10);
 const [selected,setSelected]=useState<string[]>([]);
 const [editing,setEditing]=useState<Offer>();
 const [detail,setDetail]=useState<Offer>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const items=preview?sample:(data.offers??[]).slice().reverse();
 const counts=preview?[8,5,18,14,3]:states.map(s=>items.filter(o=>o.status===s).length);
 const rows=items.filter(o=>(!role||o.role===role)&&(!department||o.department===department)&&(!status||o.status===status)&&(!period||o.joining.startsWith(period))&&[o.name,o.role,o.email].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const shown=rows.slice((page-1)*size,page*size);
 const pages=Math.ceil(rows.length/size);
 const hints=["Not yet sent","Awaiting reviewers","Sent to candidates",preview?"↑ 78% acceptance rate":(counts[2]+counts[3]+counts[4]?Math.round(counts[3]*100/(counts[2]+counts[3]+counts[4])):0)+"% acceptance rate",preview?"↓ 22% from last period":"Declined offers"];
 const org=getWorkspace()?.name||"Founder OS";
 function letter(o:Offer){
   return org+"\nOffer Letter\n\nDear "+o.name+",\n\nWe are pleased to offer you the position of "+o.role+" in our "+o.department+" department. Your annual CTC will be "+money(o.salary)+". Your proposed joining date is "+date(o.joining)+".\n\nPlease confirm your acceptance by replying to this offer.\n\nRegards,\n"+org+" HR";
 }
 function download(o:Offer){
   const a=document.createElement("a");
   a.href=URL.createObjectURL(new Blob([letter(o)],{type:"text/plain;charset=utf-8"}));
   a.download=o.name+"-offer.txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 function reset(){setPage(1);setSelected([])}
 function edit(o:Offer){
   setDetail(undefined);setError("");
   setEditing(preview?{...empty,role:o.role,department:o.department,salary:o.salary,joining:o.joining}:o);
 }
 async function save(o:Offer){
   setBusy(true);setError("");
   const {candidate,role,department,salary,joining,status}=o;
   try{await submit({action:"offer",id:o.id||undefined,value:{candidate,role,department,salary,joining,status}});setEditing(undefined);setDetail(undefined);setPreview(false);setStatus("");setQuery("");setRole("");setDepartment("");setPeriod("");reset()}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 const button=control+" flex items-center gap-2";
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-5"><FileText size={60} className="rounded-2xl bg-blue-950 p-3 text-blue-300"/>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Offer Letters</h1><p className="text-base">Create, manage and track offer letters for selected candidates.</p></div>
 <button className={control} onClick={()=>{setPreview(!preview);setEditing(undefined);setDetail(undefined);reset()}}>{preview?"Reference preview · View workspace":"View reference preview"}</button>
 <button className={primary} onClick={()=>edit(empty)}><Plus size={20}/>Create Offer Letter</button></header>
 {editing&&<form key={editing.id} className={panel+" grid gap-4 p-5 sm:grid-cols-3"} action={f=>save({...editing,candidate:String(f.get("candidate")),role:String(f.get("role")),department:String(f.get("department")),salary:Number(f.get("salary")),joining:String(f.get("joining")),status:String(f.get("status"))})}>
 <label className="grid gap-1">Candidate<select name="candidate" required className={control} defaultValue={editing.candidate} onChange={e=>{const c=data.candidates.find(c=>c.id===e.target.value);if(c)setEditing({...editing,candidate:c.id,role:c.role})}}><option value="">Select candidate</option>{data.candidates.map(c=><option key={c.id} value={c.id}>{c.name} · {c.email}</option>)}</select></label>
 <label className="grid gap-1">Role<input required name="role" className={control} value={editing.role} onChange={e=>setEditing({...editing,role:e.target.value})}/></label>
 <label className="grid gap-1">Department<input required name="department" className={control} defaultValue={editing.department}/></label>
 <label className="grid gap-1">Salary (CTC) / year<input required name="salary" type="number" min="1" className={control} defaultValue={editing.salary||""}/></label>
 <label className="grid gap-1">Joining Date<input required name="joining" type="date" className={control} defaultValue={editing.joining}/></label>
 <label className="grid gap-1">Status<select name="status" className={control} defaultValue={editing.status}>{states.slice(0,editing.sent?5:editing.id?3:2).map(s=><option key={s}>{s}</option>)}</select></label>
 <div className="flex items-center justify-end gap-3 sm:col-span-3">{!data.candidates.length&&<Link className="mr-auto text-green-300" href={base+"recruitment/candidates"}>Add a candidate first</Link>}<button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button className={primary} disabled={busy}>Save Offer Letter</button></div></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{states.map((label,i)=>{const Icon=icons[i];return <div key={label} className={panel+" flex items-center gap-4 p-5"}>
 <Icon size={54} className={"rounded-2xl p-3 "+colors[i]}/><div><b>{label}</b><p className="text-3xl font-bold">{counts[i]}</p><p className="text-xs text-white/75">{hints[i]}</p></div></div>})}</div>
 <section className={panel+" p-3"}>
 <nav className="flex flex-wrap gap-4 border-b border-white/10">{["All Offers",...states].map((s,i)=><button key={s} className={"rounded-t-lg border-b-2 px-4 py-3 "+(status===(i?s:"")?"border-green-500 bg-green-950 text-green-300":"border-transparent")} onClick={()=>{setStatus(i?s:"");reset()}}>{s} ({i?counts[i-1]:counts.reduce((a,b)=>a+b,0)})</button>)}</nav>
 <div className="flex flex-wrap gap-3 py-5">
 {([["All Time",period,setPeriod,items.map(o=>o.joining.slice(0,7))],["All Roles",role,setRole,items.map(o=>o.role)],["All Status",status,setStatus,states],["All Departments",department,setDepartment,items.map(o=>o.department)]] as const).map(([label,value,set,options])=><select key={label} aria-label={label==="All Time"?"Joining month":label} className={control+" min-w-40"} value={value} onChange={e=>{set(e.target.value);reset()}}><option value="">{label}</option>{[...new Set(options)].map(v=><option key={v} value={v}>{v}</option>)}</select>)}
 <label className={button+" ml-auto"}><MagnifyingGlass size={20}/><input className="w-64 bg-transparent" placeholder="Search by candidate, role or email..." value={query} onChange={e=>{setQuery(e.target.value);reset()}}/></label></div>
 <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left [&_td]:p-3 [&_th]:p-3"><thead className="bg-white/5"><tr><th><input aria-label="Select all" type="checkbox" checked={!!shown.length&&shown.every(o=>selected.includes(o.id))} onChange={e=>setSelected(e.target.checked?shown.map(o=>o.id):[])}/></th>
 {["Candidate","Role / Department","Salary (CTC)","Joining Date","Status","Sent Date","Actions"].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{shown.map(o=>{const index=states.indexOf(o.status);const Icon=icons[index];return <tr key={o.id} className="border-b border-white/10">
 <td><input type="checkbox" aria-label={o.name} checked={selected.includes(o.id)} onChange={e=>setSelected(e.target.checked?[...selected,o.id]:selected.filter(id=>id!==o.id))}/></td>
 <td><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-blue-950 font-bold">{o.name.split(" ").map(n=>n[0]).join("")}</span><div><b>{o.name}</b><p className="text-xs text-white/70">{o.email}</p></div></div></td>
 <td><b>{o.role}</b><p className="text-xs">{o.department}</p></td><td>{money(o.salary)} / year</td><td><Calendar className="mr-2 inline"/>{date(o.joining)}</td>
 <td><span className={"inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs "+colors[index]}><Icon size={16}/>{o.status}</span></td><td>{o.sent&&<Calendar className="mr-2 inline"/>}{date(o.sent)}</td>
 <td><div className="flex items-center gap-2">{[[Eye,"View",()=>setDetail(o)],[Pencil,"Edit",()=>edit(o)],[DownloadSimple,"Download",()=>download(o)],[DotsThree,"More actions",()=>setDetail(o)]].map(([Action,label,fn])=>{
 const Icon=Action as typeof Eye;return <button key={String(label)} className="rounded-lg border border-white/15 p-2" aria-label={label+" "+o.name} onClick={fn as ()=>void}><Icon size={18}/></button>})}</div></td></tr>})}</tbody></table></div>
 {!rows.length&&<p className="p-6 text-center">No offers found.</p>}
 <footer className="flex flex-wrap items-center gap-3 p-4"><span className="mr-auto">Showing {rows.length?(page-1)*size+1:0}–{Math.min(page*size,rows.length)} of {rows.length} offers</span>
 {selected.length>0&&<button className={control} onClick={()=>rows.filter(o=>selected.includes(o.id)).forEach(download)}>Download selected</button>}
 <select className={control} aria-label="Rows per page" value={size} onChange={e=>{setSize(Number(e.target.value));reset()}}>{[5,10,25].map(n=><option key={n} value={n}>{n} per page</option>)}</select>
 <button disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>{Array.from({length:pages},(_,i)=><button key={i} className={"rounded-lg px-3 py-2 "+(page===i+1?"bg-green-700":"")} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button disabled={page>=pages} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </section>
 {detail&&<div className="fixed inset-0 z-[90] grid place-items-center bg-black/70"><section role="dialog" aria-label="Offer letter" className={panel+" w-[min(560px,92vw)] space-y-5 p-6"}>
 <button className="float-right" onClick={()=>setDetail(undefined)}>Close</button><h2 className="text-xl font-bold">Offer Letter</h2><p className="whitespace-pre-line">{letter(detail)}</p>
 <div className="flex flex-wrap gap-3"><button className={control} onClick={()=>download(detail)}>Download</button>
 {!preview&&<><a className={control} href={"mailto:"+detail.email+"?subject="+encodeURIComponent("Offer Letter – "+detail.role)+"&body="+encodeURIComponent(letter(detail))}>Open email draft</a>
 {!detail.sent&&<button className={primary} disabled={busy} onClick={()=>save({...detail,status:"Sent"})}>Mark as Sent</button>}</>}</div>{error&&<p role="alert">{error}</p>}</section></div>}
 </div>
}
