"use client";
import {useState} from "react";
import {Stack,CheckCircle,Users,Buildings,Plus,MagnifyingGlass,GridFour,Table,DownloadSimple,Calendar,Pencil,Copy,DotsThreeVertical,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

type Structure=ReturnType<typeof useHr>["data"]["structures"][number];
import {defaults} from "../templates";
const colors=["bg-purple-950 text-purple-300","bg-green-950 text-green-300","bg-blue-950 text-cyan-300","bg-yellow-950 text-yellow-300","bg-purple-950 text-purple-300","bg-white/10"];
export default function SalaryStructures(){
 const {data,submit}=useHr();
 const [search,setSearch]=useState("");
 const [department,setDepartment]=useState("");
 const [status,setStatus]=useState("");
 const [grid,setGrid]=useState(false);
 const [page,setPage]=useState(1);
 const [size,setSize]=useState(10);
 const [sort,setSort]=useState(0);
 const [selected,setSelected]=useState<string[]>([]);
 const [editing,setEditing]=useState<Structure>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const members=data.members.filter(m=>m.status==="Active");
 const items=[...defaults.filter(t=>!data.structures.some(s=>s.id===t.id||s.name===t.name)),...data.structures].map(t=>({...t,employees:[...new Set([...t.employees,...data.salaryAssignments.filter(a=>a.structure===t.id).map(a=>a.employee)])]}));
 const assigned=members.filter(m=>items.some(t=>t.employees.includes(m.id)));
 const departments=[...new Set(members.map(m=>m.department).filter(Boolean))];
 const average=assigned.length?assigned.reduce((sum,m)=>sum+(m.salary??0),0)/assigned.length:0;
 const cards=[[Stack,"Total Structures",items.length],[CheckCircle,"Active Structures",items.filter(t=>t.active).length],[Users,"Employees Assigned",assigned.length],[Buildings,"Departments Covered",new Set(assigned.map(m=>m.department).filter(Boolean)).size],[Stack,"Avg. CTC (Annual)","₹"+average.toLocaleString("en-IN",{maximumFractionDigits:0})]] as const;
 const rows=items.filter(t=>(t.name+" "+t.description).toLowerCase().includes(search.toLowerCase())&&(!status||t.active===(status==="Active"))&&(!department||members.some(m=>m.department===department&&t.employees.includes(m.id))));
 if(sort)rows.sort((a,b)=>Math.sign(sort)*([a.name.localeCompare(b.name),0,a.components.length-b.components.length,a.employees.length-b.employees.length,Number(a.active)-Number(b.active)][Math.abs(sort)-1]));
 const shown=rows.slice((page-1)*size,page*size);
 async function save(t:Structure){
   const {id,...value}=t;
   setBusy(true);setError("");
   try{await submit({action:"structure",id:id||undefined,value});setEditing(undefined);setSelected([])}
   catch(e){setError(errorMessage(e))}
   finally{setBusy(false)}
 }
 function edit(t:Structure){setEditing(t);setError("");window.scrollTo(0,0)}
 function download(){
   const checked=rows.filter(t=>selected.includes(t.name));
   const csv=[["Structure Name","Pay Frequency","Components","Employees Assigned","Status"],...(checked.length?checked:rows).map(t=>[t.name,"Monthly",t.components.join(", "),t.employees.length,t.active?"Active":"Inactive"])].map(row=>row.map(v=>'"'+String(v).replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="salary-structures.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 const columns="grid grid-cols-[32px_2fr_1fr_1.65fr_1.15fr_.8fr_110px] items-center gap-4 px-5 py-3";
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-5"><Stack size={64} className="rounded-xl bg-green-950 p-3 text-green-300"/>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Salary Structures</h1><p className="text-base">Create and manage salary structures (CTC, components, and rules) for your organization.</p></div>
 <button className={primary} onClick={()=>edit({id:"",name:"",description:"",components:["Basic"],active:true,employees:[]})}><Plus size={20}/>Create Structure</button></header>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([Icon,label,value],i)=><div key={label} className={panel+" flex items-center gap-4 p-4"}>
 <Icon size={54} className={"rounded-xl p-3 "+(i<2?colors[1]:i===4?colors[3]:colors[2])}/><div>{label}<p className="text-2xl font-bold">{value}</p></div></div>)}</div>
 {editing&&<form key={editing.name} className={panel+" grid gap-4 p-5 sm:grid-cols-2"} action={f=>save({...editing,name:String(f.get("name")),description:String(f.get("description")),components:String(f.get("components")).split(",").map(v=>v.trim()).filter(Boolean),employees:f.getAll("employees").map(String),active:f.has("active")})}>
 <label>Structure Name<input required name="name" defaultValue={editing.name} className={control+" block w-full"}/></label>
 <label>Description<input name="description" defaultValue={editing.description} className={control+" block w-full"}/></label>
 <label className="sm:col-span-2">Components (comma separated)<input required name="components" defaultValue={editing.components.join(", ")} className={control+" block w-full"}/></label>
 <label><input type="checkbox" name="active" defaultChecked={editing.active}/> Active</label>
 <fieldset className="sm:col-span-2"><legend className="mb-2 font-bold">Employees Assigned</legend><div className="grid gap-2 sm:grid-cols-3">{members.map(m=><label key={m.id}><input type="checkbox" name="employees" value={m.id} defaultChecked={editing.employees.includes(m.id)}/> {m.name}</label>)}</div></fieldset>
 <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button disabled={busy} className={primary}>Save Structure</button></div></form>}
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="flex flex-wrap gap-5"><label className={control+" flex min-w-60 flex-[2] items-center gap-3"}><MagnifyingGlass size={21}/><input className="w-full bg-transparent" placeholder="Search salary structures..." value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label>
 <select className={control+" flex-1"} aria-label="Department" value={department} onChange={e=>{setDepartment(e.target.value);setPage(1)}}><option value="">Department: All</option>{departments.map(d=><option key={d}>{d}</option>)}</select>
 <select className={control+" flex-1"} aria-label="Status" value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Status: All</option><option>Active</option><option>Inactive</option></select>
 <div className="flex rounded-lg border border-white/15">{[Table,GridFour].map((Icon,i)=><button key={i} aria-label={i?"Grid":"Table"} className={"px-4 "+(grid===!!i?"bg-white/10":"")} onClick={()=>setGrid(!!i)}><Icon size={20}/></button>)}</div>
 <button className={control+" flex items-center gap-2"} onClick={download}><DownloadSimple size={20}/>Export</button></div>
 <section className={panel+" overflow-x-auto"}><div className={grid?"grid gap-4 p-4 lg:grid-cols-2":"min-w-[1040px]"}>
 {!grid&&<div className={columns+" font-semibold"}><input type="checkbox" aria-label="Select all" checked={!!shown.length&&shown.every(t=>selected.includes(t.name))} onChange={e=>setSelected(e.target.checked?shown.map(t=>t.name):[])}/>
 {["Structure Name","Pay Frequency","Components","Employees Assigned","Status","Actions"].map((t,i)=>i===5||i===1?<span key={t}>{t}</span>:<button key={t} className="text-left" onClick={()=>setSort(sort===i+1?-i-1:i+1)}>{t} ↕</button>)}</div>}
 {shown.map(t=><article key={t.name} className={grid?panel+" grid grid-cols-2 gap-4 p-4":columns+" border-t border-white/10"}>
 <input type="checkbox" aria-label={t.name} checked={selected.includes(t.name)} onChange={e=>setSelected(e.target.checked?[...selected,t.name]:selected.filter(n=>n!==t.name))}/>
 <div className="flex items-center gap-4"><Stack size={42} className={"shrink-0 rounded-xl p-2 "+colors[items.indexOf(t)%6]}/><div><b className="text-base">{t.name}</b><p className="text-xs">{t.description}</p></div></div>
 <div><Calendar className="mr-3 inline" size={20}/>Monthly</div>
 <div><b>{t.components.length} Components</b><p className="max-w-56 truncate text-xs">{t.components.join(", ")}</p></div>
 <div><Users className="mr-4 inline" size={21}/>{t.employees.length}</div>
 <div><span className={"rounded-full px-3 py-1 "+(t.active?"bg-green-950 text-green-300":"bg-white/10")}>● {t.active?"Active":"Inactive"}</span></div>
 <div className="flex gap-5"><button aria-label={"Edit "+t.name} onClick={()=>edit(t)}><Pencil size={20}/></button><button aria-label={"Duplicate "+t.name} onClick={()=>edit({...t,id:"",name:t.name+" Copy",employees:[]})}><Copy size={20}/></button><button aria-label={t.active?"Deactivate":"Activate"} title={t.active?"Deactivate":"Activate"} disabled={busy} onClick={()=>void save({...t,active:!t.active})}><DotsThreeVertical size={22}/></button></div>
 </article>)}</div>
 <footer className="flex flex-wrap items-center gap-3 border-t border-white/10 p-4"><span className="mr-auto">Showing {rows.length?(page-1)*size+1:0} – {Math.min(page*size,rows.length)} of {rows.length} salary structures</span>
 Rows per page<select className={control} value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}}>{[5,10,25].map(n=><option key={n}>{n}</option>)}</select>
 <button disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button><b className="rounded bg-green-700 px-3 py-2">{page}</b><button disabled={page*size>=rows.length} onClick={()=>setPage(page+1)}><CaretRight/></button></footer>
 </section></div>
}
