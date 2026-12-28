"use client";

import {useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Umbrella,Users,Calendar,FileText,AirplaneTilt,ChartBar} from "@phosphor-icons/react";
import {Avatar} from "@/components/ui/avatar";
import {useHr,panel,control} from "../hr-shell";

const iso=(d:Date)=>d.toISOString().slice(0,10);
const date=(day:string)=>new Date(day).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const offset=(day:string,n:number)=>iso(new Date(Date.parse(day)+n*86400000));
const types=["Annual Leave","Casual Leave","Sick Leave","Paid Leave","Work From Home","Earned Leave","Maternity Leave"];
const category=(detail:string)=>types.find(t=>detail.toLowerCase().includes(t.toLowerCase()))||"Other";
export default function Leave(){
  const {data,base}=useHr();
  const route=usePathname().split("/").pop();
  const [month,setMonth]=useState(data.today.slice(0,7));
  const [department,setDepartment]=useState("");
  const [trend,setTrend]=useState("Approved");
  const [holidays,setHolidays]=useState(false);
  const members=data.members.filter(m=>m.status==="Active"&&(!department||m.department===department));
  const people=new Map(members.map(m=>[m.id,m]));
  const records=data.records.filter(r=>r.kind==="leave"&&people.has(r.employee||""));
  const approved=records.filter(r=>r.status==="Approved");
  const today=approved.filter(r=>r.day===data.today);
  const pending=records.filter(r=>r.status==="Pending");
  const upcoming=approved.filter(r=>r.day>data.today&&r.day<=offset(data.today,7));
  const year=data.today.slice(0,4);
  const used=approved.filter(r=>r.day.startsWith(year)&&r.day<=data.today);
  const first=month+"-01";
  const count=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate();
  const days=Array.from({length:count},(_,i)=>offset(first,i));
  const values=days.map(day=>new Set(records.filter(r=>r.day===day&&r.status===trend).map(r=>r.employee)).size);
  const max=Math.max(1,...values);
  const points=values.map((v,i)=>i*100/(count-1)+","+(90-v*80/max)).join(" ");
  const path=base+"leave/";
  const cards=[[Users,"Total Employees",members.length,"Active employees","text-green-300"],[Calendar,"On Leave Today",today.length,"Approved leave","text-purple-300"],[FileText,"Pending Requests",pending.length,"Awaiting review","text-amber-300"],[AirplaneTilt,"Upcoming Leaves",upcoming.length,"Next 7 days","text-blue-300"]] as const;
  const title=route==="leave"?"Leave Overview":"Leave "+route?.replace(/^./,c=>c.toUpperCase());
  return <div className="space-y-5 text-white [color-scheme:dark]">
    <header className="flex flex-wrap items-center gap-4">
      <Umbrella size={60} className="rounded-2xl bg-[#0b3924] p-3 text-green-300"/>
      <div className="mr-auto"><h1 className="text-3xl font-bold">{title}</h1><p className="text-white/75">Track leave utilization, requests, and upcoming leaves across the organization.</p></div>
      <input className={control} type="month" aria-label="Month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value)}}/>
      <select className={control} aria-label="Department" value={department} onChange={e=>setDepartment(e.target.value)}><option value="">All Departments</option>
        {[...new Set(data.members.map(m=>m.department).filter(Boolean))].map(d=><option key={d}>{d}</option>)}</select>
    </header>
    {route==="leave"&&<>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,label,n,hint,color])=><div key={label} className={panel+" flex gap-5 p-5"}>
        <Icon size={56} className={"rounded-2xl bg-white/5 p-3 "+color}/><div><b>{label}</b><p className="text-3xl font-bold">{n}</p><p className="text-sm text-white/65">{hint}</p></div>
      </div>)}</div>
      <div className="grid gap-4 xl:grid-cols-[1.9fr_1fr]">
        <section className={panel+" p-5"}>
          <div className="flex justify-between"><div><h2 className="text-xl font-bold">Leave Trend</h2>Total employees on leave over time.</div>
            <select className={control} value={trend} onChange={e=>setTrend(e.target.value)}><option value="Approved">On Leave</option><option>Pending</option><option>Rejected</option></select></div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mt-4 h-40 w-full" aria-label="Daily leave counts">
            {[10,30,50,70,90].map(y=><line key={y} x1="0" x2="100" y1={y} y2={y} stroke="#ffffff20" strokeWidth=".5"/>)}
            <polygon points={"0,90 "+points+" 100,90"} fill="#00b94730"/><polyline points={points} fill="none" stroke="#20d779" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
          </svg>
          <div className="flex justify-between text-xs text-white/65">{days.filter((_,i)=>i%5===0).map(d=><span key={d}>{date(d).split(",")[0]}</span>)}</div>
        </section>
        <section className={panel+" p-5"}><button className="float-right text-green-300" onClick={()=>setHolidays(!holidays)}>{holidays?"Close":"View All"}</button>
          <h2 className="text-xl font-bold">Upcoming Holidays</h2><p>Next 3 holidays in your organization.</p><p className="py-8 text-white/60">{holidays?"No holidays configured for this workspace.":"No upcoming holidays."}</p>
        </section>
        <section className={panel+" overflow-x-auto p-5"}><Link className="float-right text-green-300" href={path+"requests"}>View All Leaves →</Link>
          <h2 className="text-xl font-bold">Today&apos;s Leave ({today.length})</h2><p>Employees who are on leave today.</p>
          <table className="mt-4 w-full text-left text-sm [&_td]:p-2 [&_th]:p-2"><thead className="bg-white/5"><tr>{["Employee","Department","Leave Type","Leave Dates","Status"].map(t=><th key={t}>{t}</th>)}</tr></thead>
            <tbody>{today.map(r=>{const m=people.get(r.employee||"")!;return <tr key={r.id} className="border-t border-white/10"><td><Link className="flex items-center gap-3" href={base+"employees/"+m.id}><Avatar size={34} src={m.avatar}>{m.name.slice(0,2)}</Avatar><div>{m.name}<p className="text-xs">{m.employeeId}</p></div></Link></td><td>{m.department}</td><td>{(r.leaveType||category(r.detail))}</td><td>{date(r.day)}</td><td className="text-green-300">Approved</td></tr>})}</tbody></table>
          {!today.length&&<p className="p-5 text-center text-white/60">No employees on leave today.</p>}
        </section>
        <section className={panel+" p-5"}><h2 className="text-xl font-bold"><ChartBar className="mr-2 inline text-green-300"/>Leave Utilization</h2><p>Leave consumption (YTD) by type.</p>
          {[...types,"Other"].map(t=>{const n=used.filter(r=>(r.leaveType||category(r.detail))===t).length;return <div key={t} className="mt-4"><span className="float-right">{n} days</span>{t}<div className="mt-2 h-3 rounded-full bg-white/10"><div className="h-full rounded-full bg-green-500" style={{width:(used.length?n*100/used.length:0)+"%"}}/></div></div>})}
        </section>
      </div>
    </>}
    {route==="calendar"&&<section className={panel+" grid grid-cols-7 gap-2 p-4"}>
      {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><b key={d}>{d}</b>)}
      {Array.from({length:(new Date(first).getUTCDay()+6)%7},(_,i)=><div key={i}/>)}
      {days.map(d=><div key={d} className="min-h-24 rounded-lg bg-white/5 p-2">{d.slice(-2)}{approved.filter(r=>r.day===d).map(r=><p key={r.id} className="text-green-300">{people.get(r.employee||"")?.name}</p>)}</div>)}
    </section>}
    {route==="balances"&&<section className={panel+" p-5"}>{members.map(m=>{const n=used.filter(r=>r.employee===m.id).length;return <div key={m.id} className="flex justify-between border-b border-white/10 py-3">{m.name}<span>{n} used · {m.leave==null?"No allowance set":m.leave-n+" remaining"}</span></div>})}</section>}
    {route==="types"&&<section className={panel+" p-5"}>{[...types,"Other"].map(t=><p className="border-b border-white/10 py-3" key={t}>{t} · {used.filter(r=>(r.leaveType||category(r.detail))===t).length} days used this year</p>)}</section>}
    {route==="policies"&&<section className={panel+" p-5"}><h2 className="text-xl font-bold">Leave Policies</h2><p className="py-3">Approved leave counts toward the employee’s annual allowance. Allowances are set in employee profiles.</p><Link className="text-green-300" href={path+"balances"}>View Leave Balances</Link></section>}
  </div>;
}
