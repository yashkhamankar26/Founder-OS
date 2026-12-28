"use client";

import {useState} from "react";
import {Stack,Percent,Users,ShieldCheck,Receipt,HardHat,Calendar,Pencil,Check,CheckCircle} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

const fy=(year:number)=>"FY "+year+"–"+String(year+1).slice(-2);
const money=(value:number)=>"₹"+value.toLocaleString("en-IN");
const defaults=(year:number)=>({
 year,enabled:[true,true,true,true,true],regime:"Old Regime",slab:fy(year)+" (Updated)",exemption:250000,
 pfEmployee:12,pfEmployer:12,ceiling:15000,esiEmployee:.75,esiEmployer:3.25,threshold:21000,
 ptState:"Maharashtra",monthly:200,annual:2500,lwfState:"Maharashtra",lwfEmployee:12,lwfEmployer:36,frequency:"Half Yearly"
});
const states=["Maharashtra","Karnataka","Gujarat","Tamil Nadu","Telangana","West Bengal","Kerala","Madhya Pradesh","Andhra Pradesh","Odisha","Punjab","Rajasthan","Delhi","Uttar Pradesh"];
type Settings=ReturnType<typeof defaults>;
type Field=[keyof Settings,string,string[]?];

export default function TaxSettings(){
 const {data,submit}=useHr();
 const current=Number(data.today.slice(0,4))-(Number(data.today.slice(5,7))<4?1:0);
 const [year,setYear]=useState(current);
 const saved=data.statutory?.find(item=>item.year===year);
 const [draft,setDraft]=useState<Settings>();
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const value=draft??saved??defaults(year);
 const years=[...new Set([current-1,current,current+1,...(data.statutory??[]).map(s=>s.year)])].sort().reverse();
 const cards=[
  [Percent,"Income Tax (TDS)","Tax deduction at source as per Indian Income Tax Act.","text-green-300 bg-green-950"],
  [Users,"Provident Fund (PF)","Retirement benefit under EPF & MP Act, 1952.","text-blue-300 bg-blue-950"],
  [ShieldCheck,"Employee State Insurance (ESI)","Medical and sickness benefit under ESI Act, 1948.","text-purple-300 bg-purple-950"],
  [Receipt,"Professional Tax (PT)","State-level tax on employment, profession or trade.","text-amber-300 bg-amber-950"],
  [HardHat,"Labor Welfare Fund (LWF)","Welfare fund for employees (state specific).","text-red-300 bg-red-950"]
 ] as const;
 const fields:Field[][]=[
  [["regime","Calculation Method",["Old Regime","New Regime"]],["slab","Slab Type",[fy(year)+" (Updated)",fy(year)]]],
  [["pfEmployee","Employee Contribution"],["pfEmployer","Employer Contribution"],["ceiling","Wage Ceiling (Monthly)"]],
  [["esiEmployee","Employee Contribution"],["esiEmployer","Employer Contribution"],["threshold","Applicability Threshold"]],
  [["ptState","Applicable State",states],["monthly","Monthly Amount"],["annual","Annual Limit"]],
  [["lwfState","Applicable State",states],["lwfEmployee","Employee Contribution"],["lwfEmployer","Employer Contribution"],["frequency","Frequency",["Half Yearly","Monthly","Quarterly","Annually"]]]
 ];
 const info=[
  ["Annual Exemption Limit",money(value.exemption),"Filing Frequency","Quarterly (24Q)"],
  ["PF Account Type","EPF (Employee Provident Fund)","Filing Frequency","Monthly (ECR)"],
  ["Coverage","Medical, Sickness, Maternity & Disability","Filing Frequency","Monthly"],
  ["Applicability","Employees earning > ₹10,000 / month","Filing Frequency","Monthly"],
  ["Contribution Periods",value.frequency==="Half Yearly"?"Apr – Sep "+year+", Oct – Mar "+(year+1):value.frequency,"Next Due Date",value.frequency==="Half Yearly"?"Oct 15, "+year:"Not configured"]
 ];
 const summary=[
  value.regime+" • "+value.slab,
  value.pfEmployee+"% / "+value.pfEmployer+"% • Ceiling "+money(value.ceiling),
  value.esiEmployee+"% / "+value.esiEmployer+"% • ≤ "+money(value.threshold),
  value.ptState+" • "+money(value.monthly)+" / month",
  value.lwfState+" • "+money(value.lwfEmployee)+" / "+money(value.lwfEmployer)+" • "+value.frequency
 ];
 async function save(){
  if(!draft||busy)return;
  setBusy(true);
  try{await submit({action:"statutory",value:draft});setDraft(undefined);setMessage("Settings saved.")}
  catch(e){setMessage(errorMessage(e))}
  finally{setBusy(false)}
 }
 function input([key,label,options]:Field){
  const rate=/^(pf|esi)/.test(key);
  const raw=String(value[key]);
  return <label key={key} className="grid min-w-0 flex-1 gap-1 text-xs font-semibold">{label}
   {options?<select className={control+" w-full text-sm"} disabled={!draft||busy} value={raw} onChange={e=>setDraft({...value,[key]:e.target.value})}>
    {options.map(o=><option key={o} value={o}>{o==="Old Regime"?o+" (default)":o}</option>)}</select>:
   <div className={control+" flex items-center gap-1 text-sm"}>
    {!rate&&<span>{key==="threshold"?"≤ ₹":"₹"}</span>}
    {draft?<input className="min-w-0 flex-1 bg-transparent" type="number" required min={0} max={rate?100:1e9} step=".01" disabled={busy} value={raw} onChange={e=>setDraft({...value,[key]:Number(e.target.value)})}/>:<span className="flex-1">{rate?Number(raw).toFixed(2):Number(raw).toLocaleString("en-IN")}</span>}
    {rate?"%":key==="threshold"?"/ month":null}
   </div>}
  </label>;
 }
 return <form action={save} className="space-y-5 text-sm text-white [color-scheme:dark]">
  <header className="flex items-center gap-4"><Stack size={58} className="rounded-2xl bg-green-950 p-3 text-green-300"/>
   <div><h1 className="text-3xl font-bold">Tax & Statutory Settings</h1><p>Configure tax deductions and statutory compliances for your organization.</p></div>
  </header>
  <div className="flex flex-wrap items-center gap-4">
   <label className={panel+" grid w-80 gap-1 px-4 py-2 text-xs"}>Country<select className="bg-transparent text-base" disabled><option>🇮🇳 India</option></select></label>
   <label className={panel+" flex w-96 items-center gap-3 px-4 py-2"}><Calendar size={21}/><span className="grid flex-1 gap-1 text-xs">Financial Year
    <select className="bg-transparent text-base" disabled={!!draft} value={year} onChange={e=>{setYear(Number(e.target.value));setMessage("")}}>
     {years.map(y=><option key={y} value={y}>Apr 1, {y} – Mar 31, {y+1}</option>)}</select></span></label>
   {!draft&&<button type="button" className={primary+" ml-auto"} onClick={()=>{setDraft(value);setMessage("")}}><Pencil size={18}/>Edit Settings</button>}
  </div>
  <div className="grid items-start gap-4 xl:grid-cols-2">
   {cards.map(([Icon,title,description,color],i)=><section key={title} className={panel+" space-y-4 p-4"}>
    <header className="flex items-center gap-4"><Icon size={52} className={"shrink-0 rounded-xl p-3 "+color}/>
     <div className="mr-auto"><h2 className="text-lg font-bold">{title}</h2><p className="text-xs text-white/75">{description}</p></div>
     <button type="button" role="switch" aria-label={title} aria-checked={value.enabled[i]} disabled={!draft||busy} className="flex items-center gap-2 text-xs font-semibold" onClick={()=>setDraft({...value,enabled:value.enabled.map((v,j)=>i===j?!v:v)})}>
      <span className={"flex w-10 rounded-full p-1 "+(value.enabled[i]?"justify-end bg-green-600":"bg-white/20")}><span className="size-4 rounded-full bg-white"/></span>{value.enabled[i]?"Enabled":"Disabled"}
     </button>
    </header>
    <div className={"grid gap-4 "+(i===0?"sm:grid-cols-2":i===4?"sm:grid-cols-2 2xl:grid-cols-4":"sm:grid-cols-3")}>{fields[i].map(input)}</div>
    <div className="grid grid-cols-2 divide-x divide-white/10 rounded-lg bg-white/5 py-3">
     {[0,2].map(j=><div key={j} className="flex items-center gap-3 px-3">{j?<Calendar size={20}/>:<Icon size={20}/>}<div><p className="text-xs text-white/70">{info[i][j]}</p><b>{info[i][j+1]}</b></div></div>)}
    </div>
   </section>)}
   <section className={panel+" space-y-2 p-5"}>
    <header className="mb-3 flex items-center gap-3"><ShieldCheck size={22}/><h2 className="mr-auto text-lg font-bold">Compliance Summary</h2>
     <span className="rounded-full bg-green-950 px-3 py-1 text-xs text-green-300">{value.enabled.every(Boolean)?"All Configured":value.enabled.filter(Boolean).length+" enabled"}</span></header>
    {cards.map(([,title],i)=><div key={title} className="flex items-center gap-3 text-xs"><CheckCircle size={18} weight="fill" className={value.enabled[i]?"text-green-400":"text-gray-500"}/><b>{title}</b><span className="ml-auto text-right">{value.enabled[i]?summary[i]:"Disabled"}</span></div>)}
   </section>
  </div>
  <footer className="flex flex-wrap items-center justify-end gap-4">
   <p role="status" className="mr-auto text-xs text-white/70">{message||(!saved?"Reference defaults. ":"")+"Payroll uses saved employee deductions."}</p>
   <button type="button" disabled={!draft||busy} className={control+" px-8 disabled:opacity-50"} onClick={()=>{setDraft(undefined);setMessage("")}}>Cancel</button>
   <button disabled={!draft||busy} className={primary}><Check size={20}/>Save Changes</button>
  </footer>
 </form>;
}
