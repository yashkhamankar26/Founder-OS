"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Clock,
  Calendar,
  Users,
  Stack,
  Plus,
  Sun,
  SunHorizon,
  Moon,
  Briefcase,
  DotsThreeVertical,
  MagnifyingGlass,
  ArrowCounterClockwise,
} from "@phosphor-icons/react";
import { useHr, panel, control } from "../hr-shell";
import { timeLabel, minutes, primary } from "../attendance/attendance-utils";
import { Avatar } from "@/components/ui/avatar";
import { errorMessage } from "@/lib/api";

const templates = [
  ["Morning", "Standard day shift", "09:00", "17:00"],
  ["Evening", "Second shift (operations)", "14:00", "22:00"],
  ["Night", "Overnight support shift", "22:00", "06:00"],
  ["General", "Flexible shift (core hours)", "10:00", "19:00"],
  ["Support", "Customer support (rotational)", "08:00", "16:00"],
].map(([type, description, start, end], i) => ({
  type,
  description,
  start,
  end,
  name: type + " Shift",
  code: "SFT-00" + (i + 1),
  status: "Active",
  employees: [] as string[],
}));
const icons = [Sun, SunHorizon, Moon, Briefcase, Calendar];
const colors = [
  "text-yellow-300 bg-yellow-400/15",
  "text-orange-300 bg-orange-400/15",
  "text-purple-300 bg-purple-400/15",
  "text-blue-300 bg-blue-400/15",
  "bg-white/10",
];
const tabs = [
  "All Shifts",
  "Shift Assignments",
  "Shift Calendar",
  "Coverage",
  "Shift Requests",
];
const duration = (start: string, end: string) => {
  const span = (minutes(end) - minutes(start) + 1440) % 1440;
  return (
    Math.floor(span / 60) + "h " + String(span % 60).padStart(2, "0") + "m"
  );
};

export default function Page() {
  const { data, base, submit } = useHr();
  const path = base + "shifts";
  const mode = usePathname().split("/").pop();
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [department, setDepartment] = useState("");
  const [type, setType] = useState("");
  const [reverse, setReverse] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [showTemplates, setShowTemplates] = useState(params.has("templates"));
  const [tab, setTab] = useState(params.get("tab")==="requests"?4:0);
  const [month, setMonth] = useState(data.today.slice(0, 7));
  const first = new Date(month + "-01T00:00:00Z");
  const days = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shifts = data.shifts ?? [];
  const members = data.members.filter((m) => m.status === "Active");
  const staff = (ids: string[]) => members.filter((m) => ids.includes(m.id));
  const assigned = shifts
    .filter((s) => s.status === "Active")
    .flatMap((s) => staff(s.employees));
  const scheduled = [...new Set(assigned.map((m) => m.id))];
  const duty = scheduled.filter((id) =>
    data.records.some(
      (r) =>
        r.employee === id &&
        r.day === data.today &&
        r.kind === "attendance" &&
        r.presence === "Present" &&
        !r.checkOut,
    ),
  );
  const coverage = scheduled.length
    ? Math.round((100 * duty.length) / scheduled.length)
    : 0;
  const departments = [
    ...new Set(members.map((m) => m.department).filter(Boolean)),
  ];
  const rows = shifts
    .filter(
      (s) =>
        (s.name + " " + s.code)
          .toLowerCase()
          .includes(query.trim().toLowerCase()) &&
        (!status || s.status === status) &&
        (!type || s.type === type) &&
        (!department ||
          staff(s.employees).some((m) => m.department === department)),
    )
    .sort((a, b) => (reverse ? -1 : 1) * a.name.localeCompare(b.name));
  const shown = rows.slice((page - 1) * 5, page * 5);
  const editing = shifts.find((s) => s.id === params.get("id"));
  const template = templates.find((t) => t.type === params.get("template"));
  const initial = editing ??
    template ?? {
      ...templates[0],
      name: "",
      description: "",
      code: "SFT-" + String(shifts.length + 1).padStart(3, "0"),
    };
  const title =
    mode === "create"
      ? "Create Shift"
      : mode === "edit"
        ? "Edit Shift"
        : mode === "assignment"
          ? "Shift Assignment"
          : "All Shifts";
  async function save(form: FormData) {
    setBusy(true);
    setError("");
    const shift = {
      breakMinutes: editing?.breakMinutes,
      graceMinutes: editing?.graceMinutes,
      weekdays: editing?.weekdays,
      timezone: editing?.timezone,
      name: form.get("name"),
      code: form.get("code"),
      description: form.get("description"),
      type: form.get("type"),
      start: form.get("start"),
      end: form.get("end"),
      status: form.get("status"),
      employees: form.getAll("employees"),
    };
    try {
      await submit({ action: "shift", id: editing?.id, shift });
      router.push(path);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6 text-white">
      <header className="flex flex-wrap items-center gap-5">
        <Clock
          size={60}
          className="rounded-xl bg-[#0b3924] p-4 text-green-300"
        />
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="text-white/75">
            Create, manage and assign work shifts for your team.
          </p>
        </div>
        {mode === "shifts" && (
          <>
            <button
              className={control + " flex gap-2"}
              onClick={() => setShowTemplates(!showTemplates)}
            >
              <Calendar size={20} />
              Shift Templates
            </button>
            <Link href={path + "/create"} className={primary}>
              <Plus size={20} />
              Create Shift
            </Link>
          </>
        )}
      </header>
      {showTemplates && (
        <div className={panel + " flex flex-wrap gap-3 p-4"}>
          {templates.map((t) => (
            <Link
              key={t.type}
              className={control}
              href={path + "/create?template=" + t.type}
            >
              {t.name}
            </Link>
          ))}
        </div>
      )}
      {mode !== "shifts" ? (
        <section className={panel + " space-y-4 p-6"}>
          {mode !== "create" && (
            <select
              className={control}
              value={editing?.id || ""}
              onChange={(e) =>
                router.replace(path + "/" + mode + "?id=" + e.target.value)
              }
            >
              <option value="">Select shift</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {(mode === "create" || editing) && (
            <form
              key={editing?.id || template?.type}
              action={save}
              className="grid gap-4 sm:grid-cols-2 [color-scheme:dark]"
            >
              {(
                [
                  "name",
                  "code",
                  "description",
                  "start",
                  "end",
                  "type",
                  "status",
                ] as const
              ).map((key) => (
                <label
                  key={key}
                  className={
                    "grid gap-2 capitalize " +
                    (mode === "assignment" ? "hidden" : "")
                  }
                >
                  {key}
                  {key === "status" || key === "type" ? (
                    <select
                      name={key}
                      className={control}
                      defaultValue={initial[key]}
                    >
                      {(key === "status"
                        ? ["Active", "Draft", "Inactive"]
                        : templates.map((t) => t.type)
                      ).map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={key}
                      required={key !== "description"}
                      type={key === "start" || key === "end" ? "time" : "text"}
                      className={control}
                      defaultValue={initial[key]}
                    />
                  )}
                </label>
              ))}
              <fieldset className="sm:col-span-2">
                <legend className="mb-3 font-bold">Assigned Employees</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {members.map((m) => (
                    <label key={m.id}>
                      <input
                        type="checkbox"
                        name="employees"
                        value={m.id}
                        defaultChecked={initial.employees.includes(m.id)}
                      />{" "}
                      {m.name}
                    </label>
                  ))}
                </div>
              </fieldset>
              {error && (
                <p role="alert" className="text-red-300">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-3 sm:col-span-2">
                <Link href={path} className={control}>
                  Cancel
                </Link>
                <button className={primary} disabled={busy}>
                  Save Shift
                </button>
              </div>
            </form>
          )}
        </section>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            {(
              [
                [Calendar, "Total Shifts", shifts.length],
                [Users, "Active Assignments", assigned.length],
                [Stack, "Coverage Today", coverage + "%"],
              ] as const
            ).map(([Icon, label, count], i) => (
              <div
                key={label}
                className={panel + " flex items-center gap-5 px-5 py-4"}
              >
                <Icon
                  size={58}
                  className="rounded-xl bg-[#0b3924] p-4 text-green-300"
                />
                <div>
                  <b>{label}</b>
                  <p className="text-3xl font-bold">{count}</p>
                </div>
                <div className="ml-auto text-right text-xs text-green-300">
                  {i === 0 ? (
                    "+" +
                    shifts.filter((s) =>
                      s.created.startsWith(data.today.slice(0, 7)),
                    ).length +
                    " this month"
                  ) : i === 1 ? (
                    scheduled.length + " employees"
                  ) : (
                    <>
                      {duty.length} / {scheduled.length} On Duty
                      <div className="mt-2 h-2 w-28 rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-green-500"
                          style={{ width: coverage + "%" }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
          <nav className="flex flex-wrap gap-3">
            {tabs.map((label, i) => (
              <button
                key={label}
                onClick={() => setTab(i)}
                className={
                  control +
                  (tab === i ? " !border-green-500 !bg-[#074425]" : "")
                }
              >
                {label}
              </button>
            ))}
          </nav>
          <section className={panel + " overflow-hidden text-sm"}>
            {tab === 4 ? (
              <div className="p-5">
                {data.records
                  .filter((r) => r.kind === "shift")
                  .map((r) => (
                    <p key={r.id}>
                      {r.day} {r.detail} {r.status}
                    </p>
                  ))}
                {!data.records.some((r) => r.kind === "shift") &&
                  "No shift requests."}
              </div>
            ) : tab === 2 ? (
              <div className="space-y-4 p-5">
                <input
                  type="month"
                  aria-label="Month"
                  className={control + " [color-scheme:dark]"}
                  value={month}
                  onChange={(e) => {
                    if (e.target.value) setMonth(e.target.value);
                  }}
                />
                <div className="grid grid-cols-7 gap-2">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                    (d) => (
                      <b key={d}>{d}</b>
                    ),
                  )}
                  {Array.from(
                    { length: (first.getUTCDay() + 6) % 7 },
                    (_, i) => (
                      <div key={i} />
                    ),
                  )}
                  {Array.from({ length: days }, (_, i) => {
                    const day = month + "-" + String(i + 1).padStart(2, "0");
                    return (
                      <div
                        key={day}
                        className="min-h-20 rounded-lg bg-white/5 p-2"
                      >
                        <b>{i + 1}</b>
                        {shifts
                          .filter(
                            (s) => s.status === "Active" && s.created <= day && (!s.weekdays || s.weekdays.includes((new Date(day).getUTCDay()+6)%7)),
                          )
                          .map((s) => (
                            <p key={s.id} className="text-xs text-green-300">
                              {s.name} {s.start}
                            </p>
                          ))}
                        {data.records
                          .filter((r) => r.kind === "shift" && r.day === day)
                          .map((r) => (
                            <p key={r.id}>{r.detail}</p>
                          ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : tab !== 0 ? (
              <div className="space-y-3 p-5">
                {shifts.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between border-b border-white/10 py-3"
                  >
                    <b>{s.name}</b>
                    <span>
                      {tab === 1
                        ? staff(s.employees)
                            .map((m) => m.name)
                            .join(", ") || "Unassigned"
                        : staff(s.employees).filter((m) => duty.includes(m.id))
                            .length +
                          " / " +
                          staff(s.employees).length +
                          " On Duty"}
                    </span>
                    <Link
                      href={path + "/assignment?id=" + s.id}
                      className={control}
                    >
                      Shift Assignment
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-4 p-4">
                  <label
                    className={
                      control + " flex min-w-60 flex-1 items-center gap-2"
                    }
                  >
                    <MagnifyingGlass size={20} />
                    <input
                      className="w-full bg-transparent"
                      placeholder="Search shifts by name or code..."
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setPage(1);
                      }}
                    />
                  </label>
                  {(
                    [
                      ["Department", department, setDepartment, departments],
                      [
                        "Status",
                        status,
                        setStatus,
                        ["Active", "Draft", "Inactive"],
                      ],
                      [
                        "Shift Type",
                        type,
                        setType,
                        templates.map((t) => t.type),
                      ],
                    ] as const
                  ).map(([label, value, set, options]) => (
                    <select
                      key={label}
                      aria-label={label}
                      className={control}
                      value={value}
                      onChange={(e) => {
                        set(e.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="">{label}: All</option>
                      {options.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  ))}
                  <button
                    className="ml-auto flex gap-2"
                    onClick={() => {
                      setQuery("");
                      setStatus("");
                      setType("");
                      setDepartment("");
                      setPage(1);
                      setSelected([]);
                    }}
                  >
                    <ArrowCounterClockwise size={18} />
                    Reset
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px] text-left [&_td]:p-3 [&_th]:p-3">
                    <thead className="bg-white/5">
                      <tr>
                        <th>
                          <input
                            type="checkbox"
                            aria-label="Select all"
                            checked={
                              shown.length > 0 &&
                              shown.every((s) => selected.includes(s.id))
                            }
                            onChange={(e) =>
                              setSelected(
                                e.target.checked ? shown.map((s) => s.id) : [],
                              )
                            }
                          />
                        </th>
                        <th>
                          <button onClick={() => setReverse(!reverse)}>
                            Shift Name {reverse ? "↓" : "↑"}
                          </button>
                        </th>
                        {[
                          "Code",
                          "Timings",
                          "Duration",
                          "Assigned Employees",
                          "Departments",
                          "Status",
                          "Actions",
                        ].map((t) => (
                          <th key={t}>{t}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((s) => {
                        const index = templates.findIndex(
                          (t) => t.type === s.type,
                        );
                        const Icon = icons[index] || Clock;
                        const team = staff(s.employees);
                        return (
                          <tr key={s.id} className="border-t border-white/10">
                            <td>
                              <input
                                type="checkbox"
                                aria-label={s.name}
                                checked={selected.includes(s.id)}
                                onChange={(e) =>
                                  setSelected(
                                    e.target.checked
                                      ? [...selected, s.id]
                                      : selected.filter((id) => id !== s.id),
                                  )
                                }
                              />
                            </td>
                            <td>
                              <div className="flex items-center gap-3">
                                <Icon
                                  size={40}
                                  className={"rounded-lg p-2 " + colors[index]}
                                />
                                <div>
                                  <b>{s.name}</b>
                                  <p className="text-xs text-white/70">
                                    {s.description}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="rounded-md bg-white/10 p-2">
                                {s.code}
                              </span>
                            </td>
                            <td className="whitespace-nowrap">
                              <Clock className="mr-2 inline" />
                              {timeLabel(s.start)} – {timeLabel(s.end)}
                            </td>
                            <td>{duration(s.start, s.end)}</td>
                            <td>
                              <div className="flex items-center -space-x-1">
                                {team.slice(0, 3).map((m) => (
                                  <Avatar
                                    key={m.id}
                                    size={32}
                                    src={m.avatar}
                                    className="bg-[#d4e9df] text-black"
                                  >
                                    {m.name
                                      .split(" ")
                                      .slice(0, 2)
                                      .map((n) => n[0])
                                      .join("")}
                                  </Avatar>
                                ))}
                                {team.length > 3 && (
                                  <span className="rounded-full bg-white/10 p-2">
                                    +{team.length - 3}
                                  </span>
                                )}
                                {!team.length && "Unassigned"}
                              </div>
                            </td>
                            <td>
                              {[
                                ...new Set(
                                  team.map((m) => m.department).filter(Boolean),
                                ),
                              ].join(", ") || "—"}
                            </td>
                            <td>
                              <span
                                className={
                                  "rounded-full px-3 py-1 " +
                                  (s.status === "Active"
                                    ? "bg-green-500/15 text-green-300"
                                    : s.status === "Draft"
                                      ? "bg-yellow-500/15 text-yellow-300"
                                      : "bg-white/10")
                                }
                              >
                                ● {s.status}
                              </span>
                            </td>
                            <td>
                              <details className="relative">
                                <summary
                                  className="cursor-pointer list-none"
                                  aria-label="Actions"
                                >
                                  <DotsThreeVertical size={24} />
                                </summary>
                                <div
                                  className={
                                    panel +
                                    " absolute right-0 bottom-full z-10 w-44 p-2"
                                  }
                                >
                                  {["edit", "assignment"].map((key, i) => (
                                    <Link
                                      className="block p-2 hover:bg-white/10"
                                      key={key}
                                      href={path + "/" + key + "?id=" + s.id}
                                    >
                                      {i ? "Shift Assignment" : "Edit Shift"}
                                    </Link>
                                  ))}
                                </div>
                              </details>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {!rows.length && (
                  <p className="p-6 text-center text-white/65">
                    No shifts found. Create a shift or choose a template.
                  </p>
                )}
                <footer className="flex items-center gap-3 border-t border-white/10 p-4">
                  <span className="mr-auto">
                    Showing {rows.length ? (page - 1) * 5 + 1 : 0} –{" "}
                    {Math.min(page * 5, rows.length)} of {rows.length} shifts
                  </span>
                  <button
                    className={control + " disabled:opacity-50"}
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <b className={primary}>{page}</b>
                  <button
                    className={control + " disabled:opacity-50"}
                    disabled={page * 5 >= rows.length}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </footer>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
