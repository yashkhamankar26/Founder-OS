"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Briefcase, CalendarDots, CaretDown, Envelope, FloppyDisk, IdentificationCard, MapPin, NotePencil, Phone, Stack, TreeStructure, UploadSimple, User, UserPlus, type Icon } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { errorMessage } from "@/lib/api";
import { activeDepartments, activeDesignations, control, panel, useHr } from "../../hr-shell";

export default function AddEmployee() {
  const { data, base, submit } = useHr();
  const router = useRouter();
  const directory = base + "employees";
  const file = useRef<HTMLInputElement>(null);
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const managers = data.members.filter(row => row.status === "Active");
  function options(key: "department" | "title" | "location" | "employment", defaults: string[]) {
    return [...new Set([...defaults, ...data.members.map(row => row[key] ?? "").filter(Boolean)])];
  }
  const fields: [string, string, Icon, string, string[]?][] = [
    ["name", "Full Name", User, "Rohit Bodalkar"],
    ["employeeId", "Employee ID", IdentificationCard, "EMP-001"],
    ["email", "Work Email", Envelope, "rohit.bodalkar@technova.com"],
    ["phone", "Phone", Phone, "+91 98765 43210"],
    ["department", "Department", TreeStructure, "Development", activeDepartments(data, ["Development", "Technology", "Design", "Product", "HR", "Finance", "Operations", "Marketing"])],
    ["title", "Designation", Briefcase, "Software Developer", activeDesignations(data, ["Software Developer", "Product Manager", "HR Executive", "Financial Analyst", "UI/UX Designer"])],
    ["managerId", "Manager", User, "Select manager"],
    ["employment", "Employment Type", Stack, "Full Time", options("employment", ["Full Time", "Part Time", "Contract", "Intern"])],
    ["location", "Work Location", MapPin, "Nagpur Office", options("location", ["Nagpur Office", "Remote", "Hybrid"])],
    ["joiningDate", "Joining Date", CalendarDots, ""],
  ];
  async function choosePhoto(image?: File) {
    if (!image) return;
    setError("");
    setReading(true);
    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(image.type) || image.size > 5 * 1024 * 1024)
        throw new Error("Choose a JPG, PNG or WebP photo up to 5 MB.");
      const bitmap = await createImageBitmap(image);
      bitmap.close();
      const reader = new FileReader();
      const url = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read this photo."));
        reader.readAsDataURL(image);
      });
      setAvatar(url);
    } catch (reason) {
      setError(errorMessage(reason));
      if (file.current) file.current.value = "";
    } finally { setReading(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || reading) return;
    setBusy(true);
    setError("");
    try {
      await submit({ action: "addEmployee", ...Object.fromEntries(new FormData(event.currentTarget)), avatar: avatar || undefined });
      router.replace(directory);
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  const iconBox = "grid shrink-0 place-items-center rounded-2xl bg-[#19334d] text-[#57bfff]";
  return <div className="space-y-6 pt-4 text-base">
    <header className="flex items-center gap-5">
      <span className={iconBox + " size-[76px]"}><UserPlus size={42} /></span>
      <div><h1 className="text-[30px] font-bold leading-tight">Add Employee</h1>
        <p className="text-white/80">Create a new employee profile and add them to your organization.</p></div>
    </header>
    <form onSubmit={save} className={panel + " px-6 py-5"}>
      <div className="flex items-center gap-5 border-b border-white/15 pb-4">
        <span className={iconBox + " size-[60px]"}><NotePencil size={32} /></span>
        <div><h2 className="text-2xl font-bold">Employee Details</h2>
          <p className="text-white/80">Enter the employee&apos;s basic, employment and reporting information.</p></div>
      </div>
      <div className="grid items-start gap-9 py-8 xl:grid-cols-[minmax(240px,23%)_1fr]">
        <div className="flex min-h-[385px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/30 bg-white/[0.02] p-4 text-center">
          <div className="relative mb-6">
            <Avatar size={132} src={avatar} className="bg-[#242e3d] text-[#8e9db6]"><User size={78} /></Avatar>
            <button type="button" aria-label="Upload photo" disabled={reading || busy} onClick={() => file.current?.click()}
              className="absolute bottom-0 right-[-6px] grid size-11 place-items-center rounded-full bg-[#00b947]"><UploadSimple size={23} /></button>
          </div>
          <strong className="text-lg">Upload Profile Photo</strong>
          <p className="mt-1 text-sm text-white/75">JPG, PNG or WebP (Max 5 MB)</p>
          <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={event => void choosePhoto(event.target.files?.[0])} />
          <button type="button" disabled={reading || busy} className={control + " mt-7 flex items-center gap-2 px-5 font-semibold"} onClick={() => file.current?.click()}>
            <UploadSimple size={21} />{reading ? "Reading…" : "Choose File"}
          </button>
          {avatar && <button type="button" className="mt-2 text-sm underline" onClick={() => { setAvatar(""); if (file.current) file.current.value = ""; }}>Remove photo</button>}
        </div>
        <div className="grid gap-x-7 gap-y-5 md:grid-cols-2">
          {fields.map(([name, label, Symbol, placeholder, choices]) => <label key={name} className="grid min-w-0 gap-2 font-semibold">
            <span>{label} <span className="text-red-400">*</span></span>
            <span className={control + " relative flex h-11 items-center gap-3 !px-4 font-normal focus-within:border-green-500"}>
              <Symbol size={22} className="shrink-0 text-white/70" />
              {name === "managerId" ? <select name={name} required defaultValue="" className="w-full appearance-none bg-transparent outline-none">
                <option className="bg-[#171b1f]" value="" disabled>{placeholder}</option>
                {managers.map(row => <option className="bg-[#171b1f]" key={row.id} value={row.id}>{row.name}{row.title ? " (" + row.title + ")" : ""}</option>)}
              </select> : <input required name={name} list={choices ? name + "-options" : undefined} placeholder={placeholder}
                type={name === "email" ? "email" : name === "phone" ? "tel" : name === "joiningDate" ? "date" : "text"}
                defaultValue={name === "joiningDate" ? data.today : ""} className="min-w-0 flex-1 bg-transparent outline-none [color-scheme:dark]" />}
              {choices && <datalist id={name + "-options"}>{choices.map(value => <option key={value} value={value} />)}</datalist>}
              {name === "managerId" && <CaretDown className="pointer-events-none absolute right-4" />}
            </span>
          </label>)}
        </div>
      </div>
      {error && <p role="alert" className="mb-4 text-red-300">{error}</p>}
      <footer className="flex flex-wrap items-center justify-end gap-5 border-t border-white/15 pt-5">
        <Link className={control + " !px-8 !py-3 font-semibold"} href={directory}>Cancel</Link>
        <button disabled={busy || reading} className="flex items-center gap-3 rounded-xl bg-[#00b947] px-6 py-3 font-semibold text-white hover:bg-green-600 disabled:opacity-50">
          <FloppyDisk size={25} />{busy ? "Saving…" : "Save Employee"}
        </button>
      </footer>
    </form>
  </div>;
}
