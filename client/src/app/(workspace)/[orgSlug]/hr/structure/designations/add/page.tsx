"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  Briefcase,
  Chair,
  Check,
  Code,
  FileText,
  FloppyDisk,
  Info,
  Stack,
  TreeStructure,
} from "@phosphor-icons/react";
import { errorMessage } from "@/lib/api";
import { levels } from "../designations";
import { activeDepartments, control, panel, useHr } from "../../../hr-shell";

const guidelines = [
  "Use a clear and standard designation title (e.g., Software Developer, HR Manager).",
  "Keep the designation code short and unique (e.g., SD-002, HR-001).",
  "Select the correct department and job level.",
  "Add a brief description of the role and key responsibilities.",
];
const example =
  "Develops and maintains scalable applications, leads feature implementation, reviews code, and mentors junior developers.";
const tile =
  "grid size-12 shrink-0 place-items-center rounded-xl bg-[#19334d] text-[#57bfff]";
const field =
  control +
  " flex items-center gap-4 font-normal focus-within:border-green-500";
const input = "min-w-0 flex-1 bg-transparent outline-none";
export default function AddDesignation() {
  const { data, base, submit } = useHr();
  const router = useRouter();
  const directory = base + "structure/designations";
  const [values, setValues] = useState({
    name: "",
    code: "",
    department: "",
    level: "",
    description: "",
  });
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const departments = activeDepartments(data);
  function change(key: string, value: string) {
    setValues({ ...values, [key]: value });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await submit({ action: "designation", previous: "", ...values, active });
      router.replace(directory);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-7 pt-3">
      <header className="flex items-center gap-5">
        <span className={tile + " !size-[68px]"}>
          <Chair size={38} />
        </span>
        <div>
          <h1 className="text-[30px] font-bold leading-tight">
            Add Designation
          </h1>
          <p className="text-white/80">
            Create a new job designation for your organization.
          </p>
        </div>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[1.68fr_1fr]">
        <form className={panel + " min-w-0 p-6"} onSubmit={save}>
          <h2 className="text-[22px] font-bold">Designation Details</h2>
          <p className="text-white/80">
            Define the designation, department and other basic information.
          </p>
          <div className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-2">
            {(
              [
                [
                  "Designation Title",
                  "name",
                  "Senior Software Developer",
                  Briefcase,
                  120,
                ],
                ["Designation Code", "code", "SD-002", Code, 32],
              ] as const
            ).map(([label, key, placeholder, Icon, max]) => (
              <label key={key} className="grid min-w-0 gap-1 font-semibold">
                <span>
                  {label} <span className="text-red-400">*</span>
                </span>
                <span className={field + " h-12"}>
                  <Icon size={23} className="text-white/70" />
                  <input
                    className={input}
                    placeholder={placeholder}
                    required
                    maxLength={max}
                    value={values[key]}
                    onChange={(e) =>
                      change(
                        key,
                        key === "code"
                          ? e.target.value.toUpperCase()
                          : e.target.value,
                      )
                    }
                  />
                </span>
              </label>
            ))}
            {(
              [
                ["Department", "department", departments, TreeStructure],
                ["Job Level", "level", levels, Stack],
              ] as const
            ).map(([label, key, options, Icon]) => (
              <label key={key} className="grid min-w-0 gap-1 font-semibold">
                <span>
                  {label} <span className="text-red-400">*</span>
                </span>
                <span className={field + " h-12"}>
                  <Icon size={23} className="text-white/70" />
                  <select
                    required
                    className={input + " [color-scheme:dark]"}
                    value={values[key]}
                    onChange={(e) => change(key, e.target.value)}
                  >
                    <option value="">Select {label.toLowerCase()}</option>
                    {options.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </span>
              </label>
            ))}
            {!departments.length && (
              <Link
                className="text-green-300 md:col-span-2"
                href={base + "structure/departments/add"}
              >
                Add a department first
              </Link>
            )}
            <label className="grid gap-1 font-semibold md:col-span-2">
              Description
              <span className={field + " items-start py-3"}>
                <FileText size={23} className="mt-1 text-white/70" />
                <textarea
                  className={input + " resize-y"}
                  rows={4}
                  maxLength={500}
                  placeholder={example}
                  value={values.description}
                  onChange={(e) => change("description", e.target.value)}
                />
              </span>
              <span className="text-right text-sm font-normal text-white/70">
                {values.description.length} / 500
              </span>
            </label>
            <div className="md:col-span-2">
              <strong>Status</strong>
              <div className="mt-2 flex items-start gap-5">
                <button
                  type="button"
                  role="switch"
                  aria-label="Active designation"
                  aria-checked={active}
                  onClick={() => setActive(!active)}
                  className={
                    "h-8 w-14 rounded-full p-1 " +
                    (active ? "bg-[#00b947]" : "bg-white/20")
                  }
                >
                  <span
                    className={
                      "block size-6 rounded-full bg-white transition-transform " +
                      (active ? "translate-x-6" : "")
                    }
                  />
                </button>
                <div>
                  <b className="text-lg">{active ? "Active" : "Inactive"}</b>
                  <p className="text-sm text-white/75">
                    Active designations can be used while adding or editing
                    employees.
                  </p>
                </div>
              </div>
            </div>
            {error && (
              <p role="alert" className="text-red-300 md:col-span-2">
                {error}
              </p>
            )}
          </div>
          <footer className="mt-8 flex flex-wrap justify-end gap-4 border-t border-white/15 pt-5">
            <Link
              href={directory}
              className={control + " !px-6 !py-3 font-semibold"}
            >
              Cancel
            </Link>
            <button
              disabled={busy}
              className="flex items-center gap-3 rounded-xl bg-[#00b947] px-6 py-3 font-semibold text-white disabled:opacity-50"
            >
              <FloppyDisk size={23} />
              {busy ? "Saving…" : "Save Designation"}
            </button>
          </footer>
        </form>
        <aside className="min-w-0 space-y-5">
          <section className={panel + " p-5"}>
            <h2 className="flex items-center gap-4 text-xl font-bold">
              <Info size={30} className="text-[#57bfff]" />
              Designation Guidelines
            </h2>
            <ul className="my-5 space-y-4">
              {guidelines.map((text) => (
                <li key={text} className="flex gap-5 text-white/85">
                  <Check
                    size={23}
                    weight="bold"
                    className="shrink-0 text-[#57bfff]"
                  />
                  {text}
                </li>
              ))}
            </ul>
          </section>
          <section className={panel + " p-5"}>
            <div className="flex items-center gap-4">
              <span className={tile}>
                <Chair size={26} />
              </span>
              <div>
                <h2 className="text-xl font-bold">Preview</h2>
                <p className="text-white/80">
                  How this designation will appear in the system.
                </p>
              </div>
            </div>
            <div className="mt-5 rounded-xl bg-[#1b2024] p-6 break-words">
              <div className="flex items-start justify-between gap-3">
                <strong className="min-w-0 text-xl">
                  {values.name || "Senior Software Developer"}
                </strong>
                <span
                  className={
                    "shrink-0 rounded-full px-3 py-1 text-sm " +
                    (active ? "bg-[#0c4026] text-green-300" : "bg-white/10")
                  }
                >
                  ● {active ? "Active" : "Inactive"}
                </span>
              </div>
              <p className="mt-1">
                {values.code || "SD-002"}　|　
                {values.department || "Engineering"}　|　
                {(values.level || "L3 · Senior").replace("·", "–")}
              </p>
              <p className="mt-4 whitespace-pre-wrap text-white/80">
                {values.description || example}
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
