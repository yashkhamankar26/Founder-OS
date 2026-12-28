"use client";

import {useState} from "react";
import {Calendar,CheckCircle,Hourglass,XCircle,Plus,DownloadSimple,CaretLeft,CaretRight,List} from "@phosphor-icons/react";
import {useHr,panel,control} from "../../hr-shell";
import {primary} from "../../attendance/attendance-utils";
import {errorMessage} from "@/lib/api";
import {LeaveForm,types} from "../leave-form";

const legend=["Annual Leave","Sick Leave","Casual Leave","Work From Home","Unpaid Leave"];
const colors=["bg-green-900 text-green-200","bg-purple-900 text-purple-200","bg-yellow-900 text-yellow-100","bg-blue-900 text-blue-200","bg-red-900 text-red-200"];
const tone=(type:string)=>colors[legend.indexOf(type)]||"bg-white/10";
const add=(day:string,n:number)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
const date=(day:string,options:Intl.DateTimeFormatOptions={month:"short",day:"numeric",year:"numeric"})=>new Date(day).toLocaleDateString("en-US",{...options,timeZone:"UTC"});
const weekdays=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

export default function LeaveCalendar(){
  const {data,submit}=useHr();
  const [day,setDay]=useState(data.today);
  const [view,setView]=useState("Month");
  const [department,setDepartment]=useState("");
  const [type,setType]=useState("");
  const [status,setStatus]=useState("");
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const first=day.slice(0,7)+"-01";
  const month=new Date(first);
  const length=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
  const start=view==="Week"?add(day,-new Date(day).getUTCDay()):add(first,-month.getUTCDay());
  const weeks=view==="Week"?1:Math.ceil((length+month.getUTCDay())/7);
  const groups=new Map<string,typeof data.records>();
  for(const r of data.records){
    if(r.kind!=="leave")continue;
    const key=r.requestId||r.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(r);
  }
  const requests=[...groups.values()].map(group=>{
    const r=group[0];
    const member=data.members.find(m=>m.id===r.employee);
    const category=r.leaveType||types.find(t=>r.detail.toLowerCase().includes(t.toLowerCase()))||"Other";
    return {...r,member,category,end:group[group.length-1].day,count:group.length};
  }).filter(r=>(!department||r.member?.department===department)&&(!type||r.category===type)&&(!status||r.status===status))
    .sort((a,b)=>a.day.localeCompare(b.day));
  const monthly=requests.filter(r=>r.day<=add(first,length-1)&&r.end>=first);
  const selected=requests.filter(r=>r.day<=day&&r.end>=day&&r.status!=="Rejected");
  const cards=[
    [Calendar,"On Leave (This Month)",new Set(monthly.filter(r=>r.status==="Approved").map(r=>r.employee)).size],
    [Hourglass,"Pending Requests",monthly.filter(r=>r.status==="Pending").length],
    [CheckCircle,"Approved Leaves",monthly.filter(r=>r.status==="Approved").length],
    [XCircle,"Rejected Leaves",monthly.filter(r=>r.status==="Rejected").length]
  ] as const;
  function move(n:number){
    setDay(view==="Week"?add(day,n*7):new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+n,1)).toISOString().slice(0,10));
  }
  async function save(change:object){
    setBusy(true);
    setError("");
    try{await submit(change);setOpen(false);}
    catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  function download(){
    const rows=view==="Week"?requests.filter(r=>r.day<=add(start,6)&&r.end>=start):monthly;
    const csv=[["Employee","Department","Leave Type","Start","End","Status"],...rows.map(r=>[r.member?.name,r.member?.department,r.category,r.day,r.end,r.status])]
      .map(row=>row.map(v=>'"'+(v||"").replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
    link.download="leave-calendar.csv";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  return <div className="space-y-4 text-sm text-white [color-scheme:dark]">
    <header className="flex flex-wrap items-center gap-4">
      <Calendar size={64} className="rounded-xl bg-[#0b3924] p-4 text-green-300"/>
      <div className="mr-auto"><h1 className="text-3xl font-bold">Leave Calendar</h1>View and manage team leaves in a calendar view.</div>
      <button className={control+" flex gap-2"} onClick={download}><DownloadSimple size={20}/>Export</button>
      <button className={primary} onClick={()=>setOpen(true)}><Plus size={20}/>Apply Leave</button>
    </header>
    {open&&<LeaveForm day={day} busy={busy} onSave={save} onCancel={()=>setOpen(false)}/>}
    {error&&<p role="alert" className="text-red-300">{error}</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon,label,n],i)=><div key={label} className={panel+" flex items-center gap-4 p-4"}>
      <Icon size={52} className={"rounded-xl p-3 "+colors[[0,1,0,4][i]]}/><div><b className="text-3xl">{n}</b><p>{label}</p></div>
    </div>)}</div>
    <section className={panel+" flex flex-wrap items-end gap-4 p-4"}>
      {([["Department",department,setDepartment,[...new Set(data.members.map(m=>m.department).filter(Boolean))]],["Leave Type",type,setType,[...new Set([...types,...data.leaveTypes.map(t=>t.name)])]],["Status",status,setStatus,["Approved","Pending","Rejected"]]] as const).map(([label,value,set,options])=>
        <label key={label} className="grid min-w-40 flex-1 gap-1">{label}<select className={control} value={value} onChange={e=>set(e.target.value)}>
          <option value="">All {label}{label==="Status"?"":"s"}</option>{options.map(v=><option key={v}>{v}</option>)}</select></label>)}
      {["Month","Week","List"].map(v=><button key={v} aria-pressed={view===v} className={control+" flex gap-2 "+(view===v?"!bg-green-700":"")} onClick={()=>setView(v)}>{v==="List"?<List size={20}/>:<Calendar size={20}/>}{v}</button>)}
    </section>
    <div className="grid items-start gap-3 xl:grid-cols-[2.5fr_1fr]">
      <section className={panel+" min-w-0 p-4"}>
        <div className="mb-4 flex items-center gap-4"><button aria-label="Previous" className={control} onClick={()=>move(-1)}><CaretLeft/></button>
          <h2 className="text-2xl font-bold">{view==="Week"?date(start)+" – "+date(add(start,6)):date(first,{month:"long",year:"numeric"})}</h2>
          <button aria-label="Next" className={control} onClick={()=>move(1)}><CaretRight/></button>
          <button className={control+" ml-auto"} onClick={()=>setDay(data.today)}>Today</button>
        </div>
        {view==="List"?monthly.map(r=><button key={r.id} className="flex w-full justify-between border-b border-white/10 p-3" onClick={()=>setDay(r.day)}>{r.member?.name} · {r.category} · {date(r.day)} – {date(r.end)} · {r.status}</button>):
        <div className="overflow-x-auto"><div className="min-w-[640px] rounded-lg border border-white/10">
          <div className="grid grid-cols-7 bg-white/5">{weekdays.map(w=><b className="p-2 text-center" key={w}>{w}</b>)}</div>
          {Array.from({length:weeks},(_,i)=>{
            const week=add(start,i*7);
            const events=requests.filter(r=>r.day<=add(week,6)&&r.end>=week);
            const lanes:string[]=[];
            return <div key={week} className="relative grid min-h-20 grid-cols-7 border-t border-white/10 pb-2">
              {weekdays.map((w,j)=>{
                const d=add(week,j);
                return <button key={w} aria-label={date(d)} aria-pressed={day===d} onClick={()=>setDay(d)} className={"row-start-1 border-r border-white/10 p-2 text-left "+(d===day?"bg-green-950 ring-1 ring-green-400":d.slice(0,7)!==day.slice(0,7)?"text-white/40":"")}>{Number(d.slice(-2))}</button>;
              })}
              {events.map(r=>{
                const left=Math.max(0,(Date.parse(r.day)-Date.parse(week))/86400000);
                const right=Math.min(6,(Date.parse(r.end)-Date.parse(week))/86400000);
                let lane=lanes.findIndex(end=>end<r.day);
                if(lane<0)lane=lanes.length;
                lanes[lane]=r.end;
                return <button key={r.id} title={r.member?.name+" · "+r.category+" · "+r.status} onClick={()=>setDay(add(week,left))}
                  style={{gridColumn:(left+1)+" / "+(right+2),gridRow:lane+2}} className={tone(r.category)+" mx-1 my-0.5 truncate rounded-full px-3 py-1 text-left text-xs"}>
                  {r.member?.name} – {r.category} ({r.count}d)
                </button>;
              })}
            </div>;
          })}
        </div></div>}
        <h3 className="mb-2 mt-4 font-bold">Leave Type Legend</h3><div className="flex flex-wrap gap-4">{legend.map(t=><span key={t}><span className={tone(t)+" mr-2 rounded-lg px-2"}>●</span>{t}</span>)}</div>
      </section>
      <aside className={panel+" p-5"}>
        <div className="flex items-center gap-3"><Calendar size={40} className="text-green-300"/><div><h2 className="text-xl font-bold">{date(day,{weekday:"short",month:"short",day:"numeric",year:"numeric"})}</h2>{selected.length} employees on leave</div></div>
        {selected.map(r=><div key={r.id} className="mt-4 space-y-2 border-t border-white/10 pt-4">
          <span className={"float-right rounded-full px-3 py-1 "+(r.status==="Pending"?colors[2]:colors[0])}>{r.status}</span>
          <b>{r.member?.name}</b><p>{r.member?.title}</p><p>{date(r.day)}{r.end!==r.day?" – "+date(r.end):""} ({r.count} day{r.count===1?"":"s"})</p>
          <span className={tone(r.category)+" inline-block rounded-lg px-3 py-1"}>{r.category}</span>
        </div>)}
      </aside>
    </div>
  </div>;
}
