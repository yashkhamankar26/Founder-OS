"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ArrowsDownUp,
  ArrowClockwise,
  Buildings,
  CalendarDots,
  CaretLeft,
  CaretRight,
  Clock,
  DotsThreeVertical,
  DownloadSimple,
  Eye,
  Fingerprint,
  MagnifyingGlass,
  Stack,
  User,
  UserMinus,
  Warning,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { errorMessage } from "@/lib/api";
import { control, panel, useHr } from "../../hr-shell";

import { tones, primary, timeLabel, hours } from "../attendance-utils";

export default function DailyAttendance() {
  const { data, base, submit, refresh } = useHr();
  const [date, setDate] = useState("");
  const day = date || data.today;
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(8);
  const [sort, setSort] = useState(0);
  const [marking, setMarking] = useState(useSearchParams().has("add"));
  const [presence, setPresence] = useState("Present");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const records = data.records.filter((row) => row.day === day);
  const members = data.members
    .filter((m) => m.status === "Active")
    .map((member) => {
      const record = records.find(
        (row) => row.employee === member.id && row.kind === "attendance",
      );
      const leave = records.some(
        (row) =>
          row.employee === member.id &&
          row.kind === "leave" &&
          row.status === "Approved",
      );
      const state = leave
        ? "On Leave"
        : record?.late
          ? "Late"
          : record?.presence || "Not Recorded";
      const start =
        state === "Present" || state === "Late" ? record?.checkIn : undefined;
      const end = start ? record?.checkOut : undefined;
      return {
        ...member,
        state,
        start,
        end,
        duration: hours(start, end),
        lateMinutes: record?.lateMinutes,
      };
    });
  const departments = [
    ...new Set(members.map((m) => m.department || "Unassigned")),
  ];
  const filtered = members.filter(
    (m) =>
      (!department || (m.department || "Unassigned") === department) &&
      (!status || m.state === status) &&
      [m.name, m.employeeId].some((value) =>
        value?.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  if (sort) filtered.sort((a, b) => sort * a.name.localeCompare(b.name));
  const count = (state: string) =>
    members.filter((m) => m.state === state).length;
  const suffix = day === data.today ? " Today" : "";
  const cards = [
    ["Present" + suffix, count("Present") + count("Late"), User, tones.Present],
    ["Absent" + suffix, count("Absent"), UserMinus, tones.Absent],
    ["On Leave", count("On Leave"), CalendarDots, tones.Late],
    ["Late Arrivals", count("Late"), Clock, tones["On Leave"]],
    [
      "Pending Corrections",
      records.filter((r) => r.kind === "correction" && r.status === "Pending")
        .length,
      Warning,
      "bg-[#19334d] text-[#57bfff]",
    ],
  ] as const;
  const pages = Math.ceil(filtered.length / size);
  const current = Math.min(page, pages || 1);
  const offset = (current - 1) * size;
  const visible = filtered.slice(offset, offset + size);
  const checked =
    visible.length > 0 && visible.every((m) => selected.includes(m.id));
  function resetSelection() {
    setPage(1);
    setSelected([]);
    setMarking(false);
    setError("");
  }
  function mark(ids: string[]) {
    setSelected(ids);
    setPresence("Present");
    setMarking(true);
    setError("");
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const late = presence === "Late";
    setBusy(true);
    setError("");
    try {
      await submit({
        action: "markAttendance",
        day,
        employees: selected,
        presence: late ? "Present" : presence,
        late,
        checkIn: form.get("checkIn") || undefined,
        checkOut: form.get("checkOut") || undefined,
        lateMinutes: form.get("lateMinutes")
          ? Number(form.get("lateMinutes"))
          : undefined,
      });
      setMarking(false);
      setSelected([]);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  function exportRows() {
    const rows = [
      [
        "Date",
        "Employee",
        "Employee ID",
        "Department",
        "Check-In",
        "Check-Out",
        "Work Hours",
        "Status",
      ],
      ...filtered.map((m) => [
        day,
        m.name,
        m.employeeId,
        m.department,
        m.start,
        m.end,
        m.duration,
        m.state,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map(
            (cell) =>
              '"' +
              (cell || "").replace(/^\s*[=+@-]/, "'$&").replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv" }),
    );
    link.download = "attendance-" + day + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const existing =
    selected.length === 1
      ? members.find((m) => m.id === selected[0])
      : undefined;
  return (
    <div className="space-y-3 pt-2 text-sm">
      <header className="mb-5 flex items-center gap-5">
        <span className="grid size-[68px] place-items-center rounded-xl bg-[#19334d] text-[#57bfff]">
          <CalendarDots size={38} />
        </span>
        <div>
          <h1 className="text-[30px] font-bold leading-tight">
            Daily Attendance
          </h1>
          <p className="text-base text-white/80">
            Track today&apos;s employee attendance, working hours and status.
          </p>
        </div>
      </header>
      <nav className={panel + " flex w-fit flex-wrap p-0.5 font-semibold"}>
        {[
          "Daily Attendance",
          "Attendance Records",
          "Attendance Corrections",
          "Reports",
        ].map((label, i) => (
          <Link
            key={label}
            className={
              "rounded-lg px-7 py-2 text-[15px] " +
              (i === 0
                ? "border-b-2 border-green-500 bg-[#074425] text-green-300"
                : "hover:bg-white/10")
            }
            href={
              base +
              [
                "attendance/daily",
                "attendance/logs",
                "attendance/regularization",
                "reports",
              ][i]
            }
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className={panel + " flex flex-wrap items-end gap-4 px-4 py-2"}>
        <label
          className={control + " relative flex min-h-10 items-center gap-3"}
        >
          <CalendarDots size={22} />
          {new Date(day + "T00:00:00Z").toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })}
          <input
            type="date"
            aria-label="Attendance date"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            value={day}
            max={data.today}
            onClick={(e) => e.currentTarget.showPicker?.()}
            onChange={(e) => {
              setDate(e.target.value);
              resetSelection();
            }}
          />
        </label>
        {(
          [
            ["Department", department, setDepartment, departments, Buildings],
            ["Status", status, setStatus, Object.keys(tones), Stack],
          ] as const
        ).map(([label, value, set, items, Icon]) => (
          <label key={label} className="grid gap-1 font-medium">
            {label}
            <span className={control + " flex items-center gap-3"}>
              <Icon size={20} />
              <select
                className="w-48 bg-[#171b1f]"
                value={value}
                onChange={(e) => {
                  set(e.target.value);
                  resetSelection();
                }}
              >
                <option value="">
                  {label === "Department" ? "All Departments" : "All Status"}
                </option>
                {items.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </span>
          </label>
        ))}
        <button
          aria-label="Refresh attendance"
          className={control + " ml-auto"}
          onClick={() =>
            void refresh().catch((reason) => setError(errorMessage(reason)))
          }
        >
          <ArrowClockwise size={21} />
        </button>
        <button
          className={primary}
          disabled={busy}
          onClick={() => mark(selected)}
        >
          <Fingerprint size={21} />
          Mark Attendance
        </button>
        <button
          className={control + " flex items-center gap-2 font-semibold"}
          onClick={exportRows}
        >
          <DownloadSimple size={21} />
          Export
        </button>
      </div>
      {marking && (
        <form
          className={panel + " flex flex-wrap items-end gap-3 p-4"}
          onSubmit={save}
        >
          <label className="grid gap-1">
            Employees ({selected.length})
            <select
              multiple
              required
              className={control}
              value={selected}
              onChange={(e) =>
                setSelected(
                  Array.from(
                    e.target.selectedOptions,
                    (option) => option.value,
                  ),
                )
              }
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            Status
            <select
              className={control}
              value={presence}
              onChange={(e) => setPresence(e.target.value)}
            >
              {["Present", "Late", "Absent", "On Leave"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          {(presence === "Present" || presence === "Late") && (
            <>
              <label className="grid gap-1">
                Check-In
                <input
                  className={control}
                  type="time"
                  name="checkIn"
                  defaultValue={existing?.start}
                />
              </label>
              <label className="grid gap-1">
                Check-Out
                <input
                  className={control}
                  type="time"
                  name="checkOut"
                  defaultValue={existing?.end}
                />
              </label>
              {presence === "Late" && (
                <label className="grid gap-1">
                  Late minutes
                  <input
                    className={control}
                    type="number"
                    min={1}
                    max={1439}
                    name="lateMinutes"
                    defaultValue={existing?.lateMinutes}
                  />
                </label>
              )}
            </>
          )}
          <button className={primary} disabled={busy || !selected.length}>
            Save Attendance
          </button>
          <button
            type="button"
            className={control}
            onClick={() => setMarking(false)}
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
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {cards.map(([label, value, Icon, color], i) => (
          <div
            key={label}
            className={panel + " flex items-start gap-4 px-5 py-4"}
          >
            <span
              className={
                color + " grid size-12 shrink-0 place-items-center rounded-xl"
              }
            >
              <Icon size={28} />
            </span>
            <div>
              <span className="text-[15px] font-medium">{label}</span>
              <b className="block text-[28px] leading-tight">{value}</b>
              <p className="text-white/75">
                {i === 4
                  ? "Needs review"
                  : Math.round((value / (members.length || 1)) * 100) +
                    "% of " +
                    members.length +
                    " employees"}
              </p>
            </div>
          </div>
        ))}
      </div>
      <section className={panel + " space-y-3 px-4 py-3"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">
            Employee Attendance ({filtered.length})
          </h2>
          <label className={control + " flex w-[350px] items-center gap-3"}>
            <MagnifyingGlass size={20} />
            <input
              className="w-full bg-transparent outline-none"
              placeholder="Search by name or employee ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetSelection();
              }}
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left">
            <thead className="bg-[#24282c]">
              <tr>
                <th className="px-3">
                  <input
                    type="checkbox"
                    aria-label="Select this page"
                    checked={checked}
                    onChange={() =>
                      setSelected(
                        checked
                          ? selected.filter(
                              (id) => !visible.some((m) => m.id === id),
                            )
                          : [
                              ...new Set([
                                ...selected,
                                ...visible.map((m) => m.id),
                              ]),
                            ],
                      )
                    }
                  />
                </th>
                <th className="px-3 py-2.5">
                  <button
                    className="flex items-center gap-2"
                    onClick={() => setSort(sort === 1 ? -1 : 1)}
                  >
                    Employee <ArrowsDownUp />
                  </button>
                </th>
                {[
                  "Employee ID",
                  "Department",
                  "Check-In",
                  "Check-Out",
                  "Work Hours",
                  "Status",
                  "Actions",
                ].map((label) => (
                  <th key={label} className="px-2">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((m) => (
                <tr key={m.id} className="border-b border-white/10">
                  <td className="px-3">
                    <input
                      type="checkbox"
                      aria-label={"Select " + m.name}
                      checked={selected.includes(m.id)}
                      onChange={() =>
                        setSelected(
                          selected.includes(m.id)
                            ? selected.filter((id) => id !== m.id)
                            : [...selected, m.id],
                        )
                      }
                    />
                  </td>
                  <td className="px-3 py-1">
                    <Link
                      className="flex items-center gap-3 font-semibold"
                      href={base + "employees/" + encodeURIComponent(m.id)}
                    >
                      <Avatar src={m.avatar} size={34} className="bg-[#225fb9]">
                        {m.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase()}
                      </Avatar>
                      {m.name}
                    </Link>
                  </td>
                  <td className="px-2">{m.employeeId || "—"}</td>
                  <td className="px-2">{m.department || "—"}</td>
                  <td className="px-2">{timeLabel(m.start)}</td>
                  <td className="px-2">{timeLabel(m.end)}</td>
                  <td className="px-2">{m.duration}</td>
                  <td className="px-2">
                    <span
                      className={
                        tones[m.state] +
                        " rounded-full px-3 py-1 text-xs font-semibold"
                      }
                    >
                      ● {m.state}
                      {m.state === "Late" && m.lateMinutes
                        ? " (" + m.lateMinutes + "m)"
                        : ""}
                    </span>
                  </td>
                  <td className="px-2">
                    <div className="flex items-center gap-5">
                      <Link
                        aria-label={"View " + m.name}
                        href={base + "employees/" + encodeURIComponent(m.id)}
                      >
                        <Eye size={20} />
                      </Link>
                      <button
                        aria-label={"Mark attendance for " + m.name}
                        onClick={() => mark([m.id])}
                      >
                        <DotsThreeVertical size={21} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && (
          <p className="py-4 text-center">No matching employees.</p>
        )}
        <footer className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
          <span className="mr-auto">
            Showing {visible.length ? offset + 1 : 0}–{offset + visible.length}{" "}
            of {filtered.length} employees
          </span>
          <select
            aria-label="Rows per page"
            className={control}
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[8, 16, 24, 50].map((n) => (
              <option key={n} value={n}>
                {n} per page
              </option>
            ))}
          </select>
          <button
            className={control}
            aria-label="Previous page"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            <CaretLeft />
          </button>
          {Array.from(
            { length: Math.min(5, pages) },
            (_, i) => Math.max(1, Math.min(current - 2, pages - 4)) + i,
          ).map((n) => (
            <button
              key={n}
              className={control + (n === current ? " !bg-[#00b947]" : "")}
              onClick={() => setPage(n)}
            >
              {n}
            </button>
          ))}
          <button
            className={control}
            aria-label="Next page"
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
          >
            <CaretRight />
          </button>
        </footer>
      </section>
    </div>
  );
}
