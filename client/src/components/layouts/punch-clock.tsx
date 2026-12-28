"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import PunchInOutSlider from "@/components/employee/punch-in-out-slider";
import { Calendar, Clock, X } from "@phosphor-icons/react";
import { getWorkspace, subscribe } from "@/lib/workspace-state";
import { useSyncExternalStore } from "react";
import { api, errorMessage } from "@/lib/api";

type Punch = { serverTime:string; attendanceDay: string; elapsedMs: number; activeSince?: string; canStart: boolean; today: string; checkIn?: string; checkOut?: string; requests: { day: string; issue?: string; status: string }[] };
const field = "rounded-lg border border-white/20 bg-[#171b1f] p-2 text-white [color-scheme:dark]";
export function CorrectionForm({ day, employees, onSave, onCancel, busy }: {
  day: string; employees?: { id: string; name: string }[]; onSave: (request: object, employee?: string) => void; onCancel: () => void; busy: boolean;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { employee, ...request } = Object.fromEntries(new FormData(event.currentTarget));
    onSave(request, employee?.toString());
  }
  return <form className="grid gap-3 text-sm" onSubmit={submit}>
    {employees && <label className="grid gap-1">Employee<select required name="employee" className={field}><option value="">Select employee</option>{employees.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
    <label className="grid gap-1">Attendance Date<input className={field} required type="date" name="day" max={day} defaultValue={day} /></label>
    <label className="grid gap-1">Issue<select className={field} name="issue"><option>Missed Punch</option><option>Incorrect Hours</option><option>Marked Absent</option></select></label>
    <div className="grid grid-cols-2 gap-3">
      <label className="grid gap-1">Check-in<input required type="time" className={field} name="checkIn" /></label>
      <label className="grid gap-1">Check-out<input required type="time" className={field} name="checkOut" /></label>
    </div>
    <textarea name="detail" required maxLength={200} className={field} placeholder="Reason for correction" />
    <div className="flex justify-end gap-2"><button type="button" className={field} onClick={onCancel}>Cancel</button>
      <button disabled={busy} className="rounded-lg bg-[#00b947] px-4 py-2 font-semibold">Submit Request</button></div>
  </form>;
}

export default function PunchClock() {
  const workspace = useSyncExternalStore(subscribe, getWorkspace, () => undefined);
  return workspace && workspace.role !== "owner" ? <Slider key={workspace.slug} slug={workspace.slug}/> : null;
}

function Slider({ slug }: { slug: string }) {
  const path = "/workspaces/" + encodeURIComponent(slug) + "/attendance";
  const [data,setData] = useState<Punch & { sampledAt: number }>();
  const saving = useRef(false);
  const revision = useRef(0);
  const [open,setOpen] = useState(false);
  const [form,setForm] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  useEffect(() => {
    let live = true;
    const load = () => {
      if (saving.current) return;
      const id = ++revision.current;
      api<Punch>(path).then(value => {
        if (live && id === revision.current) {
          setData({ ...value, sampledAt: performance.now() });
          setError("");
        }
      }).catch(reason => {
        if (live && id === revision.current) { setError(errorMessage(reason)); setOpen(true); }
      });
    };
    void load();
    const refresh = window.setInterval(load, 60000);
    window.addEventListener("focus",load);
    window.addEventListener("attendance-updated",load);
    return () => { live = false; window.clearInterval(refresh); window.removeEventListener("attendance-updated",load); window.removeEventListener("focus",load); };
  },[path,open]);
  async function save(body: object) {
    if (saving.current) return;
    saving.current = true;
    revision.current++;
    setBusy(true);
    setError("");
    try {
      const result = await api<Punch>(path,"POST",body);
      setData({ ...result, sampledAt: performance.now() });
      setForm(false);
      saving.current = false;
      window.dispatchEvent(new Event("attendance-updated"));
    } catch (reason) { setError(errorMessage(reason)); setOpen(true); }
    finally { saving.current = false; setBusy(false); }
  }
  useEffect(()=>{
    if(!data)return;
    const midnight=Date.parse(data.today+"T00:00:00+05:30")+86400000;
    const timer=window.setTimeout(()=>window.dispatchEvent(new Event("attendance-updated")),Math.max(0,midnight-Date.parse(data.serverTime))+100);
    return ()=>window.clearTimeout(timer);
  },[data]);
  const active = Boolean(data?.checkIn && !data.checkOut);
  const blocked = !data || (!active && !data.canStart);
  const punch = () => {
    if (!blocked) void save({ action: active ? "out" : "in", expectedStart: data.activeSince });
  };
  const slider = <PunchInOutSlider active={active} completed={!!data?.checkOut} busy={busy} disabled={blocked} elapsedMs={data?.elapsedMs ?? 0}
    sampledAt={data?.sampledAt ?? 0} onPunch={punch}/>;
  return <div className="relative shrink-0 text-white">
    {open && <section className="fixed right-3 top-[72px] z-[90] max-h-[75dvh] w-[min(340px,90vw)] space-y-3 overflow-y-auto rounded-xl border border-white/15 bg-[#121619] p-4 shadow-2xl">
      <div className="flex items-center justify-between">
        <strong className="flex items-center gap-2"><Calendar size={20} className="text-emerald-300"/> Attendance</strong>
        <button aria-label="Close attendance" onClick={() => setOpen(false)}><X size={20} /></button>
      </div>
      {data && <>
        <div className="flex items-center justify-between text-sm text-white/75">
          <time dateTime={data.attendanceDay}>{new Date(data.attendanceDay + "T00:00:00Z").toLocaleDateString("en-GB", {
            weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
          })}</time>
          <span className="text-xs">IST</span>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-white/10 rounded-lg border border-white/10 bg-white/5 py-3">
          {([["Punch In", data.checkIn], ["Punch Out", data.checkOut]] as const).map(([name, time]) =>
            <div key={name} className="px-3">
              <dt className="text-xs text-white/65">{name}</dt>
              <dd className="mt-1 font-semibold tabular-nums">{time || "Pending"}</dd>
            </div>
          )}
        </dl>
        {data.checkOut && <p className="text-sm text-green-300">Done for today. Punch in again after midnight IST.</p>}
        <div className="flex justify-center sm:hidden">{slider}</div>
        {form ? <CorrectionForm day={data.today} busy={busy} onCancel={() => setForm(false)} onSave={request => void save({ action:"correction",request })} /> :
          <button className="text-sm text-green-300" onClick={() => setForm(true)}>Request correction</button>}
        {data.requests.map((row,i) => <p key={i} className="text-xs text-white/75">{row.day} | {row.issue || "Correction"} | {row.status}</p>)}
      </>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </section>}
    <div className="flex items-center gap-2">
      <div className="hidden sm:block">{slider}</div>
      <button type="button" className="grid size-8 place-items-center" title="Attendance details" aria-label="Attendance details" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Clock size={18}/>
      </button>
    </div>
  </div>;
}