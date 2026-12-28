"use client";
import {useState} from "react";
import Link from "next/link";
import {Users,Calendar,ShieldCheck,Check,Plus,UploadSimple,MagnifyingGlass,Funnel,List,GridFour,DotsThreeVertical,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

const stages=["In Screening","In Interview","Offer Stage","Hired","Rejected"];
const colors=["bg-purple-950 text-purple-300","bg-blue-950 text-blue-300","bg-yellow-950 text-yellow-300","bg-green-950 text-green-300","bg-red-950 text-red-300"];
import {examples} from "../examples";
const empty={id:"",name:"",email:"",role:"",experience:0,stage:stages[0],rating:0,source:"LinkedIn",at:"",phone:""};
type Candidate=typeof empty;
export default function Directory(){
 const {data,base,submit}=useHr();
 const saved=data.candidates??[];
 const [preview,setPreview]=useState(!saved.length);
 const [query,setQuery]=useState("");
 const [role,setRole]=useState("");
 const [stage,setStage]=useState("");
 const [source,setSource]=useState("");
 const [rating,setRating]=useState(0);
 const [more,setMore]=useState(false);
 const [grid,setGrid]=useState(false);
 const [page,setPage]=useState(1);
 const [size,setSize]=useState(10);
 const [selected,setSelected]=useState<string[]>([]);
 const [editing,setEditing]=useState<Candidate>();
 const [importing,setImporting]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const items=preview?examples:saved.slice().sort((a,b)=>b.at.localeCompare(a.at));
 const counts=preview?[142,38,24,6,8,66]:[items.length,...stages.map(s=>items.filter(r=>r.stage===s).length)];
 const rows=items.filter(r=>(!role||r.role===role)&&(!stage||r.stage===stage)&&(!source||r.source===source)&&r.rating>=rating&&[r.name,r.email,r.phone].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const shown=rows.slice((page-1)*size,page*size);
 const pages=Math.ceil(rows.length/size);
 function reset(){setPage(1);setSelected([])}
 function clear(){reset();setQuery("");setRole("");setStage("");setSource("");setRating(0)}
 async function save(values:object[],id?:string){
   setBusy(true);setError("");
   try{await submit({action:"candidates",id,rows:values});setEditing(undefined);setImporting(false);setPreview(false);clear()}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 async function upload(file:File){
   try{
     const xlsx=await import("xlsx");
     const sheet=xlsx.read(await file.arrayBuffer(),{type:"array",raw:true});
     const records=xlsx.utils.sheet_to_json<Record<string,string>>(sheet.Sheets[sheet.SheetNames[0]]);
     await save(records.map(r=>({name:r.name,email:r.email,phone:r.phone||"",role:r.role,experience:Number(r.experience||0),stage:r.stage||stages[0],rating:Number(r.rating||0),source:r.source||"Other"})));
   }catch(e){setError(errorMessage(e))}
 }
 const columns="grid grid-cols-[28px_2fr_1.25fr_.8fr_1fr_1fr_1.1fr_1.2fr_55px] items-center gap-3 px-3 py-2";
 return <div className="space-y-4 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-4"><Users size={60} className="rounded-2xl bg-green-950 p-3 text-green-300"/>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Candidate Directory</h1><p>Manage all candidates, track their progress and move them through the hiring pipeline.</p></div>
 <button className={control} onClick={()=>{setPreview(!preview);clear();setEditing(undefined)}}>{preview?"Reference preview · View workspace":"View reference preview"}</button>
 <button className={control+" flex gap-2"} onClick={()=>setImporting(!importing)}><UploadSimple size={19}/>Import Candidates</button>
 <button className={primary} onClick={()=>setEditing(empty)}><Plus size={20}/>Add Candidate</button></header>
 {importing&&<section className={panel+" space-y-3 p-4"}><p>CSV columns: name, email, phone, role, experience, stage, rating, source</p><input type="file" accept=".csv" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.target.value=""}}/></section>}
 {editing&&<form key={editing.id} className={panel+" grid gap-4 p-4 sm:grid-cols-3"} action={f=>save([{...Object.fromEntries(f),experience:Number(f.get("experience")),rating:Number(f.get("rating"))}],editing.id||undefined)}>
 {(["name","email","phone","role","source","experience","rating"] as const).map(key=><label key={key} className="grid gap-1 capitalize">{key}<input className={control} type={key==="email"?"email":key==="experience"||key==="rating"?"number":"text"} min="0" max={key==="rating"?5:80} step=".1" name={key} required={key!=="phone"} defaultValue={editing[key]}/></label>)}
 <label className="grid gap-1">Stage<select name="stage" className={control} defaultValue={editing.stage}>{stages.map(s=><option key={s}>{s}</option>)}</select></label>
 <div className="flex items-end gap-3"><button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button className={primary} disabled={busy}>Save Candidate</button></div></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{[Users,Calendar,Users,ShieldCheck,Check].map((Icon,i)=><section key={i} className={panel+" flex items-center gap-4 p-4"}>
 <Icon size={50} className={"rounded-2xl p-3 "+colors[[3,1,0,3,3][i]]}/><div>{i===0?"Total Candidates":i===4?"Hired (This Month)":stages[i-1]}<p className="text-2xl font-bold">{i===4&&!preview?items.filter(r=>r.stage==="Hired"&&r.at.startsWith(data.today.slice(0,7))).length:counts[i]}{!i&&preview&&<span className="ml-4 rounded-full bg-green-950 px-2 py-1 text-xs text-green-300">↑ +12%</span>}</p></div></section>)}</div>
 <section className={panel+" p-3"}>
 <nav className="flex flex-wrap gap-4 border-b border-white/10">{["All Candidates",...stages].map((s,i)=><button key={s} className={"border-b-2 px-4 py-3 "+(stage===(i?s:"")?"border-green-400 text-green-300":"border-transparent")} onClick={()=>{setStage(i?s:"");reset()}}>{s}<span className="ml-2 rounded-full bg-white/10 px-2 py-1 text-xs">{counts[i]}</span></button>)}</nav>
 <div className="flex flex-wrap gap-3 py-5"><label className={control+" flex min-w-60 flex-1 gap-3"}><MagnifyingGlass size={20}/><input className="w-full bg-transparent" placeholder="Search by name, email or phone..." value={query} onChange={e=>{setQuery(e.target.value);reset()}}/></label>
 {([["Role",role,setRole,items.map(r=>r.role)],["Stage",stage,setStage,stages],["Source",source,setSource,items.map(r=>r.source)]] as const).map(([label,value,set,options])=><select key={label} aria-label={label} className={control} value={value} onChange={e=>{set(e.target.value);reset()}}><option value="">{label}: All {label}s</option>{[...new Set(options)].map(o=><option key={o}>{o}</option>)}</select>)}
 <button className={control+" flex gap-2"} onClick={()=>setMore(!more)}><Funnel size={18}/>More Filters</button>
 {[List,GridFour].map((Icon,i)=><button key={i} aria-label={i?"Grid":"List"} className={control+(grid===!!i?" !bg-green-950 text-green-300":"")} onClick={()=>setGrid(!!i)}><Icon size={20}/></button>)}</div>
 {more&&<div className="mb-3 flex gap-3"><label>Minimum rating <input type="number" min="0" max="5" step=".5" className={control} value={rating} onChange={e=>{setRating(Number(e.target.value));reset()}}/></label><button onClick={clear}>Clear All</button></div>}
 <div className="overflow-x-auto"><div className={grid?"grid gap-4 lg:grid-cols-2":"min-w-[1080px]"}>
 {!grid&&<div className={columns+" bg-white/5 font-semibold"}><input type="checkbox" aria-label="Select all" checked={!!shown.length&&shown.every(r=>selected.includes(r.id))} onChange={e=>setSelected(e.target.checked?shown.map(r=>r.id):[])}/>{["Candidate","Applied Role","Experience","Stage","Rating","Source","Last Activity","Actions"].map(t=><span key={t}>{t}</span>)}</div>}
 {shown.map(r=><article key={r.id} className={grid?panel+" grid grid-cols-2 gap-3 p-4":columns+" border-b border-white/10"}>
 <input type="checkbox" aria-label={r.name} checked={selected.includes(r.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.id]:selected.filter(id=>id!==r.id))}/>
 <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-950 font-bold">{r.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</span><div><Link className="font-bold hover:text-green-300" href={base+"recruitment/profile?" + (preview?"example":"candidate")+"="+r.id}>{r.name}</Link><p className="break-all text-xs text-white/70">{r.email}</p></div></div>
 <span>{r.role}</span><span>{r.experience.toFixed(1)} yrs</span><div><span className={"rounded-full px-3 py-1 text-xs "+colors[stages.indexOf(r.stage)]}>{r.stage==="In Interview"?"Interview":r.stage}</span></div>
 <span className="whitespace-nowrap"><span className="text-amber-400">{"★".repeat(Math.round(r.rating))}</span><span className="text-white/25">{"★".repeat(5-Math.round(r.rating))}</span> {r.rating.toFixed(1)}</span>
 <span className="text-xs">{r.source}</span><span className="text-xs">{preview?r.at:new Date(r.at).toLocaleString("en-US",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}</span>
 <button aria-label={"Edit "+r.name} onClick={()=>setEditing(preview?{...r,id:""}:r)}><DotsThreeVertical size={21}/></button>
 </article>)}</div></div>
 {!rows.length&&<p className="p-5 text-center">No matching candidates.</p>}
 <footer className="flex flex-wrap items-center gap-3 p-4"><span className="mr-auto">Showing {rows.length?(page-1)*size+1:0}–{Math.min(page*size,rows.length)} of {rows.length} candidates</span>
 {selected.length>0&&!preview&&<button className={control} onClick={()=>{const candidate=items.find(r=>r.id===selected[0]);if(candidate)setEditing(candidate)}}>Edit first selected</button>}
 Rows per page<select className={control} value={size} onChange={e=>{setSize(Number(e.target.value));reset()}}>{[5,10,25].map(n=><option key={n}>{n}</option>)}</select>
 <button disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>{Array.from({length:pages},(_,i)=>i+1).filter(n=>n===1||n===pages||Math.abs(page-n)<3).map(n=><button key={n} className={control+(page===n?" !bg-green-700":"")} onClick={()=>setPage(n)}>{n}</button>)}<button disabled={page>=pages} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </section>
 <Link className="text-green-300" href={base+"recruitment/jobs"}>Job Openings</Link>
 </div>
}
