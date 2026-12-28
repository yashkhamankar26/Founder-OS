"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  Buildings,
  Code,
  FileText,
  FloppyDisk,
  User,
  Users,
} from "@phosphor-icons/react";
import { errorMessage } from "@/lib/api";
import { activeDepartments, control, panel, useHr } from "../../../hr-shell";

const tile =
  "grid size-[60px] shrink-0 place-items-center rounded-xl bg-[#19334d] text-[#57bfff]";
const field =
  control +
  " flex items-center gap-4 !px-5 font-normal focus-within:border-green-500";
const input = "min-w-0 flex-1 bg-transparent text-lg outline-none";

export default function AddTeam() {
  const { data, base, submit } = useHr();
  const router = useRouter();
  const directory = base + "structure/teams";
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const departments = activeDepartments(data);
  const members = data.members.filter((member) => member.status === "Active");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (fields.lead === fields.manager)
      return setError("Choose a different reporting manager.");
    setBusy(true);
    setError("");
    try {
      await submit({
        action: "team",
        team: {
          ...fields,
          location: "",
          members: [],
          status: active ? "Active" : "Inactive",
        },
      });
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
          <Users size={38} />
        </span>
        <div>
          <h1 className="text-[30px] font-bold leading-tight">Add Team</h1>
          <p className="text-white/80">
            Create a new team, assign leadership and set reporting structure.
          </p>
        </div>
      </header>
      <form onSubmit={save} className={panel + " px-6 py-5"}>
        <div className="flex items-center gap-5">
          <span className={tile}>
            <FileText size={32} />
          </span>
          <div>
            <h2 className="text-2xl font-bold">Team Details</h2>
            <p className="text-white/80">Add basic information for the team.</p>
          </div>
        </div>
        <div className="grid gap-x-8 gap-y-6 px-2 py-7 md:grid-cols-2">
          {(
            [
              ["Team Name", "name", "Platform Engineering", Users, 120],
              ["Team Code", "code", "PLT-ENG", Code, 32],
            ] as const
          ).map(([label, key, placeholder, Icon, max]) => (
            <label key={key} className="grid min-w-0 gap-1 font-semibold">
              <span>
                {label} <span className="text-red-400">*</span>
              </span>
              <span className={field + " h-12"}>
                <Icon size={24} className="text-white/70" />
                <input
                  className={input}
                  required
                  name={key}
                  placeholder={placeholder}
                  maxLength={max}
                />
              </span>
            </label>
          ))}
          <label className="grid gap-1 font-semibold">
            <span>
              Department <span className="text-red-400">*</span>
            </span>
            <span className={field + " h-12"}>
              <Buildings size={24} className="text-white/70" />
              <select
                required
                name="department"
                className={input + " [color-scheme:dark]"}
                defaultValue=""
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </span>
          </label>
          {(
            [
              ["Team Lead", "lead"],
              ["Reporting Manager", "manager"],
            ] as const
          ).map(([label, key]) => (
            <label
              key={key}
              className={
                "grid min-w-0 gap-1 font-semibold " +
                (key === "manager" ? "md:col-span-2" : "")
              }
            >
              <span>
                {label} <span className="text-red-400">*</span>
              </span>
              <span className={field + " h-12"}>
                <User size={24} className="text-white/70" />
                <select
                  required
                  name={key}
                  className={input + " [color-scheme:dark]"}
                  defaultValue=""
                >
                  <option value="">Select {label.toLowerCase()}</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {m.employeeId ? " (" + m.employeeId + ")" : ""}
                      {key === "manager" ? " – " + (m.title || m.role) : ""}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          ))}
          {!departments.length && (
            <Link
              href={base + "structure/departments/add"}
              className="text-green-300"
            >
              Add a department first
            </Link>
          )}
          <label className="grid gap-1 font-semibold md:col-span-2">
            Description
            <span className={field + " items-start py-3"}>
              <FileText size={24} className="mt-1 text-white/70" />
              <textarea
                name="description"
                rows={3}
                maxLength={250}
                className={input + " resize-y"}
                placeholder="Handles the core platform development, system architecture and engineering quality for Founder OS."
              />
            </span>
          </label>
          <div className="md:col-span-2">
            <strong>Status</strong>
            <div className="mt-2 flex items-start gap-5">
              <button
                type="button"
                role="switch"
                aria-label="Active Team"
                aria-checked={active}
                onClick={() => setActive(!active)}
                className={
                  "h-9 w-[62px] rounded-full p-1 " +
                  (active ? "bg-[#00b947]" : "bg-white/20")
                }
              >
                <span
                  className={
                    "block size-7 rounded-full bg-white transition-transform " +
                    (active ? "translate-x-[26px]" : "")
                  }
                />
              </button>
              <div>
                <b className="text-lg">
                  {active ? "Active Team" : "Inactive Team"}
                </b>
                <p className="text-sm text-white/75">
                  Inactive teams won’t appear in team assignments or charts.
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
        <footer className="flex flex-wrap justify-end gap-4">
          <Link
            href={directory}
            className={control + " !px-7 !py-3 font-semibold"}
          >
            Cancel
          </Link>
          <button
            disabled={busy}
            className="flex items-center gap-3 rounded-xl bg-[#00b947] px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            <FloppyDisk size={24} />
            {busy ? "Saving…" : "Save Team"}
          </button>
        </footer>
      </form>
    </div>
  );
}
