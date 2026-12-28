"use client";
import {useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {FileText,Hourglass,CheckCircle,X,Calendar,Plus,DownloadSimple,MagnifyingGlass,Eye,Pencil,DotsThree,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {Avatar} from "@/components/ui/avatar";
import {errorMessage} from "@/lib/api";

const types=["Resignation","End of Contract","Retirement","Other"];
const statuses=["Pending","Approved","Rejected"];
const colors:Record<string,string>={Resignation:"bg-purple-950 text-purple-300","End of Contract":"bg-blue-950 text-blue-300",Retirement:"bg-red-950 text-red-300",Pending:"bg-yellow-950 text-yellow-300",Approved:"bg-green-950 text-green-300",Rejected:"bg-red-950 text-red-300"};
const sample=[
 ["Aditi Patil","0142","Design",0,20,"2027-01-20",0],
 ["Rahul Kale","0109","Engineering",0,18,"2027-01-18",1],
 ["Sneha More","0158","Finance",1,15,"2026-12-31",1],
 ["Vinay Shinde","0117","Marketing",0,14,"2027-01-10",0],
 ["Pooja Nair","0136","HR",2,10,"2027-02-28",1],
 ["Aman Kothari","0122","Sales",0,8,"2026-12-31",2],
 ["Dipak Pawar","0131","Engineering",0,5,"2027-01-05",0]
] as const;
const blank={id:"",employee:"",name:"",code:"",department:"",avatar:undefined as string|undefined,exitType:types[0],requested:"",day:"",status:"Pending",detail:"",closed:false};
const examples=sample.map(([name,code,department,type,day,last,status],i)=>({...blank,id:String(i),name,code:"EMP-"+code,department,exitType:types[type],requested:"2026-12-"+String(day).padStart(2,"0"),day:last,status:statuses[status]}));
type Request=typeof blank;
const date=(d:string)=>new Date(d).toLocaleDateString("en-US",{month:"short",day:"2-digit",year:"numeric",timeZone:"UTC"});
export default function ExitRequests(){
 const {data,base,submit}=useHr();
 const saved=data.records.filter(r=>r.kind==="onboarding"&&r.exit).map(r=>{
   const m=data.members.find(m=>m.id===r.employee);
   return {...blank,id:r.id,employee:r.employee||"",name:m?.name||"Employee",code:m?.employeeId||"",department:m?.department||"",avatar:m?.avatar,exitType:r.exitType||"Other",requested:r.requested||(r.startedAt||r.at||r.day).slice(0,10),day:r.day,status:r.status==="Closed"?"Approved":r.status,detail:r.detail,closed:r.status==="Closed"};
 });
 const id=useSearchParams().get("id");
 const [preview,setPreview]=useState(false);
 const [query,setQuery]=useState("");
 const [department,setDepartment]=useState("");
 const [type,setType]=useState("");
 const [status,setStatus]=useState("");
 const [requested,setRequested]=useState("");
 const [sort,setSort]=useState("requested");
 const [desc,setDesc]=useState(true);
 const [page,setPage]=useState(1);
 const [size,setSize]=useState(10);
 const [selected,setSelected]=useState<string[]>([]);
 const [editing,setEditing]=useState<Request>();
 const [detail,setDetail]=useState<Request|undefined>(()=>saved.find(r=>r.id===id));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const items=preview?examples:saved;
 const rows=items.filter(r=>(!department||r.department===department)&&(!type||r.exitType===type)&&(!status||r.status===status)&&(!requested||r.requested===requested)&&(r.name+" "+r.code).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>(desc?-1:1)*(sort==="day"?a.day.localeCompare(b.day):a.requested.localeCompare(b.requested)));
 const shown=rows.slice((page-1)*size,page*size);
 const pages=Math.ceil(rows.length/size);
 const counts=preview?[12,4,6,1,3]:[items.length,...statuses.map(s=>items.filter(r=>r.status===s).length),items.filter(r=>r.status==="Approved"&&r.day.startsWith(data.today.slice(0,7))).length];
 const cards=[[FileText,"Total Requests","↑ +20%","text-green-300 bg-green-950"],[Hourglass,"Pending Approval","↑ +33%","text-yellow-300 bg-yellow-950"],[CheckCircle,"Approved","↑ +50%","text-green-300 bg-green-950"],[X,"Rejected","↓ −50%","text-red-300 bg-red-950"],[Calendar,"Exits This Month","↑ +200%","text-purple-300 bg-purple-950"]] as const;
 function reset(){setPage(1);setSelected([])}
 function clear(){reset();setQuery("");setDepartment("");setType("");setStatus("");setRequested("");setDetail(undefined);setEditing(undefined)}
 async function save(r:Request){
   setBusy(true);setError("");
   const {id,employee,requested,day,exitType,detail,status}=r;
   try{await submit({action:"exitRequest",id:id||undefined,employee,requested,day,exitType,detail,status});setPreview(false);clear()}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 function download(){
   const checked=rows.filter(r=>selected.includes(r.id));
   const csv=[["Employee","Employee ID","Department","Exit Type","Requested Date","Last Working Day","Status"],...(checked.length?checked:rows).map(r=>[r.name,r.code,r.department,r.exitType,r.requested,r.day,r.status])].map(row=>row.map(v=>'"'+v.replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=preview?"reference-exits.csv":"exit-requests.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-4"><div className="mr-auto"><h1 className="text-3xl font-bold">Exit Requests</h1><p className="mt-1 text-base">Manage employee resignation, retirement and other exit requests.</p></div>
 <button className={control} onClick={()=>{setPreview(!preview);clear()}}>{preview?"Reference preview · View workspace":"View reference preview"}</button>
 <button className={control+" flex items-center gap-2"} onClick={download}><DownloadSimple size={20}/>Export</button>
 <button className={primary} onClick={()=>{setEditing({...blank,requested:data.today,day:data.today});setDetail(undefined);setError("")}}><Plus size={20}/>Add Exit Request</button></header>
 {editing&&<form key={editing.id} className={panel+" grid gap-4 p-5 sm:grid-cols-3"} action={f=>save({...editing,employee:String(f.get("employee")),requested:String(f.get("requested")),day:String(f.get("day")),exitType:String(f.get("exitType")),detail:String(f.get("detail"))})}>
 <label>Employee<select className={control+" block w-full"} required name="employee" defaultValue={editing.employee}><option value="">Select employee</option>{data.members.filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
 <label>Exit Type<select className={control+" block w-full"} name="exitType" defaultValue={editing.exitType}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Requested Date<input type="date" required name="requested" max={data.today} defaultValue={editing.requested} className={control+" block w-full"}/></label>
 <label>Last Working Day<input type="date" required name="day" defaultValue={editing.day} className={control+" block w-full"}/></label>
 <label className="sm:col-span-2">Details<input className={control+" block w-full"} name="detail" required maxLength={200} defaultValue={editing.detail}/></label>
 <div className="flex justify-end gap-3 sm:col-span-3"><button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button className={primary} disabled={busy}>Save Exit Request</button></div></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([Icon,label,change,color],i)=><section key={label} className={panel+" flex items-start gap-4 p-5"}>
 <Icon size={52} className={"shrink-0 rounded-2xl p-3 "+color}/><div>{label}<p className="my-1 text-3xl font-bold">{counts[i]}</p>
 {preview&&<p className="text-xs"><span className={i===3?"text-red-300":"text-green-300"}>{change}</span> vs last {i===4?"month":"30 days"}</p>}</div></section>)}</div>
 <section className={panel+" overflow-hidden"}>
 <div className="flex flex-wrap items-center gap-4 p-4"><label className={control+" flex min-w-64 flex-[2] gap-2"}><MagnifyingGlass size={20}/><input className="w-full bg-transparent" placeholder="Search by employee name or ID..." value={query} onChange={e=>{setQuery(e.target.value);reset()}}/></label>
 {([["Department",department,setDepartment,items.map(r=>r.department)],["Exit Type",type,setType,types],["Status",status,setStatus,statuses]] as const).map(([label,value,set,options])=><select key={label} aria-label={label} className={control+" flex-1"} value={value} onChange={e=>{set(e.target.value);reset()}}><option value="">{label}</option>{[...new Set(options.filter(Boolean))].map(o=><option key={o}>{o}</option>)}</select>)}
 <input aria-label="Requested Date" title="Requested Date" type="date" className={control} value={requested} onChange={e=>{setRequested(e.target.value);reset()}}/></div>
 <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left [&_td]:px-4 [&_td]:py-2 [&_th]:p-4">
 <thead className="bg-white/5"><tr><th><input type="checkbox" aria-label="Select all" checked={!!shown.length&&shown.every(r=>selected.includes(r.id))} onChange={e=>setSelected(e.target.checked?shown.map(r=>r.id):[])}/></th>
 {["Employee","Department","Exit Type","Requested Date","Last Working Day","Status","Actions"].map((label,i)=>{
 const key=i===3?"requested":"day";
 return <th key={label}>{i===3||i===4?<button onClick={()=>{setDesc(sort===key?!desc:false);setSort(key);reset()}}>{label} ↕</button>:label}</th>})}</tr></thead>
 <tbody>{shown.map(r=><tr key={r.id} className="border-b border-white/10">
 <td><input type="checkbox" aria-label={r.name} checked={selected.includes(r.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.id]:selected.filter(id=>id!==r.id))}/></td>
 <td><div className="flex items-center gap-4"><Avatar size={40} src={r.avatar} className="bg-blue-950">{r.name.split(" ").map(n=>n[0]).join("")}</Avatar><div><b>{r.name}</b><p className="text-xs text-white/70">{r.code}</p></div></div></td>
 <td>{r.department}</td><td><span className={"rounded-full px-3 py-1 "+(colors[r.exitType]||"bg-white/10")}>{r.exitType}</span></td><td>{date(r.requested)}</td><td>{date(r.day)}</td>
 <td><span className={"rounded-full px-3 py-1 "+colors[r.status]}>● {r.status}</span></td>
 <td><div className="flex items-center gap-4"><button aria-label={"View "+r.name} onClick={()=>setDetail(r)}><Eye size={20}/></button><button aria-label={"Edit "+r.name} disabled={preview||r.closed} onClick={()=>setEditing(r)}><Pencil size={19}/></button><button aria-label="More actions" onClick={()=>setDetail(r)}><DotsThree size={21}/></button></div></td>
 </tr>)}</tbody></table></div>
 {!rows.length&&<p className="p-6 text-center">No exit requests found.</p>}
 <footer className="flex flex-wrap items-center gap-4 p-4"><span className="mr-auto">Showing {rows.length?(page-1)*size+1:0}–{Math.min(page*size,rows.length)} of {rows.length} requests</span>
 <select aria-label="Rows per page" className={control} value={size} onChange={e=>{setSize(Number(e.target.value));reset()}}>{[5,10,25].map(n=><option key={n} value={n}>{n} per page</option>)}</select>
 <button disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>{Array.from({length:pages},(_,i)=><button key={i} className={"rounded-lg px-3 py-2 "+(page===i+1?"bg-green-700":"")} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button disabled={page>=pages} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </section>
 {detail&&<div className="fixed inset-0 z-[90] grid place-items-center bg-black/70"><section role="dialog" aria-label="Exit request" className={panel+" w-[min(470px,90vw)] space-y-4 p-6"}>
 <button className="float-right" onClick={()=>setDetail(undefined)}>Close</button><h2 className="text-xl font-bold">{detail.name}</h2><p>{detail.exitType} · {detail.status}</p><p>Requested {date(detail.requested)}</p><p>Last working day {date(detail.day)}</p><p>{detail.detail}</p>
 {error&&<p role="alert">{error}</p>}
 {!preview&&detail.status==="Pending"&&<div className="flex gap-3"><button disabled={busy} className={primary} onClick={()=>save({...detail,status:"Approved"})}>Approve</button><button disabled={busy} className={control} onClick={()=>save({...detail,status:"Rejected"})}>Reject</button></div>}
 {!preview&&detail.status==="Approved"&&<Link className="text-green-300" href={base+"onboarding/checklist?id="+detail.id}>Offboarding Checklist</Link>}</section></div>}
 </div>
}
