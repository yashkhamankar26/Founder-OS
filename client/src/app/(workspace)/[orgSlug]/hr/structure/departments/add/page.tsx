"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  CaretDown,
  Code,
  FileText,
  FloppyDisk,
  TreeStructure,
  User,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { errorMessage } from "@/lib/api";
import { control, panel, useHr } from "../../../hr-shell";

const tile =
  "grid size-[60px] shrink-0 place-items-center rounded-xl bg-[#19334d] text-[#57bfff]";
const field =
  control +
  " flex items-center gap-5 px-5 font-normal focus-within:border-green-500";
const input = "min-w-0 flex-1 bg-transparent text-lg outline-none";
export default function AddDepartment() {
  const { data, base, submit } = useHr();
  const router = useRouter();
  const directory = base + "structure/departments";
  const [head, setHead] = useState("");
  const [description, setDescription] = useState("");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const members = data.members.filter((member) => member.status === "Active");
  const selected = members.find((member) => member.id === head);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await submit({
        action: "department",
        previous: "",
        ...Object.fromEntries(new FormData(event.currentTarget)),
        archived: !active,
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
          <TreeStructure size={38} />
        </span>
        <div>
          <h1 className="text-[30px] font-bold leading-tight">
            Add Department
          </h1>
          <p className="text-white/80">
            Create a new department to organize teams, roles and reporting
            structure.
          </p>
        </div>
      </header>
      <form className={panel + " overflow-hidden"} onSubmit={save}>
        <div className="flex items-center gap-5 border-b border-white/15 bg-white/[0.02] px-7 py-5">
          <span className={tile}>
            <FileText size={32} />
          </span>
          <div>
            <h2 className="text-2xl font-bold">Department Details</h2>
            <p className="text-white/80">
              Provide the key information for the new department.
            </p>
          </div>
        </div>
        <div className="grid gap-x-9 gap-y-6 px-7 py-7 md:grid-cols-2">
          {(
            [
              [
                "Department Name",
                "name",
                "Product & Engineering",
                TreeStructure,
                120,
              ],
              ["Department Code", "code", "ENG", Code, 32],
            ] as const
          ).map(([label, key, placeholder, Icon, max]) => (
            <label key={key} className="grid gap-1 font-semibold">
              <span>
                {label} <span className="text-red-400">*</span>
              </span>
              <span className={field}>
                <Icon size={24} className="text-white/70" />
                <input
                  className={input}
                  name={key}
                  required
                  maxLength={max}
                  placeholder={placeholder}
                />
              </span>
            </label>
          ))}
          <label className="grid gap-1 font-semibold md:col-span-2">
            <span>
              Department Head <span className="text-red-400">*</span>
            </span>
            <span className={field + " relative min-h-[62px]"}>
              <Avatar
                size={42}
                src={selected?.avatar}
                className="bg-[#19334d] font-bold"
              >
                {selected ? (
                  selected.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((word) => word[0])
                    .join("")
                    .toUpperCase()
                ) : (
                  <User size={24} />
                )}
              </Avatar>
              <span className="flex-1">
                {selected?.name ?? "Select department head"}
                {selected && (
                  <span className="block text-sm text-white/75">
                    {selected.title || selected.role}
                  </span>
                )}
              </span>
              <CaretDown size={21} />
              <select
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                name="head"
                aria-label="Department Head"
                required
                value={head}
                onChange={(event) => setHead(event.target.value)}
              >
                <option value="">Select department head</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} · {member.title || member.role}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="grid gap-1 font-semibold md:col-span-2">
            Description
            <span className={field + " items-start py-3"}>
              <FileText size={24} className="mt-1 text-white/70" />
              <textarea
                name="description"
                rows={3}
                maxLength={250}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={input + " resize-y"}
                placeholder="Responsible for product development, platform engineering, and technology operations, including planning, development, testing and release management."
              />
            </span>
            <span className="text-right text-sm font-normal text-white/70">
              {description.length} / 250
            </span>
          </label>
          <div className="md:col-span-2">
            <strong>Status</strong>
            <div className="mt-2 flex items-start gap-4">
              <button
                type="button"
                role="switch"
                aria-label="Active department"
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
                <span className="text-lg">
                  {active ? "Active" : "Inactive"}
                </span>
                <p className="text-sm text-white/75">
                  Inactive departments will be hidden from selection in other
                  modules.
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
        <footer className="flex flex-wrap justify-end gap-4 border-t border-white/15 bg-white/[0.02] px-6 py-5">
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
            <FloppyDisk size={24} />
            {busy ? "Saving…" : "Save Department"}
          </button>
        </footer>
      </form>
    </div>
  );
}
