"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import {
  ArrowsOut,
  Buildings,
  CaretDown,
  DotsThreeVertical,
  DownloadSimple,
  MagnifyingGlass,
  Minus,
  Pencil,
  Plus,
  Stack,
  TreeStructure,
  Users,
  UserList,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { errorMessage } from "@/lib/api";
import { getAccount } from "@/lib/workspace-state";
import { control, panel, useHr } from "./hr-shell";

const tabs = [
  ["Organization Chart", TreeStructure],
  ["Position Management", UserList],
  ["Departments", Buildings],
  ["Reporting Lines", TreeStructure],
] as const;
const primary =
  "rounded-[10px] bg-[#00b947] px-5 py-2.5 font-semibold text-white";
const colors = [
  "bg-[#30284c] text-purple-300",
  "bg-[#19334d] text-sky-300",
  "bg-[#432225] text-red-300",
  "bg-[#0c4026] text-green-300",
  "bg-[#493f12] text-yellow-300",
];

export default function OrganizationChart({ initialTab = 0 }: { initialTab?: number }) {
  const { data, base, submit } = useHr();
  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("");
  const [zoom, setZoom] = useState(100);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLDivElement>(null);
  const members = data.members.filter((row) => row.status === "Active");
  type Member = (typeof members)[number];
  const departments = [
    ...new Set(members.map((row) => row.department || "Unassigned")),
  ];
  const locations = [
    ...new Set(members.map((row) => row.location).filter(Boolean)),
  ];
  const parents = new Map<string, Member>();
  for (const row of members) {
    const matches = members.filter((m) =>
      row.managerId ? m.id === row.managerId : m.name === row.manager,
    );
    if (matches.length === 1 && matches[0] !== row)
      parents.set(row.id, matches[0]);
  }
  for (const row of members) {
    const seen = new Set<string>();
    let current = row;
    while (parents.has(current.id)) {
      if (seen.has(current.id)) {
        parents.delete(current.id);
        break;
      }
      seen.add(current.id);
      current = parents.get(current.id)!;
    }
  }
  const visible = members.filter(
    (m) =>
      (!department || (m.department || "Unassigned") === department) &&
      (!location || m.location === location) &&
      [m.name, m.title, m.department].some((value) =>
        (value || "").toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  const children = (id?: string) =>
    visible.filter(
      (m) =>
        parents.get(m.id)?.id === id ||
        (!id && !visible.includes(parents.get(m.id)!)),
    );
  const href = (m: Member) =>
    base + "employees?employee=" + encodeURIComponent(m.id);
  const role = (m: Member) => m.title || m.role;
  const positions = data.records.filter((r) => r.kind === "position");
  const managerIds = new Set([...parents.values()].map((m) => m.id));
  const name = getAccount()?.user.email;
  function exportChart() {
    const csv = [
      ["Employee", "Designation", "Department", "Location", "Manager"],
      ...visible.map((m) => [
        m.name,
        role(m),
        m.department,
        m.location,
        parents.get(m.id)?.name,
      ]),
    ]
      .map((row) =>
        row
          .map(
            (value) =>
              '"' +
              (value || "").replace(/^\s*[=+@-]/, "'$&").replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv" }),
    );
    a.download = "organization-chart.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function save(change: unknown) {
    setBusy(true);
    setError("");
    try {
      await submit(change);
      setEditing("");
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void save(
      editing === "position"
        ? {
            action: "record",
            entry: {
              kind: "position",
              day: data.today,
              detail: form.get("title"),
            },
          }
        : {
            action: "reporting",
            employee: form.get("employee"),
            managerId: form.get("managerId"),
          },
    );
  }
  function person(m: Member, compact = false) {
    return (
      <div className="flex items-center gap-3">
        <Avatar
          src={m.avatar}
          size={compact ? 36 : 52}
          className="bg-[#225fb9] font-bold"
        >
          {m.name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
            .toUpperCase()}
        </Avatar>
        <Link
          href={href(m)}
          className="min-w-0 flex-1 text-left hover:text-green-400"
        >
          <strong className={compact ? "block text-sm" : "block text-[17px]"}>
            {m.name}
          </strong>
          <span className="block text-sm text-white/75">{role(m)}</span>
          {!compact && (
            <span
              className={
                "mt-1 inline-block rounded-full px-3 py-1 text-xs " +
                colors[
                  departments.indexOf(m.department || "Unassigned") %
                    colors.length
                ]
              }
            >
              {m.department || m.role}
            </span>
          )}
        </Link>
        {m.email === name && (
          <span className="rounded-full bg-[#19334d] px-2 text-xs text-sky-300">
            You
          </span>
        )}
        {!compact && (
          <details className="relative self-start">
            <summary
              className="cursor-pointer list-none"
              aria-label={"Actions for " + m.name}
            >
              <DotsThreeVertical size={22} />
            </summary>
            <div
              className={
                panel + " absolute right-0 z-10 grid w-44 gap-2 p-3 text-sm"
              }
            >
              <Link href={href(m)}>View Profile</Link>
              <button
                onClick={(event) => {
                  event.currentTarget
                    .closest("details")
                    ?.removeAttribute("open");
                  setEditing(m.id);
                }}
              >
                Edit Reporting Line
              </button>
            </div>
          </details>
        )}
      </div>
    );
  }
  function branch(m: Member, depth: number): React.ReactNode {
    const reports = children(m.id);
    const open =
      expanded[m.id] ??
      (m.department === "HR" || !!search || !!department || !!location);
    return (
      <div key={m.id} className="relative flex flex-col items-center">
        <div
          className={
            panel +
            " relative w-[258px] p-3 " +
            (depth
              ? "before:absolute before:bottom-full before:left-1/2 before:h-8 before:border-l before:border-white/40"
              : "w-[310px]")
          }
        >
          {person(m)}
        </div>
        {reports.length > 0 && <div className="h-8 border-l border-white/40" />}
        {depth === 0 && reports.length > 0 && (
          <div className="flex gap-5">
            {reports.map((report, i) => (
              <div key={report.id} className="relative pt-8">
                {reports.length > 1 && (
                  <div
                    className={
                      "absolute top-0 border-t border-white/40 " +
                      (i === 0
                        ? "left-1/2 -right-3"
                        : i === reports.length - 1
                          ? "-left-3 right-1/2"
                          : "-inset-x-3")
                    }
                  />
                )}
                {branch(report, 1)}
              </div>
            ))}
          </div>
        )}
        {depth > 0 && reports.length > 0 && (
          <>
            <button
              aria-expanded={open}
              className={
                control +
                " flex items-center gap-3 " +
                (open ? "!border-green-500 text-green-300" : "")
              }
              onClick={() => setExpanded({ ...expanded, [m.id]: !open })}
            >
              <Users size={21} />
              {m.department || m.name} Team ({reports.length})
              <CaretDown className={open ? "rotate-180" : ""} />
            </button>
            {open && (
              <div className="ml-5 border-l border-white/40 pl-4 pt-4">
                {reports.map((report) => (
                  <div
                    className={
                      panel +
                      " relative mb-1 w-64 p-2 before:absolute before:right-full before:top-1/2 before:w-4 before:border-t before:border-white/40"
                    }
                    key={report.id}
                  >
                    {person(report, true)}
                    {children(report.id).length > 0 && (
                      <button
                        className="mt-2 text-xs text-green-300"
                        onClick={() => setTab(3)}
                      >
                        View direct reports ({children(report.id).length})
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-5 text-sm">
      <header className="flex flex-wrap items-center gap-4">
        <span className="grid size-[60px] place-items-center rounded-2xl bg-[#19334d] text-[#57bfff]">
          <TreeStructure size={35} />
        </span>
        <div className="mr-auto">
          <h1 className="text-[29px] font-bold leading-tight">
            {tabs[tab][0]}
          </h1>
          <p className="text-base text-white/80">
            View your company&apos;s hierarchy, reporting lines, and team
            structure.
          </p>
        </div>
        <button
          className={control + " flex items-center gap-2"}
          onClick={exportChart}
        >
          <DownloadSimple size={20} />
          Export
        </button>
        <button
          className={control + " flex items-center gap-2"}
          onClick={() => setEditing("position")}
        >
          <Plus size={20} />
          Add Position
        </button>
        <button
          className={primary + " flex items-center gap-2"}
          onClick={() => setEditing("reporting")}
        >
          <Pencil size={20} />
          Edit Structure
        </button>
      </header>
      <nav className="flex flex-wrap gap-3">
        {tabs.map(([label, Icon], i) => (
          <Link
            key={label}
            href={base + "structure" + ["", "?view=positions", "?view=departments", "?view=reporting"][i]}
            className={
              control +
              " flex items-center gap-2 px-5 " +
              (i === tab ? "!border-green-500 !bg-[#074425]" : "")
            }
          >
            <Icon size={20} />
            {label}
          </Link>
        ))}
      </nav>
      {editing && (
        <form
          key={editing}
          onSubmit={submitForm}
          className={panel + " flex flex-wrap items-center gap-3 p-4"}
        >
          {editing === "position" ? (
            <input
              name="title"
              required
              maxLength={200}
              placeholder="Position title"
              className={control}
            />
          ) : (
            <>
              <select
                name="employee"
                required
                defaultValue={editing}
                className={control}
                aria-label="Employee"
              >
                <option value="">Choose employee</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <select
                name="managerId"
                className={control}
                aria-label="Reporting manager"
                defaultValue={parents.get(editing)?.id ?? ""}
              >
                <option value="">No reporting manager</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <button className={primary} disabled={busy}>
            Save
          </button>
          <button
            type="button"
            className={control}
            onClick={() => setEditing("")}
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
      <section className={panel + " overflow-hidden"}>
        {tab === 0 ? (
          <div ref={canvas} className="bg-[#121619]">
            <div className="flex flex-wrap items-center gap-4 border-b border-white/10 p-4">
              <label
                className={control + " flex min-w-64 flex-1 items-center gap-2"}
              >
                <MagnifyingGlass size={20} />
                <input
                  className="w-full bg-transparent outline-none"
                  placeholder="Search by name, designation or department..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <select
                className={control + " w-56"}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <select
                className={control + " w-52"}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              >
                <option value="">All Locations</option>
                {locations.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <button
                className={control + " ml-auto"}
                aria-label="Fullscreen"
                onClick={() =>
                  void (document.fullscreenElement
                    ? document.exitFullscreen()
                    : canvas.current?.requestFullscreen())
                }
              >
                <ArrowsOut size={20} />
              </button>
              <div className={control + " flex items-center gap-4"}>
                <button
                  aria-label="Zoom out"
                  onClick={() => setZoom(Math.max(50, zoom - 10))}
                >
                  <Minus />
                </button>
                {zoom}%
                <button
                  aria-label="Zoom in"
                  onClick={() => setZoom(Math.min(150, zoom + 10))}
                >
                  <Plus />
                </button>
              </div>
              <button
                className={control}
                aria-label="Reset chart"
                onClick={() => {
                  setZoom(100);
                  setSearch("");
                  setDepartment("");
                  setLocation("");
                  setExpanded({});
                }}
              >
                <TreeStructure size={20} />
              </button>
            </div>
            <div className="min-h-[540px] overflow-auto p-8 fullscreen:max-h-[75vh]">
              <div
                className="mx-auto flex w-max gap-6"
                style={{ zoom: zoom / 100 }}
              >
                {children().map((m) => branch(m, 0))}
              </div>
              {!visible.length && (
                <p className="text-center">No matching employees.</p>
              )}
            </div>
            <div className="flex flex-wrap gap-3 p-5">
              {(
                [
                  [members.length, "Total Employees", Users],
                  [departments.length, "Departments", Stack],
                  [managerIds.size, "Reporting Roles", TreeStructure],
                ] as const
              ).map(([count, label, Icon]) => (
                <div
                  key={String(label)}
                  className={panel + " flex items-center gap-3 px-4 py-3"}
                >
                  <Icon size={28} className="text-[#57bfff]" />
                  <div>
                    <b className="block text-xl">{count}</b>
                    {label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-white/10 p-5">
            {tab === 1 &&
              (positions.length
                ? positions.map((row) => (
                    <div key={row.id} className="flex items-center gap-4 py-3">
                      <b>{row.detail}</b>
                      {row.status === "Pending" ? "Open" : row.status}
                      {row.status === "Pending" && (
                        <button
                          className={control}
                          disabled={busy}
                          onClick={() =>
                            void save({
                              action: "resolve",
                              id: row.id,
                              status: "Closed",
                            })
                          }
                        >
                          Close Position
                        </button>
                      )}
                    </div>
                  ))
                : "No positions yet.")}
            {tab === 2 &&
              departments.map((d) => (
                <button
                  key={d}
                  className="block w-full py-4 text-left"
                  onClick={() => {
                    setDepartment(d);
                    setTab(0);
                  }}
                >
                  {d} (
                  {
                    members.filter((m) => (m.department || "Unassigned") === d)
                      .length
                  }
                  )
                </button>
              ))}
            {tab === 3 &&
              members.map((m) => (
                <div key={m.id} className="grid grid-cols-3 items-center py-3">
                  <Link href={href(m)}>{m.name}</Link>
                  <span>
                    {parents.get(m.id)?.name || "No reporting manager"}
                  </span>
                  <button className={control} onClick={() => setEditing(m.id)}>
                    Edit
                  </button>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
