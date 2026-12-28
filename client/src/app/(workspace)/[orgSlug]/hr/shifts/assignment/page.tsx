"use client";

import {useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Calendar,Users,Stack,Gear,Clock,ClockCounterClockwise,Plus,Sun,Moon,Prohibit,ChartBar,Target,TreeStructure} from "@phosphor-icons/react";
import {useHr,control,panel} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";

const weekdays=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const date=(day:string,year=false)=>new Date(day).toLocaleDateString("en-US",{month:"short",day:"numeric",year:year?"numeric":undefined,timeZone:"UTC"});
const iso=(d:Date)=>d.toISOString().slice(0,10);
const style=(type?:string)=>type==="Morning"?"bg-[#074425] text-green-300":type==="Evening"?"bg-[#102e51] text-blue-300":type==="Night"?"bg-[#30204e] text-purple-300":"bg-white/[.07] text-white";
const icon=(type?:string)=>type==="Morning"?Sun:type==="Evening"||type==="Night"?Moon:type?Clock:Prohibit;

export default function ShiftAssignment(){
  const {data,base,submit}=useHr();
  const path=base+"shifts";
  const initial=useSearchParams().get("id")||"";
  const [day,setDay]=useState(data.today);
  const [department,setDepartment]=useState("");
  const [filter,setFilter]=useState(initial);
  const [employee,setEmployee]=useState("");
  const [choice,setChoice]=useState("");
  const [selected,setSelected]=useState<string[]>([]);
  const [open,setOpen]=useState(false);
  const [history,setHistory]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const first=new Date(day);
  first.setUTCDate(first.getUTCDate()-(first.getUTCDay()+6)%7);
  const days=weekdays.map((_,i)=>iso(new Date(first.getTime()+i*86400000)));
  const range=date(days[0],true)+" – "+date(days[6],true);
  const shifts=(data.shifts??[]).filter(s=>s.status==="Active");
  const members=data.members.filter(m=>m.status==="Active");
  const departments=[...new Set(members.map(m=>m.department).filter(Boolean))];
  const changes=(data.assignments??[]).filter(a=>days.includes(a.day));
  const overrides=new Map(changes.map(a=>[a.employee+"/"+a.day,a.shiftId]));
  const rows=members.filter(m=>!department||m.department===department).map(m=>{
    const recurring=days.map((d,i)=>shifts.find(s=>s.created<=d && s.employees.includes(m.id) && (!s.weekdays||s.weekdays.includes(i))));
    const schedule=days.map((d,i)=>{
      const id=overrides.get(m.id+"/"+d);
      return id===undefined?recurring[i]:shifts.find(s=>s.id===id);
    });
    return {m,schedule,recurring};
  }).filter(r=>!filter||r.schedule.some(s=>s?.id===filter));
  const slots=rows.flatMap(r=>r.schedule);
  const assigned=slots.filter(Boolean).length;
  const required=rows.flatMap(r=>r.recurring).filter(Boolean).length;
  const coverage=required?Math.round(assigned*100/required):null;
  function edit(id="",d="",shift=filter){
    setEmployee(id);
    setChoice(shift);
    setSelected(d?[d]:days);
    setError("");
    setOpen(true);
  }
  async function save(){
    if(busy||!selected.length)return;
    setBusy(true);
    try{
      await submit({action:"assignShift",employee,days:selected,shiftId:choice||null});
      setOpen(false);
      setFilter("");
    }catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  const tabs=[
    ["Shift Overview",Calendar,path],["Shift Assignment",Users,path+"/assignment"],
    ["Shift Templates",Stack,path+"?templates=1"],["Shift Rules",Gear,path+"/edit"],
    ["Shift Requests",Clock,path+"?tab=requests"],["Schedule History",ClockCounterClockwise,""]
  ] as const;
  return <div className="space-y-5 text-sm text-white [color-scheme:dark]">
    <header className="flex items-center gap-6">
      <Calendar size={62} className="rounded-3xl bg-[#0b3924] p-4"/>
      <div><h1 className="text-3xl font-bold">Shift Assignment</h1><p className="mt-1">View and assign employee shifts for the selected period.</p></div>
    </header>
    <nav className="flex flex-wrap gap-4">
      {tabs.map(([label,Icon,url],i)=>{
        const content=<><Icon size={21}/>{label}</>;
        const classes=control+" flex items-center gap-3 px-5 py-3 "+((history?5:1)===i?"!border-green-500 !bg-[#074425]":"");
        return i===1||i===5?<button key={label} className={classes} onClick={()=>setHistory(i===5)}>{content}</button>:<Link key={label} className={classes} href={url}>{content}</Link>;
      })}
    </nav>
    <section className={panel+" flex flex-wrap items-center gap-5 p-4"}>
      <label className="flex flex-1 items-center gap-3"><Calendar size={40} className="rounded-lg bg-white/5 p-2"/>
        <div className="flex-1">Date Range<div className={control+" relative mt-1 whitespace-nowrap"}>{range}
          <input aria-label="Select week" type="date" className="absolute inset-0 w-full cursor-pointer opacity-0" value={day} onChange={e=>{if(e.target.value)setDay(e.target.value)}}/></div></div></label>
      {([[TreeStructure,"Department",department,setDepartment,departments.map(d=>[d,d])],[Stack,"Shift",filter,setFilter,shifts.map(s=>[s.id,s.name])]] as const).map(([Icon,label,value,set,options])=>
        <label key={label} className="flex flex-1 items-center gap-3"><Icon size={40} className="rounded-lg bg-white/5 p-2"/>
          <div className="grid flex-1 gap-1">{label}<select className={control} value={value} onChange={e=>set(e.target.value)}>
            <option value="">All {label}s</option>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></div></label>)}
      <button className={primary+" px-6 py-4"} onClick={()=>edit()}><Plus size={22}/>Assign Shift</button>
    </section>
    {open && <form action={save} className={panel+" space-y-4 p-5"}>
      <div className="flex flex-wrap gap-4">
        <label className="grid flex-1 gap-2">Employee<select className={control} required value={employee} onChange={e=>setEmployee(e.target.value)}>
          <option value="">Select employee</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="grid flex-1 gap-2">Shift<select className={control} value={choice} onChange={e=>setChoice(e.target.value)}>
          <option value="">Off / Rest Day</option>{shifts.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap gap-4">{days.map((d,i)=><label key={d}><input className="accent-green-500" type="checkbox" checked={selected.includes(d)} onChange={e=>setSelected(e.target.checked?[...selected,d]:selected.filter(x=>x!==d))}/> {weekdays[i]} {date(d)}</label>)}</div>
      {error&&<p role="alert" className="text-red-300">{error}</p>}
      <div className="flex justify-end gap-3"><button type="button" className={control} onClick={()=>setOpen(false)}>Cancel</button><button className={primary} disabled={busy||!selected.length}>Save Assignment</button></div>
    </form>}
    {history?<section className={panel+" p-5"}><h2 className="text-xl font-bold">Schedule History</h2>
      {changes.length===0&&<p className="py-4">No changes for this week.</p>}
      {changes.slice().reverse().map((a,i)=><div key={i} className="border-b border-white/10 py-3">{date(a.day,true)} · {members.find(m=>m.id===a.employee)?.name||a.employee} · {a.shiftId?data.shifts.find(s=>s.id===a.shiftId)?.name:"Off / Rest Day"} · {a.actor} · {new Date(a.at).toLocaleString()}</div>)}
    </section>:<div className="grid items-start gap-4 xl:grid-cols-[2.55fr_1fr]">
      <section className={panel+" min-w-0 p-4"}>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <Calendar size={46} className="rounded-xl bg-white/10 p-3"/>
          <div className="mr-auto"><h2 className="text-xl font-bold">Weekly Schedule</h2>{range}</div>
          {shifts.map(s=><span key={s.id} className="rounded-full bg-white/5 px-3 py-2 text-xs"><span className={style(s.type)+" mr-1 rounded-full"}>●</span>{s.name} ({s.start} – {s.end})</span>)}
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-center">
          <thead className="bg-white/[.035]"><tr><th className="p-3 text-left">Employee ({rows.length})</th>
            {days.map((d,i)=><th key={d} className="py-3">{weekdays[i]}<p className="text-xs font-normal">{date(d)}</p></th>)}</tr></thead>
          <tbody>{rows.map(({m,schedule})=><tr key={m.id} className="border-t border-white/5">
            <td className="flex items-center gap-4 py-3 text-left"><b className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10">{m.name.split(" ").slice(0,2).map(n=>n[0]).join("")}</b>
              <div><b>{m.name}</b><p className="text-xs text-white/75">{m.department}</p></div></td>
            {schedule.map((s,i)=>{
              const Icon=icon(s?.type);
              return <td key={i}><button title={s?.name||"Off / Rest Day"} onClick={()=>edit(m.id,days[i],s?.id||"")} className={style(s?.type)+" mx-auto flex min-w-20 items-center justify-center gap-1 rounded-full px-2 py-2 text-xs hover:ring-1"}>
                <Icon size={16}/>{s?.name.replace(/ Shift$/,"")||"Off"}</button></td>;
            })}
          </tr>)}</tbody>
        </table></div>
        {!rows.length&&<p className="p-6 text-center">No matching employees.</p>}
      </section>
      <aside className="space-y-4">
        <section className={panel+" p-5"}>
          <div className="mb-4 flex items-center gap-4"><ChartBar size={46} className="rounded-xl bg-white/10 p-3"/><div><h2 className="text-xl font-bold">Assignment Summary</h2>{range}</div></div>
          <div className="flex items-center gap-3 py-3"><Users size={22}/>Total Employees<b className="ml-auto">{rows.length}</b></div>
          {[...shifts,undefined].map(s=>{
            const count=slots.filter(item=>item===s).length;
            const Icon=icon(s?.type);
            return <div key={s?.id||"off"} className="flex items-center gap-3 border-t border-white/10 py-3">
              <Icon size={32} className={style(s?.type)+" rounded-full p-2"}/>{s?.name||"Off / Rest Day"}<b className="ml-auto">{count}</b><span>({slots.length?Math.round(count*100/slots.length):0}%)</span>
            </div>;
          })}
        </section>
        <section className={panel+" space-y-6 p-5"}>
          <div className="flex items-center gap-3"><Target size={44} className="rounded-xl bg-white/10 p-3"/>
            <div><h2 className="text-lg font-bold">Shift Coverage</h2><p className="text-xs">Average daily staffing vs. required</p></div>
            <b className="ml-auto text-2xl text-green-400">{coverage===null?"—":coverage+"%"}</b></div>
          <div className="h-4 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-green-400" style={{width:Math.min(100,coverage??0)+"%"}}/></div>
          <div className="grid grid-cols-2 divide-x divide-white/10 text-center">
            {[[ "Assigned (Avg)",assigned],["Required (Avg)",required]].map(([label,n])=><div key={label}>{label}<p className="mt-1 font-bold">{(Number(n)/7).toFixed(1)} employees</p></div>)}
          </div>
          <p className="text-xs text-white/60">Required staffing uses recurring shift assignments.</p>
        </section>
      </aside>
    </div>}
  </div>;
}
