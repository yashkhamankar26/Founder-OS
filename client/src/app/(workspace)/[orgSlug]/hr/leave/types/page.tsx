"use client";

import {useState} from "react";
import {Umbrella,Stack,Users,Prohibit,PlusCircle,Calendar,FirstAid,Coffee,User,Pencil,Trash,MagnifyingGlass,Funnel} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

type LeaveType=ReturnType<typeof useHr>["data"]["leaveTypes"][number];
const empty:LeaveType={name:"",description:"",paid:true,days:0,carry:0,expiry:0,active:true};
const icons:Record<string,typeof Calendar>={"Annual Leave":Calendar,"Sick Leave":FirstAid,"Casual Leave":Coffee,"Maternity Leave":User,"Unpaid Leave":Prohibit};

export default function LeaveTypes(){
  const {data,submit}=useHr();
  const [search,setSearch]=useState("");
  const [status,setStatus]=useState("");
  const [editing,setEditing]=useState<LeaveType>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const items=data.leaveTypes??[];
  const members=data.members.filter(m=>m.status==="Active");
  const rows=items.filter(t=>(!status||t.active===(status==="Active"))&&(t.name+" "+t.description).toLowerCase().includes(search.trim().toLowerCase()));
  const cards=[
    [Stack,"Total Leave Types",items.length,"bg-green-950 text-green-400"],
    [Users,"Paid Leave Types",items.filter(t=>t.paid).length,"bg-green-950 text-green-400"],
    [Prohibit,"Unpaid Leave Types",items.filter(t=>!t.paid).length,"bg-yellow-950 text-yellow-300"],
    [Users,"Employees Covered",items.some(t=>t.active)?members.length:0,"bg-cyan-950 text-cyan-300"]
  ] as const;
  async function save(value:LeaveType|null,previous?:string){
    if(busy)return;
    setBusy(true);
    setError("");
    try{await submit({action:"leaveType",previous,value});setEditing(undefined);}
    catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  function edit(t:LeaveType){
    setError("");
    setEditing(t);
  }
  return <div className="space-y-6 text-white [color-scheme:dark]">
    <header className="flex flex-wrap items-center gap-5">
      <Umbrella size={56} className="rounded-xl bg-[#0b3924] p-3 text-green-300"/>
      <div className="mr-auto"><h1 className="text-3xl font-bold">Leave Types</h1><p>Define and manage different types of leave for your organization.</p></div>
      <button className={primary} onClick={()=>edit(empty)}><PlusCircle size={20}/>Add Leave Type</button>
    </header>
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([Icon,label,n,color])=><div key={label} className={panel+" flex items-center gap-6 p-5"}>
        <Icon size={60} className={"rounded-xl p-3 "+color}/><div>{label}<p className="mt-1 text-3xl font-bold">{n}</p></div>
      </div>)}
    </div>
    {editing&&<form key={editing.name} className={panel+" grid gap-4 p-5 sm:grid-cols-2"} action={form=>{
      const number=(key:string)=>form.get(key)===""?null:Number(form.get(key));
      return save({...editing,name:String(form.get("name")),description:String(form.get("description")),paid:form.get("paid")==="Paid",days:number("days"),carry:number("carry"),expiry:Number(form.get("expiry"))},editing.name||undefined);
    }}>
      <h2 className="text-xl font-bold sm:col-span-2">{editing.name?"Edit":"Add"} Leave Type</h2>
      <label className="grid gap-2">Leave Type<input required maxLength={120} name="name" className={control} defaultValue={editing.name}/></label>
      <label className="grid gap-2">Paid / Unpaid<select name="paid" className={control} defaultValue={editing.paid?"Paid":"Unpaid"}><option>Paid</option><option>Unpaid</option></select></label>
      <label className="grid gap-2 sm:col-span-2">Description<input name="description" maxLength={120} defaultValue={editing.description} className={control}/></label>
      {([["days","Annual Allowance","As per request",editing.days],["carry","Carry Forward","Not applicable",editing.carry],["expiry","Expiry (months)","No expiry",editing.expiry]] as const).map(([key,label,placeholder,n])=>
        <label key={key} className="grid gap-2">{label}<input type="number" name={key} min={0} max={key==="expiry"?120:366} placeholder={placeholder} defaultValue={n??""} className={control}/></label>)}
      <div className="flex items-end justify-end gap-3"><button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button className={primary} disabled={busy}>Save Leave Type</button></div>
    </form>}
    {error&&<p role="alert" className="text-red-300">{error}</p>}
    <section className={panel+" p-3"}>
      <header className="flex flex-wrap items-center gap-5 px-2 py-4">
        <div className="mr-auto"><h2 className="text-2xl font-bold">Leave Types ({rows.length})</h2><p className="text-sm">Manage leave categories, allowances and rules for employees.</p></div>
        <label className={control+" flex items-center gap-3"}><MagnifyingGlass size={20}/><input className="w-60 bg-transparent" placeholder="Search leave types..." value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <label className={control+" flex items-center gap-3"}><Funnel size={18}/><select aria-label="Status" className="bg-transparent" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All Status</option><option>Active</option><option>Inactive</option></select></label>
      </header>
      <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left [&_td]:px-4 [&_td]:py-4">
        <thead className="bg-white/5 text-sm"><tr>{["Leave Type","Paid / Unpaid","Annual Allowance","Carry Forward","Employee Count","Status","Actions"].map(t=><th key={t} className="p-4">{t}</th>)}</tr></thead>
        <tbody>{rows.map(t=>{
          const Icon=icons[t.name]||Umbrella;
          const limited=["Maternity Leave","Unpaid Leave"].includes(t.name);
          const count=limited?new Set(data.records.filter(r=>r.kind==="leave"&&r.leaveType===t.name&&members.some(m=>m.id===r.employee)).map(r=>r.employee)).size:members.length;
          return <tr key={t.name} className="border-y border-white/10">
            <td><div className="flex items-center gap-4"><Icon size={44} className={"rounded-xl p-2 "+(t.paid?"bg-green-950 text-green-400":"bg-white/10")}/><div><b className="text-lg">{t.name}</b><p className="text-sm text-white/80">{t.description}</p></div></div></td>
            <td><span className={"rounded-full border px-3 py-1 text-sm "+(t.paid?"border-green-600 bg-green-950":"border-yellow-700 bg-yellow-950")}>{t.paid?"Paid":"Unpaid"}</span></td>
            <td>{t.days===null?"As per request":t.days===182?"182 days (26 weeks)":t.days+" days / year"}</td>
            <td>{t.carry===null?"Not applicable":t.carry?"Up to "+t.carry+" days":"Not allowed"}{t.carry&&t.expiry?<p className="text-sm">(expires in {t.expiry} months)</p>:null}</td>
            <td title={limited?"Employees with recorded requests":"Active employees"}><User className="mr-3 inline" size={20}/>{count}</td>
            <td><button role="switch" aria-checked={t.active} aria-label={t.name+" status"} disabled={busy} className="flex items-center gap-3" onClick={()=>void save({...t,active:!t.active},t.name)}>
              <span className={"flex w-11 rounded-full p-1 "+(t.active?"justify-end bg-green-600":"bg-white/20")}><span className="size-4 rounded-full bg-white"/></span>{t.active?"Active":"Inactive"}</button></td>
            <td><div className="flex gap-3"><button aria-label={"Edit "+t.name} className={control} onClick={()=>edit(t)}><Pencil size={20}/></button>
              <button aria-label={"Delete "+t.name} disabled={busy} className={control+" !border-red-900 !bg-red-950/40 text-red-400"} onClick={()=>{if(window.confirm("Delete "+t.name+"?"))void save(null,t.name)}}><Trash size={20}/></button></div></td>
          </tr>;
        })}</tbody>
      </table></div>
      {!rows.length&&<p className="p-6 text-center">No leave types found.</p>}
    </section>
  </div>;
}
