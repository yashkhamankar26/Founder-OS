"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Buildings, CalendarPlus, CalendarDots, CheckCircle, Clock, ClockCounterClockwise, CloudArrowUp, DotsThreeVertical, FileText, FloppyDisk, ShieldCheck, User, X } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { errorMessage } from "@/lib/api";
import { control, panel, useHr } from "../../hr-shell";
import { primary, tones } from "../attendance-utils";

const guidelines = [
  "Ensure a valid check-in and check-out time.",
  "Check-out time must be after check-in time.",
  "Use manual attendance only for genuine cases (e.g., device issue, field work, or correction).",
  "Add a clear reason or note for the entry.",
  "Attach supporting proof if available (email, approval, etc.).",
];
const tile = "grid size-14 shrink-0 place-items-center rounded-xl bg-[#19334d] text-[#57bfff]";
const field = control + " flex h-11 items-center gap-4 font-normal focus-within:border-green-500";
const input = "min-w-0 flex-1 bg-transparent outline-none [color-scheme:dark]";
const star = <span className="text-red-400">*</span>;

export default function ManualAttendance() {
  const { data, base, submit } = useHr();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [employee,setEmployee] = useState("");
  const [day,setDay] = useState(data.today);
  const [status,setStatus] = useState("Present");
  const [location,setLocation] = useState("");
  const [notes,setNotes] = useState("");
  const [file,setFile] = useState<File>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [all,setAll] = useState(false);
  const members = data.members.filter(m => m.status === "Active");
  const locations = [...new Set([...members.map(m => m.location || ""), "Nagpur Office", "Remote", "Field Work"])].filter(Boolean);
  const recent = data.records.filter(row => row.manual && row.kind === "attendance").reverse();
  const current = data.records.find(row => row.kind === "attendance" && row.employee === employee && row.day === day);
  const working = status === "Present" || status === "Late";
  function select(id: string, date: string) {
    const row = data.records.find(r => r.kind === "attendance" && r.employee === id && r.day === date);
    setEmployee(id);
    setDay(date);
    setStatus(row?.late ? "Late" : row?.presence || "Present");
    setNotes(row?.detail === "Attendance" ? "" : row?.detail || "");
    setLocation(row?.location || members.find(m => m.id === id)?.location || "");
    setFile(undefined);
    setError("");
  }
  function upload(next?: File) {
    if (!next) return;
    if (next.size > 5 * 1024 ** 2 || !["application/pdf","image/jpeg","image/png"].includes(next.type)) {
      setError("Choose a PDF, JPG or PNG up to 5 MB.");
      return;
    }
    setFile(next);
    setError("");
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const checkIn = form.get("checkIn") || undefined;
    const checkOut = form.get("checkOut") || undefined;
    if (working && String(checkOut) <= String(checkIn)) return setError("Check-out time must be after check-in time.");
    setBusy(true);
    setError("");
    try {
      const proof = file ? { name: file.name, mime: file.type, data: await new Promise<string>((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(new Error("Unable to read attachment."));
        reader.readAsDataURL(file);
      }) } : undefined;
      await submit({ action: "markAttendance", day, employees: [employee], presence: status === "Late" ? "Present" : status,
        late: status === "Late", checkIn, checkOut, manual: { location, notes, proof } });
      router.push(base + "attendance/logs");
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  return <div className="space-y-7 pt-2">
    <header className="flex items-center gap-5">
      <span className={tile+" !size-[68px]"}><CalendarPlus size={38} /></span>
      <div><h1 className="text-[30px] font-bold leading-tight">Manual Attendance</h1>
        <p className="text-white/80">Add or correct an employee&apos;s attendance record manually.</p></div>
    </header>
    <div className="grid items-start gap-5 xl:grid-cols-[1.62fr_1fr]">
      <form onSubmit={save} className={panel+" min-w-0 p-5"}>
        <div className="flex items-center gap-4"><span className={tile}><FileText size={31} /></span>
          <div><h2 className="text-[23px] font-bold">Add Attendance Entry</h2>
            <p className="text-[15px] text-white/80">Manually record attendance for an employee (e.g., missed punch, field work, or correction).</p></div>
        </div>
        <div className="mt-7 grid gap-x-8 gap-y-5 px-2 md:grid-cols-2">
          <label className="grid min-w-0 gap-1 font-semibold"><span>Employee {star}</span>
            <span className={field}><User size={22} /><select required className={input} value={employee} onChange={e => select(e.target.value,day)}>
              <option value="">Select employee</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}{m.employeeId ? " ("+m.employeeId+")" : ""}</option>)}
            </select></span>
          </label>
          <label className="grid gap-1 font-semibold"><span>Attendance Date {star}</span>
            <span className={field}><CalendarDots size={22} /><input type="date" required max={data.today} className={input} value={day} onChange={e => select(employee,e.target.value)} /></span>
          </label>
          {(["checkIn","checkOut"] as const).map(key => <label key={key} className="grid gap-1 font-semibold">
            <span>{key === "checkIn" ? "Check-in Time" : "Check-out Time"} {working && star}</span>
            <span className={field}><Clock size={22} /><input key={employee+day+status} type="time" required={working} disabled={!working} name={key} className={input+" disabled:opacity-40"} defaultValue={working ? current?.[key] : ""} /></span>
          </label>)}
          <label className="grid gap-1 font-semibold"><span>Attendance Status {star}</span>
            <span className={field}><i className={"size-3 rounded-full bg-current "+tones[status].split(" ")[1]} />
              <select className={input} value={status} onChange={e => setStatus(e.target.value)}>{["Present","Late","Absent","On Leave"].map(s => <option key={s}>{s}</option>)}</select>
            </span>
          </label>
          <label className="grid gap-1 font-semibold"><span>Work Location {star}</span>
            <span className={field}><Buildings size={22} /><select required className={input} value={location} onChange={e => setLocation(e.target.value)}>
              <option value="">Select location</option>{[...new Set([...locations,location])].filter(Boolean).map(l => <option key={l}>{l}</option>)}
            </select></span>
          </label>
          <label className="grid gap-1 font-semibold md:col-span-2">Reason / Notes
            <textarea rows={3} maxLength={500} className={control+" font-normal"} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Added manually due to missed check-in (device issue)." />
            <span className="text-right text-sm font-normal text-white/70">{notes.length} / 500</span>
          </label>
          <div className="md:col-span-2"><b>Attachment</b> (Optional)
            <div className="mt-2 flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-white/30 p-3"
              onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files[0]); }}>
              <input hidden ref={fileInput} type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => { upload(e.target.files?.[0]); e.target.value = ""; }} />
              <button type="button" className="flex flex-1 flex-col items-center gap-1 py-1" onClick={() => fileInput.current?.click()}>
                <CloudArrowUp size={34} className="text-[#57bfff]" />Drag &amp; drop a file here, or click to upload
                <span className="text-sm text-white/70">Supports PDF, JPG, PNG (Max 5 MB)</span>
              </button>
              {(file || current?.proof) && <div className={control+" flex min-w-0 flex-1 items-center gap-3"}>
                <FileText size={25} /><div className="min-w-0 flex-1"><p className="truncate">{file?.name ?? current?.proof?.name}</p>
                  <small>{Math.ceil((file?.size ?? current?.proof?.size ?? 0)/1024)} KB</small></div>
                <CheckCircle size={20} className="text-green-400" />
                {file ? <button type="button" aria-label="Remove attachment" onClick={() => setFile(undefined)}><X size={20} /></button> :
                  <a download href={"/api/founder/workspaces"+base+"attendance/"+current?.id+"/proof"}>Download</a>}
              </div>}
            </div>
          </div>
        </div>
        {error && <p className="mt-3 text-red-300" role="alert">{error}</p>}
        <footer className="mt-6 flex flex-wrap justify-end gap-4"><Link className={control+" !px-7 !py-3 font-semibold"} href={base+"attendance"}>Cancel</Link>
          <button disabled={busy} className={primary+" !px-6 !py-3"}><FloppyDisk size={23} />{busy ? "Saving…" : "Save Attendance"}</button>
        </footer>
      </form>
      <aside className="space-y-5">
        <section className={panel+" overflow-hidden"}>
          <div className="flex items-center gap-3 border-b border-white/15 p-4"><ClockCounterClockwise size={26} /><h2 className="text-xl font-bold">Recent Manual Entries</h2>
            <button className="ml-auto text-sm text-[#57bfff]" onClick={() => setAll(!all)}>{all ? "Show Less" : "View All"}</button>
          </div>
          <div className="divide-y divide-white/10 px-5 pb-4">{recent.slice(0,all ? recent.length : 5).map(row => {
            const member = data.members.find(m => m.id === row.employee);
            const state = row.late ? "Late" : row.presence || "Not Recorded";
            return <div key={row.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <Avatar size={42} src={member?.avatar} className="bg-[#19334d] font-bold">{member?.name.split(/\s+/).slice(0,2).map(w => w[0]).join("").toUpperCase()}</Avatar>
              <div className="min-w-0 flex-1"><strong className="block text-base">{member?.name}</strong>{member?.employeeId}</div>
              {new Date(row.day).toLocaleDateString("en-US",{dateStyle:"medium",timeZone:"UTC"})}
              <span className={tones[state]+" rounded-full px-3 py-1 text-xs font-semibold"}>{state}</span>
              <details className="relative"><summary className="cursor-pointer list-none" aria-label="Entry actions"><DotsThreeVertical size={21} /></summary>
                <button className={panel+" absolute right-0 z-10 w-36 p-3"} onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); select(row.employee!,row.day); }}>Edit Entry</button>
              </details>
            </div>;
          })}{!recent.length && <p className="pt-4 text-white/70">No manual entries yet.</p>}</div>
        </section>
        <section className={panel+" overflow-hidden"}>
          <h2 className="flex items-center gap-4 border-b border-white/15 bg-white/[0.02] p-4 text-xl font-bold"><ShieldCheck size={27} />Validation &amp; Guidelines</h2>
          <ul className="space-y-3 px-6 py-4 text-[15px]">{guidelines.map(text => <li key={text} className="flex gap-4"><CheckCircle className="shrink-0 text-green-400" size={21} />{text}</li>)}</ul>
        </section>
      </aside>
    </div>
  </div>;
}
