"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowsDownUp,
  CalendarDots,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Clock,
  DownloadSimple,
  Eye,
  Laptop,
  MagnifyingGlass,
  MapPin,
  Stack,
  TreeStructure,
  UserPlus,
  Users,
  XCircle,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import { control, panel, useHr } from "../../hr-shell";
import { hours, minutes, primary, timeLabel, tones } from "../attendance-utils";

const format = (day: string) =>
  new Date(day + "T00:00:00Z").toLocaleDateString("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
const columns = [
  "Employee",
  "Employee ID",
  "Date",
  "Check-in",
  "Check-out",
  "Total Hours",
  "Location / Device",
  "Status",
  "Action",
];
const tile = "grid size-12 shrink-0 place-items-center rounded-xl ";
const blue = "bg-[#19334d] text-[#57bfff]";

export default function AttendanceLogs() {
  const { data, base } = useHr();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ column: 2, direction: -1 });
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState("");
  const end = to || data.today;
  const start =
    from || new Date(Date.parse(end) - 6 * 86400000).toISOString().slice(0, 10);
  const members = new Map(data.members.map((m) => [m.id, m]));
  const entries = new Map<string, (typeof data.records)[number]>();
  for (const row of data.records) {
    if (!row.employee || row.day < start || row.day > end) continue;
    const key = row.day + ":" + row.employee;
    if (row.kind === "leave" && row.status === "Approved")
      entries.set(key, row);
    if (row.kind === "attendance" && entries.get(key)?.kind !== "leave")
      entries.set(key, row);
  }
  const rows = [...entries.values()]
    .map((row) => {
      const member = members.get(row.employee!);
      const state =
        row.kind === "leave"
          ? "On Leave"
          : row.late
            ? "Late"
            : row.presence || "Not Recorded";
      const duration =
        row.checkIn && row.checkOut
          ? minutes(row.checkOut) - minutes(row.checkIn)
          : null;
      return { ...row, member, state, duration, location: row.location || member?.location };
    })
    .filter(
      (row) =>
        (!department || row.member?.department === department) &&
        (!location || row.location === location) &&
        (!status || row.state === status) &&
        [row.member?.name, row.member?.employeeId].some((v) =>
          (v || "").toLowerCase().includes(search.trim().toLowerCase()),
        ),
    );
  const sortValue = (row: (typeof rows)[number]) =>
    [row.day, row.checkIn, row.checkOut, row.duration][sort.column - 2];
  rows.sort((a, b) => {
    const x = sortValue(a),
      y = sortValue(b);
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return (
      sort.direction *
      (typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y)))
    );
  });
  const durations = rows.flatMap((row) =>
    row.duration === null ? [] : [row.duration],
  );
  const avg = Math.round(
    durations.reduce((sum, n) => sum + n, 0) / (durations.length || 1),
  );
  const cards = [
    ["Total Employees", data.total, Users, blue],
    ["Present Today", data.current.present, CheckCircle, tones.Present],
    ["Absent Today", data.current.absent, XCircle, tones.Absent],
    ["On Leave", data.current.leave, CalendarDots, tones["On Leave"]],
    [
      "Avg. Working Hours",
      durations.length
        ? Math.floor(avg / 60) + "h " + String(avg % 60).padStart(2, "0") + "m"
        : "—",
      Clock,
      blue,
    ],
  ] as const;
  const pages = Math.ceil(rows.length / 8);
  const current = Math.min(page, pages || 1);
  const offset = (current - 1) * 8;
  const visible = rows.slice(offset, offset + 8);
  const checked =
    visible.length > 0 && visible.every((row) => selected.includes(row.id));
  const selectedRow = rows.find((row) => row.id === detail);
  const range = format(start) + " – " + format(end);
  function reset() {
    setPage(1);
    setSelected([]);
    setDetail("");
  }
  function exportLogs() {
    const table = [
      columns.slice(0, -1),
      ...rows
        .filter((r) => !selected.length || selected.includes(r.id))
        .map((r) => [
          r.member?.name,
          r.member?.employeeId,
          r.day,
          r.checkIn,
          r.checkOut,
          hours(r.checkIn, r.checkOut),
          r.location,
          r.state,
        ]),
    ];
    const csv = table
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
    link.download = "attendance-" + start + "-" + end + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <div className="space-y-6 pt-2 text-sm">
      <header className="flex flex-wrap items-center gap-4">
        <span className={tile + blue + " !size-[68px]"}>
          <CalendarDots size={36} />
        </span>
        <div className="mr-auto">
          <h1 className="text-[30px] font-bold leading-tight">
            Attendance Logs
          </h1>
          <p className="text-base text-white/80">
            Track daily attendance, work hours and employee presence records.
          </p>
        </div>
        <button
          onClick={exportLogs}
          disabled={!rows.length}
          className={
            control +
            " flex items-center gap-3 !px-5 !py-3 font-semibold disabled:opacity-50"
          }
        >
          <DownloadSimple size={22} />
          Export{selected.length ? " (" + selected.length + ")" : ""}
        </button>
        <Link
          href={base + "attendance/daily?add=1"}
          className={primary + " !px-5 !py-3"}
        >
          <UserPlus size={22} />
          Mark Attendance
        </Link>
      </header>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {cards.map(([label, value, Icon, color], i) => (
          <div
            key={label}
            className={panel + " flex items-center gap-4 px-4 py-4"}
          >
            <span className={tile + color}>
              <Icon size={29} />
            </span>
            <div>
              <span className="text-[15px] font-medium">{label}</span>
              <div className="flex flex-wrap items-center gap-3">
                <b className="text-[27px] leading-tight">{value}</b>
                {i > 0 && i < 4 && (
                  <span
                    className={
                      color + " rounded-full px-2 py-1 text-xs font-semibold"
                    }
                  >
                    {i === 1 ? "↑" : "↓"}{" "}
                    {data.total
                      ? ((Number(value) / data.total) * 100).toFixed(1)
                      : 0}
                    %
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <details className="relative">
          <summary
            className={
              control + " flex cursor-pointer items-center gap-3 list-none"
            }
          >
            <CalendarDots size={20} />
            {range} <CaretRight className="rotate-90" />
          </summary>
          <div
            className={panel + " absolute z-10 mt-1 grid gap-3 p-4 shadow-xl"}
          >
            <label>
              From{" "}
              <input
                className={control}
                type="date"
                max={end}
                value={start}
                onChange={(e) => {
                  if (e.target.value && e.target.value <= end) {
                    setFrom(e.target.value);
                    reset();
                  }
                }}
              />
            </label>
            <label>
              To{" "}
              <input
                className={control}
                type="date"
                min={start}
                max={data.today}
                value={end}
                onChange={(e) => {
                  if (
                    e.target.value &&
                    e.target.value >= start &&
                    e.target.value <= data.today
                  ) {
                    setTo(e.target.value);
                    reset();
                  }
                }}
              />
            </label>
          </div>
        </details>
        {(
          [
            [
              "All Departments",
              department,
              setDepartment,
              data.members.map((m) => m.department),
              TreeStructure,
            ],
            [
              "All Status",
              status,
              setStatus,
              ["Present", "Absent", "On Leave", "Late"],
              Stack,
            ],
            [
              "All Locations",
              location,
              setLocation,
              [...data.members.map((m) => m.location), ...data.records.map(r => r.location)],
              MapPin,
            ],
          ] as const
        ).map(([label, value, set, items, Icon]) => (
          <label
            key={label}
            className={control + " flex flex-1 items-center gap-3"}
          >
            <Icon size={20} />
            <select
              aria-label={label}
              className="min-w-36 flex-1 bg-[#171b1f]"
              value={value}
              onChange={(e) => {
                set(e.target.value);
                reset();
              }}
            >
              <option value="">{label}</option>
              {[...new Set(items.filter(Boolean))].sort().map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        ))}
        <label
          className={control + " flex min-w-[300px] flex-1 items-center gap-3"}
        >
          <MagnifyingGlass size={20} />
          <input
            className="w-full bg-transparent outline-none"
            placeholder="Search by name or employee ID..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              reset();
            }}
          />
        </label>
      </div>
      <section className={panel + " space-y-4 p-4"}>
        <div>
          <h2 className="text-xl font-bold">
            Attendance Records ({rows.length})
          </h2>
          <p className="text-white/80">Showing attendance logs for {range}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left">
            <thead className="bg-[#24282c]">
              <tr>
                <th className="px-3">
                  <input
                    type="checkbox"
                    aria-label="Select page"
                    checked={checked}
                    onChange={() =>
                      setSelected(
                        checked
                          ? selected.filter(
                              (id) => !visible.some((row) => row.id === id),
                            )
                          : [
                              ...new Set([
                                ...selected,
                                ...visible.map((row) => row.id),
                              ]),
                            ],
                      )
                    }
                  />
                </th>
                {columns.map((label, i) => (
                  <th key={label} className="px-2 py-2.5">
                    {i >= 2 && i <= 5 ? (
                      <button
                        className="flex items-center gap-2"
                        onClick={() => {
                          setSort({
                            column: i,
                            direction: sort.column === i ? -sort.direction : 1,
                          });
                          setPage(1);
                        }}
                      >
                        {label}
                        <ArrowsDownUp
                          className={sort.column === i ? "text-green-300" : ""}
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
              {visible.map((row) => (
                <tr key={row.id} className="border-b border-white/10">
                  <td className="px-3">
                    <input
                      type="checkbox"
                      aria-label={"Select " + row.member?.name + " " + row.day}
                      checked={selected.includes(row.id)}
                      onChange={() =>
                        setSelected(
                          selected.includes(row.id)
                            ? selected.filter((id) => id !== row.id)
                            : [...selected, row.id],
                        )
                      }
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center gap-3">
                      <Avatar
                        size={36}
                        src={row.member?.avatar}
                        className="bg-[#225fb9] font-bold"
                      >
                        {row.member?.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase()}
                      </Avatar>
                      <div>
                        <strong className="block">
                          {row.member?.name || "—"}
                        </strong>
                        <span className="text-xs text-white/70">
                          {row.member?.title}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-2">{row.member?.employeeId || "—"}</td>
                  <td className="px-2">{format(row.day)}</td>
                  <td className="px-2">{timeLabel(row.checkIn)}</td>
                  <td className="px-2">{timeLabel(row.checkOut)}</td>
                  <td className="px-2">{hours(row.checkIn, row.checkOut)}</td>
                  <td className="px-2">
                    {row.checkIn && row.location ? (
                      <div className="flex items-center gap-2">
                        <Laptop size={19} />
                        <span>
                          {row.location}
                          <small className="block text-white/60">—</small>
                        </span>
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-2">
                    <span
                      className={
                        tones[row.state] +
                        " rounded-full px-3 py-1 text-xs font-semibold"
                      }
                    >
                      ● {row.state}
                    </span>
                  </td>
                  <td className="px-2">
                    <button
                      className="flex items-center gap-2 rounded-lg border border-[#57bfff]/40 px-3 py-1 text-[#57bfff]"
                      onClick={() => setDetail(row.id)}
                    >
                      <Eye size={18} />
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <p className="py-5 text-center text-white/70">
            No attendance records found.
          </p>
        )}
        <footer className="flex flex-wrap items-center gap-2">
          <span className="mr-auto">
            Showing {rows.length ? offset + 1 : 0}–{offset + visible.length} of{" "}
            {rows.length} records
          </span>
          <button
            className={control}
            disabled={current === 1}
            aria-label="Previous page"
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
          {pages > 5 && current < pages - 2 && (
            <>
              …
              <button className={control} onClick={() => setPage(pages)}>
                {pages}
              </button>
            </>
          )}
          <button
            className={control}
            disabled={current >= pages}
            aria-label="Next page"
            onClick={() => setPage(current + 1)}
          >
            <CaretRight />
          </button>
        </footer>
      </section>
      {selectedRow && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <section
            role="dialog"
            aria-label="Attendance details"
            className={panel + " w-full max-w-md space-y-3 p-5"}
          >
            <h2 className="text-xl font-bold">
              {selectedRow.member?.name} · {format(selectedRow.day)}
            </h2>
            <p>
              {selectedRow.state}{" "}
              {selectedRow.lateMinutes
                ? "(" + selectedRow.lateMinutes + "m)"
                : ""}
            </p>
            <p>
              Check-in {timeLabel(selectedRow.checkIn)} · Check-out{" "}
              {timeLabel(selectedRow.checkOut)}
            </p>
            <p>
              Total Hours {hours(selectedRow.checkIn, selectedRow.checkOut)}
            </p>
            <p>
              {selectedRow.member?.department} ·{" "}
              {selectedRow.location || "—"}
            </p>
            <p>{selectedRow.detail}</p>
            {selectedRow.proof && <a className="block text-sky-300" download href={"/api/founder/workspaces"+base+"attendance/"+selectedRow.id+"/proof"}>{selectedRow.proof.name}</a>}
            <button className={control} onClick={() => setDetail("")}>
              Close
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
