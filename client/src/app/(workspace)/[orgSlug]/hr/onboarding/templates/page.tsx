"use client";
import {useState} from "react";
import {Stack,Users,Play,Calendar,Plus,MagnifyingGlass,Laptop,Megaphone,GraduationCap,Briefcase,DotsThree,Pencil,Copy,Archive,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

type Template=ReturnType<typeof useHr>["data"]["templates"][number];
const categories=["Role Based","Department Based","Internship"];
const statuses=["Active","Draft","Archived"];
const blank:Template={id:"",name:"",description:"",category:categories[0],department:"",status:"Active",tasks:["Verify documents","Collect signed contract","Set up payroll","Issue equipment","Arrange orientation"],at:"",actor:""};
const sample=[
 ["Software Engineer Onboarding","Complete onboarding flow for engineering hires",0,"Engineering",18,26,"Rohit Bodalkar"],
 ["Marketing Team Onboarding","Onboarding for marketing and growth roles",1,"Marketing",7,24,"Priya Sharma"],
 ["New Employee – General","Standard onboarding for all full-time employees",1,"",12,20,"Rohit Bodalkar"],
 ["Intern Onboarding","Simplified onboarding for interns",2,"",3,18,"Neha Verma"],
 ["Design Team Onboarding","Onboarding for designers and UI/UX roles",0,"Design",5,16,"Kunal Patil"],
 ["Operations Onboarding","Onboarding template for operations and admin roles",1,"Operations",4,10,"Rohit Bodalkar"]
] as const;
const examples=sample.map(([name,description,index,department,count,day,actor],i)=>({...blank,id:String(i),name,description,category:categories[index],department,count,at:"2026-12-"+day,actor,status:statuses[i<4?0:i-3]}));
const icons=[Laptop,Megaphone,Stack,GraduationCap,Users,Briefcase];
export default function Templates(){
 const {data,submit}=useHr();
 const [preview,setPreview]=useState(false);
 const [category,setCategory]=useState("");
 const [search,setSearch]=useState("");
 const [department,setDepartment]=useState("");
 const [status,setStatus]=useState("");
 const [sort,setSort]=useState("Last Updated");
 const [page,setPage]=useState(1);
 const [menu,setMenu]=useState("");
 const [editing,setEditing]=useState<Template>();
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const completed=data.records.filter(r=>r.kind==="onboarding"&&!r.exit&&r.status==="Closed");
 const timed=completed.filter(r=>r.startedAt&&r.at);
 const avg=timed.length?timed.reduce((sum,r)=>sum+(Date.parse(r.at!)-Date.parse(r.startedAt!))/86400000,0)/timed.length:0;
 const items=preview?examples:(data.templates??[]).map(t=>({...t,count:new Set(completed.filter(r=>r.templateId===t.id).map(r=>r.employee)).size}));
 const cards=[[Users,"Total Templates",items.length],[Play,"Active Templates",preview?5:items.filter(t=>t.status==="Active").length],[Users,"Employees Onboarded",preview?42:new Set(completed.map(r=>r.employee)).size],[Calendar,"Avg. Onboarding Time",preview?"4.2 days":timed.length?avg.toFixed(1)+" days":"—"]] as const;
 const rows=items.filter(t=>(!category||t.category===category)&&(!department||t.department===department)&&(!status||t.status===status)&&(t.name+" "+t.description).toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>sort==="Name"?a.name.localeCompare(b.name):sort==="Employees"?b.count-a.count:b.at.localeCompare(a.at));
 const pages=Math.ceil(rows.length/8);
 function reset(){setPage(1);setMenu("")}
 function edit(t:Template){setEditing(t);setMenu("");setError("")}
 async function save(t:Template){
   setBusy(true);setError("");
   const {name,description,category,department,status,tasks}=t;
   try{await submit({action:"onboardingTemplate",id:t.id||undefined,value:{name,description,category,department,status,tasks}});setPreview(false);setEditing(undefined);setCategory("");setDepartment("");setSearch("");setStatus("");reset()}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-4"><Stack size={52} className="rounded-xl bg-green-950 p-3 text-green-300"/>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Onboarding Templates</h1><p className="text-base">Create and manage reusable onboarding templates with checklists, documents, and tasks for different roles.</p></div>
 <button className={control} onClick={()=>{setPreview(!preview);setEditing(undefined);setCategory("");setDepartment("");setStatus("");setSearch("");reset()}}>{preview?"Reference preview · View workspace":"View reference preview"}</button>
 <button className={primary} onClick={()=>edit(blank)}><Plus size={20}/>Create Template</button></header>
 {editing&&<form key={editing.id+editing.name} className={panel+" grid gap-4 p-5 sm:grid-cols-2"} action={f=>save({...editing,name:String(f.get("name")),description:String(f.get("description")),category:String(f.get("category")),department:String(f.get("department")),status:String(f.get("status")),tasks:String(f.get("tasks")).split("\n").map(t=>t.trim()).filter(Boolean)})}>
 <label>Template Name<input required name="name" maxLength={120} className={control+" block w-full"} defaultValue={editing.name}/></label>
 <label>Description<input name="description" maxLength={120} className={control+" block w-full"} defaultValue={editing.description}/></label>
 <label>Category<select name="category" className={control+" block w-full"} defaultValue={editing.category}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Department / Role<input name="department" className={control+" block w-full"} placeholder="All Departments" defaultValue={editing.department}/></label>
 <label>Status<select name="status" className={control+" block w-full"} defaultValue={editing.status}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
 <label className="sm:col-span-2">Checklist and document tasks, one per line<textarea required name="tasks" rows={6} className={control+" block w-full"} defaultValue={editing.tasks.join("\n")}/></label>
 <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button disabled={busy} className={primary}>Save Template</button></div></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,label,value])=><div className={panel+" flex items-center gap-5 p-5"} key={label}><Icon size={56} className="rounded-2xl bg-green-950 p-3 text-green-300"/><div>{label}<p className="text-3xl font-bold">{value}</p></div></div>)}</div>
 <nav className="flex flex-wrap gap-3">{["All Templates",...categories].map((label,i)=><button key={label} className={control+" px-5 "+(category===(i?label:"")?"!bg-green-950 !border-green-500":"")} onClick={()=>{setCategory(i?label:"");reset()}}>{label} ({i?items.filter(t=>t.category===label).length:items.length})</button>)}</nav>
 <div className="flex flex-wrap gap-4"><label className={control+" mr-auto flex w-96 items-center gap-3"}><MagnifyingGlass size={20}/><input className="w-full bg-transparent" placeholder="Search templates..." value={search} onChange={e=>{setSearch(e.target.value);reset()}}/></label>
 <select aria-label="Department" className={control} value={department} onChange={e=>{setDepartment(e.target.value);reset()}}><option value="">All Departments</option>{[...new Set(items.map(t=>t.department).filter(Boolean))].map(d=><option key={d}>{d}</option>)}</select>
 <select aria-label="Status" className={control} value={status} onChange={e=>{setStatus(e.target.value);reset()}}><option value="">All Status</option>{statuses.map(s=><option key={s}>{s}</option>)}</select>
 <select aria-label="Sort" className={control} value={sort} onChange={e=>{setSort(e.target.value);reset()}}>{["Last Updated","Name","Employees"].map(s=><option key={s}>{s}</option>)}</select></div>
 <section className={panel+" p-3"}><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left [&_td]:px-4 [&_td]:py-2 [&_th]:p-3">
 <thead className="bg-white/5"><tr>{["Template Name","Category","Department / Role","Employees","Status","Last Updated","Actions"].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{rows.slice((page-1)*8,page*8).map((t,i)=>{
 const Icon=preview?icons[Number(t.id)]:Stack;
 return <tr key={t.id} className="border-b border-white/10"><td><div className="flex items-center gap-4"><Icon size={48} className="shrink-0 rounded-xl bg-green-950 p-3 text-green-300"/><div><b className="text-base">{t.name}</b><p className="text-xs text-white/75">{t.description}</p></div></div></td>
 <td><span className={"rounded-lg px-3 py-1 text-xs "+["bg-purple-950 text-purple-300","bg-blue-950 text-blue-300","bg-yellow-950 text-yellow-300"][categories.indexOf(t.category)]}>{t.category==="Department Based"?"Department":t.category}</span></td>
 <td>{t.department||"All Departments"}</td><td><Users className="mr-2 inline" size={20}/>{t.count}</td>
 <td><span className={"rounded-lg px-3 py-1 text-xs "+(t.status==="Active"?"bg-green-950 text-green-300":"bg-white/10")}>● {t.status}</span></td>
 <td>{new Date(t.at).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"Asia/Kolkata"})}<p className="text-xs">by {t.actor}</p></td>
 <td><div className="relative"><button aria-label={"Actions for "+t.name} aria-expanded={menu===t.id} className="rounded-lg bg-white/5 p-2" onClick={()=>setMenu(menu===t.id?"":t.id)}><DotsThree size={22}/></button>
 {menu===t.id&&<div className={panel+" absolute right-0 z-10 grid w-44 gap-2 p-3 shadow-xl "+(i>2?"bottom-full":"top-full")}>
 <button className="flex gap-2 py-1" onClick={()=>edit(preview?{...t,id:""}:t)}><Pencil size={18}/>Edit Template</button>
 <button className="flex gap-2 py-1" onClick={()=>edit({...t,id:"",name:t.name+" Copy",status:"Draft"})}><Copy size={18}/>Duplicate</button>
 <button className="flex gap-2 py-1" disabled={preview||busy} onClick={()=>void save({...t,status:t.status==="Archived"?"Active":"Archived"})}><Archive size={18}/>{t.status==="Archived"?"Restore":"Archive"}</button></div>}</div></td></tr>
 })}</tbody></table></div>
 <footer className="flex items-center gap-3 p-4"><span className="mr-auto">Showing {rows.length?(page-1)*8+1:0}–{Math.min(page*8,rows.length)} of {rows.length} templates</span>
 <button className={control} disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button><b className="rounded-lg bg-green-700 px-4 py-2">{page}</b><button className={control} disabled={page>=pages} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </section></div>
}
