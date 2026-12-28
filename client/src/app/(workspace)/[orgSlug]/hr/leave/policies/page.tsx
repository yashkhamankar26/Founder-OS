"use client";

import {useState} from "react";
import Link from "next/link";
import {ArrowLeft,Plus,Calendar,Users,Stack,Hourglass,Laptop,Crown,Eye,Pencil,DotsThreeVertical,List,GridFour,MagnifyingGlass} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {getWorkspace} from "@/lib/workspace-state";
import {errorMessage} from "@/lib/api";

type Policy=ReturnType<typeof useHr>["data"]["policies"][number];
const icons:Record<string,typeof Users>={standard:Users,probation:Hourglass,remote:Laptop,manager:Crown};
const date=(day:string)=>new Date(day).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const iconStyle="rounded-xl bg-[#0b3924] p-3 text-green-300";
export default function LeavePolicies(){
  const {data,base,submit}=useHr();
  const [location,setLocation]=useState("");
  const [search,setSearch]=useState("");
  const [grid,setGrid]=useState(false);
  const [sort,setSort]=useState("");
  const [editing,setEditing]=useState<Policy>();
  const [detail,setDetail]=useState<Policy>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const employees=data.members.filter(m=>m.status==="Active"&&(!location||m.location===location));
  const locations=[...new Set(data.members.map(m=>m.location).filter(Boolean))];
  const policies=(data.policies??[]).filter(p=>!location||!p.location||p.location===location);
  const active=policies.filter(p=>p.active&&p.effective<=data.today);
  const covered=employees.filter(m=>active.some(p=>!p.location||p.location===m.location));
  const average=covered.reduce((sum,m)=>sum+((data.allocations??[]).find(a=>a.employee===m.id&&a.year===data.today.slice(0,4))?.days[0]??m.leave??0),0);
  const cards=[
    [Calendar,"Total Policies",policies.length,"Active: "+policies.filter(p=>p.active).length],
    [Users,"Employee Coverage",covered.length,(employees.length?Math.round(covered.length*100/employees.length):0)+"%"],
    [Calendar,"Leave Types",data.leaveTypes?.filter(t=>t.active).length??0,"Across Policies"],
    [Stack,"Avg. Annual Leave",covered.length?Number((average/covered.length).toFixed(1))+" days":"—","Per Employee"]
  ] as const;
  const rows=policies.filter(p=>(p.name+" "+p.description).toLowerCase().includes(search.trim().toLowerCase()));
  if(sort)rows.sort((a,b)=>(sort.startsWith("status")?Number(b.active)-Number(a.active):a.name.localeCompare(b.name))*(sort.endsWith("-")?-1:1));
  function edit(p:Policy){
    setDetail(undefined);
    setError("");
    setEditing(p);
  }
  async function save(p:Policy){
    const {id,...value}=p;
    setBusy(true);
    setError("");
    try{await submit({action:"leavePolicy",id:id||undefined,value});setEditing(undefined);setDetail(undefined);}
    catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  function fields(p:Policy){
    return <>
      <div>CL: {p.cl} days<br/>SL: {p.sl} days<br/>EL: {p.el?p.el+" days":"–"}</div>
      <div>Monthly<p className="text-white/75">({p.accrual})</p></div>
      <div>{p.carry?<>Up to {p.carry} days<p className="text-white/75">(Annual)</p></>:"Not Allowed"}</div>
      <div>{p.workflow}</div><div>{date(p.effective)}</div>
      <div><span className={"rounded-full px-3 py-1 text-xs "+(p.active?"bg-green-950 text-green-300":"bg-white/10")}>● {p.active?"Active":"Inactive"}</span></div>
    </>;
  }
  const columns="grid grid-cols-[2fr_1.1fr_1.1fr_1fr_1.2fr_.85fr_.8fr_130px] items-center gap-3 px-4 py-3";
  return <div className="space-y-6 text-sm text-white [color-scheme:dark]">
    <header className="flex items-center gap-6">
      <Link href={base+"leave"} aria-label="Back to leave overview" className={control}><ArrowLeft size={24}/></Link>
      <div><h1 className="text-3xl font-bold">Leave Policies</h1><p className="mt-1">Define and manage leave policies for different employee groups.</p></div>
    </header>
    <div className="flex flex-wrap items-end gap-6">
      <label className="grid w-96 max-w-full gap-1">Organization<select className={control}><option>{getWorkspace()?.name}</option></select></label>
      <label className="grid w-80 max-w-full gap-1">Location<select className={control} value={location} onChange={e=>setLocation(e.target.value)}><option value="">All Locations</option>{locations.map(l=><option key={l}>{l}</option>)}</select></label>
      <button className={primary+" ml-auto"} onClick={()=>edit({id:"",name:"",description:"",location,cl:0,sl:0,el:0,carry:0,accrual:"Pro-rated",workflow:"Reporting Manager → HR",effective:data.today,active:true})}><Plus size={20}/>Create Leave Policy</button>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,label,value,hint])=><div key={label} className={panel+" flex items-center gap-4 p-4"}>
      <Icon size={50} className={iconStyle}/><div className="flex-1">{label}<div className="mt-1 flex flex-wrap items-center justify-between gap-2"><b className="text-2xl">{value}</b><span className="rounded-full bg-green-950 px-3 py-1 text-xs">{hint}</span></div></div>
    </div>)}</div>
    {editing&&<form key={editing.id} className={panel+" grid gap-4 p-5 sm:grid-cols-3"} action={form=>{
      const value=(key:string)=>String(form.get(key));
      return save({...editing,name:value("name"),description:value("description"),location:value("location"),effective:value("effective"),workflow:value("workflow"),accrual:value("accrual"),cl:Number(value("cl")),sl:Number(value("sl")),el:Number(value("el")),carry:Number(value("carry"))});
    }}>
      <h2 className="text-xl font-bold sm:col-span-3">{editing.id?"Edit":"Create"} Leave Policy</h2>
      {([["name","Policy Name"],["description","Description"],["effective","Effective Date"],["accrual","Monthly Accrual"],["workflow","Approval Workflow"]] as const).map(([key,label])=>
        <label key={key} className="grid gap-1">{label}<input className={control} name={key} type={key==="effective"?"date":"text"} required={key!=="description"} maxLength={120} defaultValue={editing[key]}/></label>)}
      <label className="grid gap-1">Location<select name="location" className={control} defaultValue={editing.location}><option value="">All Locations</option>{locations.map(l=><option key={l}>{l}</option>)}</select></label>
      {([["cl","Casual Leave"],["sl","Sick Leave"],["el","Earned Leave"],["carry","Carry-Forward Limit"]] as const).map(([key,label])=><label key={key} className="grid gap-1">{label}<input type="number" min={0} max={366} required className={control} name={key} defaultValue={editing[key]}/></label>)}
      <div className="flex items-end justify-end gap-3 sm:col-span-2"><button type="button" className={control} onClick={()=>setEditing(undefined)}>Cancel</button><button className={primary} disabled={busy}>Save Policy</button></div>
    </form>}
    {error&&<p role="alert" className="text-red-300">{error}</p>}
    {detail&&<section className={panel+" space-y-3 p-5"}><button className="float-right" onClick={()=>setDetail(undefined)}>Close</button><h2 className="text-xl font-bold">{detail.name}</h2><p>{detail.description} · {detail.location||"All Locations"}</p><div className="flex flex-wrap gap-6">{fields(detail)}</div></section>}
    <section className={panel+" overflow-hidden"}>
      <header className="flex flex-wrap items-center gap-5 border-b border-white/10 p-4">
        <Stack size={46} className={iconStyle}/><div className="mr-auto"><h2 className="text-xl font-bold">Leave Policies</h2>Manage leave entitlements, accrual rules and approval workflows.</div>
        <label className={control+" flex items-center gap-3"}><MagnifyingGlass size={19}/><input className="w-60 bg-transparent" placeholder="Search policies..." value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <div className="flex overflow-hidden rounded-lg border border-white/15">{[List,GridFour].map((Icon,i)=><button key={i} aria-label={i?"Grid view":"List view"} className={"p-2 "+(grid===!!i?"bg-green-700":"")} onClick={()=>setGrid(!!i)}><Icon size={20}/></button>)}</div>
      </header>
      <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" tabIndex={0} role="region" aria-label="Leave policies"><div className={grid?"grid gap-4 p-4 lg:grid-cols-2":"min-w-[1050px]"}>
        {!grid&&<div className={columns+" text-xs font-semibold"}>{["Policy Name","Allowance (Annual)","Accrual Frequency","Carry-Forward Limit","Approval Workflow","Effective Date","Status"].map((t,i)=>i===0||i===6?<button key={t} className="text-left" onClick={()=>{const key=i?"status":"name";setSort(sort===key?key+"-":key)}}>{t} ↕</button>:<span key={t}>{t}</span>)}</div>}
        {rows.map(p=>{
          const Icon=icons[p.id]||Users;
          return <article key={p.id} className={grid?panel+" grid grid-cols-2 gap-4 p-5":columns+" border-t border-white/10"}>
            <div className="col-span-1 flex items-center gap-3"><Icon size={46} className={iconStyle+" shrink-0"}/><div><b className="text-base">{p.name}</b><p className="text-xs text-white/75">{p.description}</p></div></div>
            {fields(p)}
            <div className="flex gap-2"><button aria-label={"View "+p.name} className={control} onClick={()=>setDetail(p)}><Eye size={18}/></button>
              <button aria-label={"Edit "+p.name} className={control} onClick={()=>edit(p)}><Pencil size={18}/></button>
              <details className="relative"><summary aria-label="More actions" className={control+" cursor-pointer list-none"}><DotsThreeVertical size={18}/></summary>
                <button disabled={busy} className={panel+" absolute bottom-full right-0 z-10 p-3"} onClick={()=>void save({...p,active:!p.active})}>{p.active?"Deactivate":"Activate"}</button>
              </details></div>
          </article>;
        })}
      </div></div>
      {!rows.length&&<p className="p-6 text-center">No policies found.</p>}
    </section>
  </div>;
}
