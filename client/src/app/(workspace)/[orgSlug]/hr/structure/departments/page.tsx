"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowsDownUp,
  Briefcase,
  ChartBar,
  Code,
  Database,
  DotsThreeVertical,
  Funnel,
  MagnifyingGlass,
  Megaphone,
  Plus,
  Stack,
  TreeStructure,
  Users,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { errorMessage } from "@/lib/api";
import { control, panel, useHr } from "../../hr-shell";

const primary = "rounded-xl bg-[#00b947] px-5 py-3 font-semibold text-white";
const statuses = ["All", "Active", "Archived"];
const icon =
  "grid size-12 shrink-0 place-items-center rounded-xl bg-[#19334d] text-[#57bfff]";
const icons = [Code, Users, Database, ChartBar, Megaphone, Stack];
export default function Departments() {
  const { data, submit, base } = useHr();
  const [status, setStatus] = useState("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("");
  const [direction, setDirection] = useState(1);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const members = data.members.filter((m) => m.status === "Active");
  const names = new Set([
    ...data.departments.map((d) => d.name),
    ...data.members.map((m) => m.department).filter(Boolean),
  ]);
  const rows = [...names].map((name) => {
    const saved = data.departments.find((d) => d.name === name);
    const employees = members.filter((m) => m.department === name);
    const head = members.find((m) => m.id === saved?.head);
    return {
      name: name!,
      description: saved?.description ?? "",
      created: saved?.created ?? "",
      archived: !!saved?.archived,
      head,
      count: employees.length,
    };
  });
  const current = rows.find((row) => row.name === editing);
  const active = rows.filter((row) => !row.archived);
  const metrics = [
    ["Total Departments", rows.length, Users, "bg-[#19334d] text-sky-300"],
    ["Total Employees", members.length, Users, "bg-[#0c4026] text-green-300"],
    [
      "Avg. Team Size",
      active.length
        ? (
            active.reduce((sum, row) => sum + row.count, 0) / active.length
          ).toFixed(1)
        : 0,
      TreeStructure,
      "bg-[#30284c] text-purple-300",
    ],
    [
      "Department Heads",
      active.filter((row) => row.head).length,
      Briefcase,
      "bg-[#493f12] text-yellow-300",
    ],
  ] as const;
  const visible = rows.filter(
    (row) =>
      (status === "All" || row.archived === (status === "Archived")) &&
      [row.name, row.description, row.head?.name].some((value) =>
        value?.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  if (sort)
    visible.sort(
      (a, b) =>
        direction *
        (sort === "Employees"
          ? a.count - b.count
          : sort === "Created On"
            ? a.created.localeCompare(b.created)
            : a.name.localeCompare(b.name)),
    );
  async function save(change: object) {
    setBusy(true);
    setError("");
    try {
      await submit({ action: "department", ...change });
      setEditing(null);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save({
      previous: editing,
      ...Object.fromEntries(new FormData(event.currentTarget)),
      archived: current?.archived ?? false,
    });
  }
  return (
    <div className="space-y-6 pt-3 text-base">
      <header className="flex flex-wrap items-center gap-5">
        <span className={icon + " !size-[66px]"}>
          <TreeStructure size={36} />
        </span>
        <div className="mr-auto">
          <h1 className="text-[30px] font-bold leading-tight">Departments</h1>
          <p className="text-white/80">
            Manage company departments, their heads and employee allocation.
          </p>
        </div>
        <Link
          className={primary + " flex items-center gap-2"}
          href={base + "structure/departments/add"}
        >
          <Plus size={22} />
          Add Department
        </Link>
      </header>
      <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
        {metrics.map(([label, count, Icon, color]) => (
          <div key={label} className={panel + " flex items-center gap-5 p-4"}>
            <span
              className={color + " grid size-16 place-items-center rounded-xl"}
            >
              <Icon size={34} />
            </span>
            <div>
              <strong className="block text-[28px] leading-tight">
                {count}
              </strong>
              {label}
            </div>
          </div>
        ))}
      </div>
      {editing !== null && (
        <form
          key={editing}
          className={panel + " flex flex-wrap gap-3 p-4"}
          onSubmit={submitForm}
        >
          <input
            className={control}
            required
            maxLength={120}
            name="name"
            placeholder="Department name"
            defaultValue={current?.name}
          />
          <input
            className={control + " flex-1"}
            maxLength={250}
            name="description"
            placeholder="Description"
            defaultValue={current?.description}
          />
          <select
            className={control}
            name="head"
            aria-label="Department Head"
            defaultValue={current?.head?.id}
          >
            <option value="">No department head</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button className={primary} disabled={busy}>
            Save Department
          </button>
          <button
            type="button"
            className={control}
            onClick={() => setEditing(null)}
          >
            Cancel
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      <section className={panel + " space-y-6 p-4"}>
        <div className="flex flex-wrap items-center gap-4">
          <div className="mr-auto flex rounded-xl border border-white/15">
            {statuses.map((label, i) => (
              <button
                key={label}
                onClick={() => setStatus(label)}
                className={
                  "rounded-xl px-5 py-3 font-semibold " +
                  (label === status
                    ? "bg-[#074425] text-green-300"
                    : "hover:bg-white/5")
                }
              >
                {i ? label : "All Departments"} (
                {[rows.length, active.length, rows.length - active.length][i]})
              </button>
            ))}
          </div>
          <label className={control + " flex w-80 items-center gap-3"}>
            <MagnifyingGlass size={20} />
            <input
              className="w-full bg-transparent outline-none"
              placeholder="Search departments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className={control + " flex items-center gap-3"}>
            <Funnel size={20} />
            <select
              className="bg-[#171b1f]"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {statuses.map((label) => (
                <option key={label} value={label}>
                  Status: {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="overflow-x-auto pb-2">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-[#24282c] text-sm">
              <tr>
                {[
                  "Department",
                  "Department Head",
                  "Employees",
                  "Status",
                  "Created On",
                  "Actions",
                ].map((label) => (
                  <th key={label} className="px-4 py-3">
                    {["Department", "Employees", "Created On"].includes(
                      label,
                    ) ? (
                      <button
                        className="flex items-center gap-2"
                        onClick={() => {
                          setDirection(sort === label ? -direction : 1);
                          setSort(label);
                        }}
                      >
                        {label}
                        <ArrowsDownUp
                          className={sort === label ? "text-green-300" : ""}
                        />
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const Icon = icons[rows.indexOf(row) % icons.length];
                return (
                  <tr className="border-b border-white/10" key={row.name}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-4">
                        <span className={icon}>
                          <Icon size={27} />
                        </span>
                        <div>
                          <strong className="block text-[17px]">
                            {row.name}
                          </strong>
                          <span className="text-sm text-white/75">
                            {row.description}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4">
                      {row.head ? (
                        <div className="flex items-center gap-4">
                          <Avatar
                            size={42}
                            src={row.head.avatar}
                            className="bg-[#19334d] font-bold"
                          >
                            {row.head.name
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((w) => w[0])
                              .join("")
                              .toUpperCase()}
                          </Avatar>
                          <div>
                            <b className="block">{row.head.name}</b>
                            <span className="text-sm text-white/75">
                              {row.head.title || row.head.role}
                            </span>
                          </div>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4">
                      <span className="flex items-center gap-3">
                        <Users size={24} />
                        {row.count}
                      </span>
                    </td>
                    <td className="px-4">
                      <span
                        className={
                          "rounded-full px-3 py-1 text-sm font-semibold " +
                          (row.archived
                            ? "bg-white/10"
                            : "bg-[#0c4026] text-green-300")
                        }
                      >
                        ●　{row.archived ? "Archived" : "Active"}
                      </span>
                    </td>
                    <td className="px-4">
                      {row.created
                        ? new Date(row.created).toLocaleDateString("en-US", {
                            dateStyle: "medium",
                            timeZone: "UTC",
                          })
                        : "—"}
                    </td>
                    <td className="px-4">
                      <details className="relative">
                        <summary
                          className="cursor-pointer list-none"
                          aria-label={"Actions for " + row.name}
                        >
                          <DotsThreeVertical size={23} />
                        </summary>
                        <div
                          className={
                            panel +
                            " absolute bottom-full right-0 z-10 grid w-40 gap-3 p-3 text-sm"
                          }
                        >
                          <button
                            onClick={(event) => {
                              event.currentTarget
                                .closest("details")
                                ?.removeAttribute("open");
                              setEditing(row.name);
                            }}
                          >
                            Edit Department
                          </button>
                          <button
                            disabled={busy}
                            onClick={(event) => {
                              event.currentTarget
                                .closest("details")
                                ?.removeAttribute("open");
                              void save({
                                previous: row.name,
                                name: row.name,
                                description: row.description,
                                head: row.head?.id ?? "",
                                archived: !row.archived,
                              });
                            }}
                          >
                            {row.archived ? "Restore" : "Archive"}
                          </button>
                        </div>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!visible.length && (
            <p className="p-6 text-center">No departments found.</p>
          )}
        </div>
      </section>
    </div>
  );
}
