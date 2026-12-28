"use client";
import {useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Database,Stack,UploadSimple,Plus,Trash,Check,Calendar,Wallet,MagnifyingGlass,FloppyDisk,Envelope,Phone,MapPin,CaretLeft,CaretRight} from "@phosphor-icons/react";
import {useHr,control,panel} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {Avatar} from "@/components/ui/avatar";
import {errorMessage} from "@/lib/api";
import {defaults} from "../templates";

type Data=ReturnType<typeof useHr>["data"];
type Member=Data["members"][number];
type Assignment=Data["salaryAssignments"][number];
type Component={name:string;amount:number};
const money=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
const total=(rows:Component[])=>Math.round(rows.reduce((s,r)=>s+r.amount,0)*100)/100;
const initials=(name:string)=>name.split(" ").slice(0,2).map(s=>s[0]).join("").toUpperCase();

export default function AssignSalary(){
 const {data,base,submit}=useHr();
 const [search,setSearch]=useState("");
 const [department,setDepartment]=useState("");
 const [status,setStatus]=useState("Active");
 const [page,setPage]=useState(1);
 const [id,setId]=useState(useSearchParams().get("employee")||"");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [bulk,setBulk]=useState(false);
 const [reset,setReset]=useState(0);
 const members=data.members.filter(m=>(!department||m.department===department)&&(!status||m.status===status)&&[m.name,m.email,m.employeeId].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
 const selected=members.find(m=>m.id===id)||members[0];
 const structures=[...defaults.filter(t=>!data.structures.some(s=>s.id===t.id||s.name===t.name)),...data.structures].filter(t=>t.active);
 async function save(rows:Assignment[]){
   setBusy(true);setMessage("");
   try{await submit({action:"assignSalary",rows});setMessage("Salary assignment saved.");setReset(n=>n+1);setBulk(false)}
   catch(e){setMessage(errorMessage(e))}
   finally{setBusy(false)}
 }
 async function upload(file:File){
   try{
     const xlsx=await import("xlsx");
     const book=xlsx.read(await file.arrayBuffer(),{type:"array",raw:true});
     const rows=xlsx.utils.sheet_to_json<Record<string,string>>(book.Sheets[book.SheetNames[0]]);
     const assignments=rows.map(row=>{
       const m=data.members.find(m=>m.employeeId&&m.employeeId===row.employee_id);
       const structure=structures.find(t=>t.name===row.structure);
       if(!m||!structure)throw Error("Check employee IDs and structure names.");
       return {employee:m.id,structure:structure.id,employment:row.employment,effective:row.effective,earnings:[{name:"Basic Salary",amount:Number(row.gross)}],deductions:[{name:"Deductions",amount:Number(row.deductions)}]};
     });
     await save(assignments);
   }catch(e){setMessage(errorMessage(e))}
 }
 return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
 <header className="flex flex-wrap items-center gap-4"><Database size={60} className="rounded-xl bg-green-950 p-3 text-green-300"/>
 <div className="mr-auto"><h1 className="text-3xl font-bold">Assign Employee Salary</h1><p className="mt-1">Assign or update salary structure, CTC and components for an employee.</p></div>
 <button className={control+" flex gap-3"} onClick={()=>setBulk(!bulk)}><UploadSimple size={20}/>Bulk Assign (CSV)</button>
 <Link className={control+" flex gap-3"} href={base+"payroll/structures"}><Stack size={20}/>Salary Structures</Link></header>
 {bulk&&<section className={panel+" space-y-3 p-4"}><p>CSV columns: employee_id, structure, employment, effective, gross, deductions</p><p>Use YYYY-MM-DD and monthly amounts. Import replaces existing components with the supplied totals.</p><input type="file" accept=".csv" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f&&confirm("Replace salary assignments for employees in this file?"))void upload(f);e.target.value=""}}/></section>}
 {message&&<p role="status" className="text-green-300">{message}</p>}
 <div className="grid gap-4 xl:grid-cols-[minmax(320px,1fr)_2.45fr]">
 <section className={panel+" space-y-4 p-4"}><h2 className="text-xl font-bold">Select Employee</h2><p>Choose an employee to assign salary details.</p>
 <label className={control+" flex items-center gap-3"}><MagnifyingGlass size={20}/><input className="w-full bg-transparent" placeholder="Search by name, ID or email..." value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label>
 <div className="grid grid-cols-2 gap-3"><select aria-label="Department" className={control} value={department} onChange={e=>{setDepartment(e.target.value);setPage(1)}}><option value="">Department: All</option>{[...new Set(data.members.map(m=>m.department).filter(Boolean))].map(d=><option key={d}>{d}</option>)}</select>
 <select aria-label="Status" className={control} value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Status: All</option>{["Active","Pending","Suspended"].map(s=><option key={s} value={s}>Status: {s}</option>)}</select></div>
 <div>{members.slice((page-1)*8,page*8).map(m=><button key={m.id} className={"flex w-full items-center gap-4 border-b border-white/10 p-3 text-left "+(selected?.id===m.id?"rounded-lg border border-green-400 bg-green-950":"")} onClick={()=>{setId(m.id);setMessage("")}}>
 <Avatar size={42} src={m.avatar} className="bg-slate-600">{initials(m.name)}</Avatar><div><b>{m.name}</b><p className="text-xs">{m.employeeId} · {m.title}</p></div>{selected?.id===m.id&&<Check className="ml-auto text-green-300"/>}</button>)}</div>
 <p className="text-center">Showing {members.length?(page-1)*8+1:0}–{Math.min(page*8,members.length)} of {members.length} employees</p>
 <div className="flex flex-wrap justify-center gap-2"><button disabled={page===1} onClick={()=>setPage(page-1)}><CaretLeft/></button>{Array.from({length:Math.ceil(members.length/8)},(_,i)=><button key={i} className={"rounded-lg px-3 py-2 "+(i+1===page?"bg-green-700":"bg-white/5")} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button disabled={page*8>=members.length} onClick={()=>setPage(page+1)}><CaretRight/></button></div>
 </section>
 {selected&&<div className="min-w-0 space-y-4">
 <section className={panel+" flex items-center gap-5 p-5"}><Avatar size={68} src={selected.avatar} className="bg-blue-700 text-2xl">{initials(selected.name)}</Avatar>
 <div><b className="text-xl">{selected.name}</b><span className="ml-4 rounded-full bg-green-950 px-3 py-1 text-xs">{selected.status} Employee</span><p>{selected.employeeId} · {selected.title}</p>
 <div className="mt-2 flex flex-wrap gap-6">{([[Envelope,selected.email],[Phone,selected.phone],[MapPin,selected.location]] as const).map(([Icon,value],i)=>value&&<span key={i}><Icon className="mr-2 inline" size={18}/>{value}</span>)}</div></div></section>
 {selected.status==="Active"?<Editor key={selected.id+":"+reset} member={selected} structures={structures} busy={busy} save={save} cancel={()=>setReset(n=>n+1)}/>:<p>Salary assignments require an active employee.</p>}
 </div>}
 </div></div>
}

function Editor({member,structures,busy,save,cancel}:{member:Member;structures:Data["structures"];busy:boolean;save:(rows:Assignment[])=>Promise<void>;cancel:()=>void}){
 const {data}=useHr();
 const old=data.salaryAssignments.find(a=>a.employee===member.id);
 const [structure,setStructure]=useState(old?.structure||structures.find(t=>t.employees.includes(member.id))?.id||"");
 const [earnings,setEarnings]=useState(old?.earnings??[{name:"Basic Salary",amount:Math.round((member.salary??0)*100/12)/100},...["House Rent Allowance (HRA)","Conveyance Allowance","Medical Allowance"].map(name=>({name,amount:0}))]);
 const [deductions,setDeductions]=useState(old?.deductions??[{name:"Provident Fund (PF)",amount:member.deduction??0},{name:"Professional Tax",amount:0},{name:"Income Tax (TDS)",amount:0}]);
 const gross=total(earnings),tax=total(deductions);
 return <form className={panel+" space-y-4 p-4"} action={f=>save([{employee:member.id,structure,employment:String(f.get("employment")),effective:String(f.get("effective")),earnings,deductions}])}>
 <div><h2 className="text-xl font-bold">Salary Assignment</h2>Define the salary structure and components for the employee.</div>
 <div className="grid gap-4 md:grid-cols-3">
 <label>Salary Structure *<select required className={control+" mt-1 block w-full"} value={structure} onChange={e=>setStructure(e.target.value)}><option value="">Select structure</option>{structures.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
 <label>Employment Type *<select name="employment" className={control+" mt-1 block w-full"} defaultValue={old?.employment||member.employment||"Full Time"}>{[...new Set([member.employment,"Full Time","Part Time","Contract","Intern"].filter(Boolean))].map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Effective From *<input name="effective" required type="date" max={data.today} defaultValue={old?.effective||data.today} className={control+" mt-1 block w-full"}/></label></div>
 <div className="grid gap-4 md:grid-cols-3">{([[Database,"Annual CTC",gross*12,"bg-green-950/60"],[Calendar,"Monthly Gross",gross,"bg-blue-950/50"],[Wallet,"Monthly Take Home (Est.)",gross-tax,"bg-purple-950/50"]] as const).map(([Icon,label,n,color])=><div key={label} className={panel+" flex items-center gap-4 p-4 "+color}><Icon size={48} className="rounded-xl bg-white/10 p-2"/><div>{label}<p className="text-2xl font-bold">{money(n)}</p></div></div>)}</div>
 <div className="grid gap-4 2xl:grid-cols-2">{([[earnings,setEarnings],[deductions,setDeductions]] as const).map(([items,set],i)=><section className={panel+" min-w-0 p-3"} key={i}>
 <button type="button" className={primary+" float-right text-xs"} onClick={()=>set([...items,{name:"",amount:0}])}><Plus/>Add {i?"Deduction":"Allowance"}</button>
 <h3 className="text-lg font-bold">{i?"Deductions":"Salary Components"}</h3><p className="mb-3 text-xs">{i?"Define statutory and other deductions.":"Define earnings (allowances) for this employee."}</p>
 <div className="grid grid-cols-[1.6fr_.7fr_1fr_20px] gap-2 border-y border-white/10 py-2 text-xs"><b>Component</b><b>Type</b><b>Amount (Monthly)</b></div>
 {items.map((row,j)=><div key={j} className="grid grid-cols-[1.6fr_.7fr_1fr_20px] items-center gap-2 border-b border-white/10 py-2 text-xs">
 <input className="min-w-0 bg-transparent" required aria-label="Component" value={row.name} readOnly={!i&&!j} onChange={e=>set(items.map((r,k)=>k===j?{...r,name:e.target.value}:r))}/>
 <span className={"rounded-full px-2 py-1 text-center "+(i?"bg-blue-900":"bg-green-900")}>{i?"Statutory":"Fixed"}</span>
 <input className="min-w-0 bg-transparent text-right" aria-label={row.name+" monthly amount"} type="number" required min="0" step=".01" value={row.amount} onChange={e=>set(items.map((r,k)=>k===j?{...r,amount:Number(e.target.value)}:r))}/>
 {(i||j>0)&&<button type="button" aria-label={"Remove "+row.name} onClick={()=>set(items.filter((_,k)=>j!==k))}><Trash size={17}/></button>}</div>)}</section>)}</div>
 <div className="rounded-xl border border-green-500 bg-green-950/60 p-4"><b>Monthly Salary Summary</b><p>Gross {money(gross)}　−　 Deductions {money(tax)}　=　Net Pay {money(gross-tax)}</p></div>
 <div className="flex justify-end gap-4"><button type="button" className={control} onClick={cancel}>Cancel</button><button disabled={busy||gross<=0||tax>gross} className={primary}><FloppyDisk size={20}/>Save Salary Assignment</button></div>
 </form>
}
