"use client";
import {useState} from "react";
import {Briefcase,Users,Calendar,UserCheck,Plus,MagnifyingGlass,DownloadSimple,MapPin,DotsThree,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {useHr,control,panel} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

const sample=[
 ["Frontend Developer","Engineering","Nagpur, IN",48,"Open","Aniket Soni",24],
 ["UI/UX Designer","Design","Remote (IN)",32,"Open","Priya Mehta",22],
 ["Product Manager","Product","Mumbai, IN",27,"Open","Rohit Kaware",20],
 ["Backend Developer (Node.js)","Engineering","Nagpur, IN",56,"In Review","Aniket Soni",18],
 ["HR Executive","Human Resources","Nagpur, IN",18,"In Interview","Sneha Bhosle",16],
 ["Business Development Executive","Sales","Pune, IN",41,"Open","Vivek Deshmukh",15],
 ["Content Marketer","Marketing","Remote (IN)",14,"Open","Priya Mehta",12],
 ["DevOps Engineer","Engineering","Bengaluru, IN",22,"On Hold","Rohit Kaware",10]
] as const;
const blank={id:"",detail:"",department:"",location:"",employment:"Full-time",manager:"",applicants:0,state:"Open",day:""};
const examples=sample.map(([detail,department,location,applicants,state,manager,day],i)=>({...blank,id:"JID-0"+(142-i),detail,department,location,applicants,state,manager,day:"2026-12-"+day,employment:i===6?"Contract":"Full-time"}));
const states=["Open","In Review","In Interview","On Hold","Closed"];
const filters=[["department","Department"],["location","Location"],["employment","Employment Type"],["state","Status"]] as const;
const colors:Record<string,string>={Open:"bg-green-950 text-green-300","Full-time":"bg-green-950 text-green-300",Contract:"bg-blue-950 text-blue-300","In Review":"bg-yellow-950 text-yellow-300","In Interview":"bg-purple-950 text-purple-300"};
const badge=(s:string)=><span className={"whitespace-nowrap rounded-full px-3 py-1 text-xs "+(colors[s]||"bg-white/10")}>{s}</span>;
export default function Openings(){
 const {data,submit}=useHr();
 const saved=data.records.filter(r=>r.kind==="position").map(r=>({...blank,...r.job,id:r.id,day:r.day,detail:r.detail,state:r.status==="Closed"?"Closed":r.job?.state||"Open"}));
 const [preview,setPreview]=useState(!saved.length);
 const [search,setSearch]=useState("");
 const [values,setValues]=useState<Record<string,string>>({});
 const [sort,setSort]=useState("day");
 const [desc,setDesc]=useState(true);
 const [page,setPage]=useState(1);
 const [selected,setSelected]=useState<string[]>([]);
 const [editing,setEditing]=useState<typeof blank>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const items=preview?examples:saved;
 const rows=items.filter(r=>[r.detail,r.manager,r.id,r.department].join(" ").toLowerCase().includes(search.trim().toLowerCase())&&filters.every(([key])=>!values[key]||r[key]===values[key])).sort((a,b)=>{
   const compare=sort==="applicants"?a.applicants-b.applicants:sort==="detail"?a.detail.localeCompare(b.detail):a.day.localeCompare(b.day);
   return desc?-compare:compare;
 });
 const shown=rows.slice((page-1)*8,page*8);
 const pages=Math.ceil(rows.length/8);
 const cards=[
 [Briefcase,"Open Positions",preview?12:saved.filter(r=>r.state!=="Closed").length,"+20%","bg-green-950 text-green-300"],
 [Users,"Total Applicants",preview?248:saved.reduce((n,r)=>n+r.applicants,0),"+18%","bg-blue-950 text-blue-300"],
 [Calendar,"Interviews Scheduled",preview?36:"—","+44%","bg-purple-950 text-purple-300"],
 [UserCheck,"Hires (This Month)",preview?5:"—","+67%","bg-orange-950 text-orange-300"]
 ] as const;
 function reset(){setSearch("");setValues({});setPage(1);setSelected([])}
 async function save(form:FormData){
   setBusy(true);setError("");
   const {detail,applicants,...job}=Object.fromEntries(form);
   try{
     await submit({action:"opening",id:editing?.id||undefined,detail,job:{...job,applicants:Number(applicants)}});
     setPreview(false);setEditing(undefined);reset();
   }catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 function download(){
   const checked=rows.filter(r=>selected.includes(r.id));
   const csv=[["Job Title","ID","Department","Location","Employment Type","Applicants","Status","Hiring Manager","Posted Date"],...(checked.length?checked:rows).map(r=>[r.detail,r.id,r.department,r.location,r.employment,r.applicants,r.state,r.manager,r.day])].map(row=>row.map(v=>'"'+String(v).replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=preview?"reference-openings.csv":"job-openings.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-4"><Briefcase size={60} className="rounded-2xl bg-green-950 p-3 text-green-300"/>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Job Openings</h1><p> Create, manage and track all open positions in your organization.</p></div>
 <button className={control} onClick={()=>{setPreview(!preview);reset();setEditing(undefined)}}>{preview?"Reference preview · View workspace":"View reference preview"}</button>
 <button className={primary} onClick={()=>{setEditing(blank);setError("")}}><Plus size={20}/>Add Job Opening</button></header>
 {editing&&<form key={editing.id} action={save} className={panel+" grid gap-4 p-5 sm:grid-cols-3"}>
 {([["detail","Job Title"],["department","Department"],["location","Location"],["manager","Hiring Manager"]] as const).map(([key,label])=><label key={key} className="grid gap-1">{label}<input name={key} required maxLength={120} className={control} defaultValue={editing[key]}/></label>)}
 <label className="grid gap-1">Employment Type<select name="employment" className={control} defaultValue={editing.employment}>{["Full-time","Part-time","Contract","Internship"].map(t=><option key={t}>{t}</option>)}</select></label>
 <label className="grid gap-1">Status<select name="state" className={control} defaultValue={editing.state}>{states.map(t=><option key={t}>{t}</option>)}</select></label>
 <label className="grid gap-1">Applicants<input name="applicants" className={control} type="number" required min="0" defaultValue={editing.applicants}/></label>
 <div className="flex items-end justify-end gap-3 sm:col-span-2"><button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button className={primary} disabled={busy}>Save Job Opening</button></div></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,label,n,change,color])=><div key={label} className={panel+" flex items-center gap-5 p-4"}>
 <Icon size={58} className={"rounded-2xl p-3 "+color}/><div><b>{label}</b><p className="text-3xl font-bold">{n} {preview&&<span className="rounded-full bg-green-950 px-2 py-1 text-xs text-green-300">↑ {change}</span>}</p><p className="text-xs text-white/70">{preview?"vs. last month":n==="—"?"No records available":"Workspace totals"}</p></div></div>)}</div>
 <div className={panel+" flex flex-wrap items-center gap-4 p-3"}>
 <label className={control+" flex min-w-64 flex-1 gap-3"}><MagnifyingGlass size={20}/><input className="w-full bg-transparent" placeholder="Search job title, keyword, or hiring manager..." value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label>
 {filters.map(([key,label])=><select key={key} aria-label={label} className={control} value={values[key]||""} onChange={e=>{setValues({...values,[key]:e.target.value});setPage(1)}}><option value="">{label}</option>{[...new Set(items.map(r=>r[key]).filter(Boolean))].map(v=><option key={v}>{v}</option>)}</select>)}
 <button className="ml-auto underline" onClick={reset}>Clear All</button><button aria-label="Export openings" className={control} onClick={download}><DownloadSimple size={20}/></button></div>
 <section className={panel+" overflow-x-auto"}><table className="w-full min-w-[1100px] text-left [&_td]:px-3 [&_td]:py-2 [&_th]:p-3">
 <thead className="bg-white/5"><tr><th><input type="checkbox" aria-label="Select all" checked={!!shown.length&&shown.every(r=>selected.includes(r.id))} onChange={e=>setSelected(e.target.checked?shown.map(r=>r.id):[])}/></th>
 {["Job Title","Department","Location","Employment Type","Applicants","Status","Hiring Manager","Posted Date",""].map((label,i)=>{
 const key=({0:"detail",4:"applicants",7:"day"} as Record<number,string>)[i];
 return <th key={label}>{key?<button onClick={()=>{setDesc(sort===key?!desc:false);setSort(key);setPage(1)}}>{label} ↕</button>:label}</th>})}</tr></thead>
 <tbody>{shown.map(r=><tr key={r.id} className="border-t border-white/10">
 <td><input type="checkbox" aria-label={r.detail} checked={selected.includes(r.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.id]:selected.filter(id=>id!==r.id))}/></td>
 <td><b className="text-base">{r.detail}</b><p className="text-xs text-white/60">{preview?r.id:r.id.slice(0,8)}</p></td>
 <td><Briefcase className="mr-2 inline"/>{r.department||"—"}</td><td><MapPin className="mr-2 inline"/>{r.location||"—"}</td><td>{badge(r.employment)}</td>
 <td><Users className="mr-2 inline"/>{r.applicants}</td><td>{badge(r.state)}</td>
 <td><span className="mr-2 inline-grid size-8 place-items-center rounded-full bg-green-950 text-xs">{r.manager.split(" ").map(n=>n[0]).join("")}</span>{r.manager||"—"}</td>
 <td><Calendar className="mr-2 inline"/>{new Date(r.day).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"})}</td>
 <td><button aria-label={"Edit "+r.detail} onClick={()=>setEditing(preview?{...r,id:"",applicants:0}:r)}><DotsThree size={22}/></button></td></tr>)}</tbody></table>
 {!rows.length&&<p className="p-8 text-center">No job openings found.</p>}</section>
 <footer className="flex items-center gap-3"><span className="mr-auto">Showing {rows.length?(page-1)*8+1:0}–{Math.min(page*8,rows.length)} of {rows.length} job openings</span>
 <button className={control} disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>{Array.from({length:pages},(_,i)=><button key={i} className={control+(page===i+1?" !bg-green-700":"")} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button className={control} disabled={page>=pages} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </div>
}
