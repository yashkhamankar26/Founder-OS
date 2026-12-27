"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDots,
  CheckCircle,
  Clock,
  User,
  UserMinus,
  Users,
  XCircle,
} from "@phosphor-icons/react";
import HrRecords from "../hr-records";
import { control, panel, useHr } from "../hr-shell";

const date = (day: string) => new Date(day + "T00:00:00Z");
const format = (day: string, year = false) =>
  date(day).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
  });
const percent = (value: number, total: number) =>
  total ? Math.round((value / total) * 1000) / 10 : 0;
const title = "text-xl font-bold tracking-tight";
const link = "text-sm font-semibold text-[#57bfff] hover:underline";
const colors = [
  "bg-[#19334d] text-[#57bfff]",
  "bg-[#0c4026] text-green-300",
  "bg-[#432225] text-red-300",
  "bg-[#493f12] text-yellow-300",
  "bg-[#30284c] text-purple-300",
];

export default function Page() {
  const { data, setStart } = useHr();
  const query = useSearchParams();
  const [details, setDetails] = useState(false);
  const [all, setAll] = useState(false);
  const { today, current, total, week, days, attendance } = data;
  const cards = [
    ["Total Employees", total, Users],
    ["Present Today", current.present, User],
    ["Absent Today", current.absent, UserMinus],
    ["Late Arrivals", current.late, Clock],
    ["On Leave", current.leave, CalendarDots],
  ] as const;
  const scale = Math.max(
    4,
    Math.ceil(
      Math.max(
        total,
        ...week.map((row) => row.present + row.absent + row.leave),
      ) / 4,
    ) * 4,
  );
  const present = percent(current.present, total);
  const activity = data.records
    .filter((row) => row.kind === "attendance" || row.kind === "leave")
    .sort((a, b) => (b.at ?? b.day).localeCompare(a.at ?? a.day));
  const departments = [
    ...(details ? attendance : attendance.slice(0, 6)),
    { ...current, name: "Total", total },
  ];
  const todayDate = date(today);
  const monday = +todayDate - ((todayDate.getUTCDay() + 6) % 7) * 86400000;
  return (
    <div className="space-y-5 pt-2">
      <header className="flex flex-wrap items-center gap-5">
        <span className="grid size-[68px] place-items-center rounded-xl bg-[#19334d] text-[#57bfff]">
          <CalendarDots size={38} />
        </span>
        <div className="mr-auto">
          <h1 className="text-[29px] font-bold leading-tight">
            Attendance Overview
          </h1>
          <p className="text-white/80">
            Track attendance, presence trends and team availability in real
            time.
          </p>
        </div>
        <label className={control + " flex items-center gap-3"}>
          <CalendarDots size={22} />
          <select
            aria-label="Attendance week"
            className="bg-[#171b1f] font-semibold"
            value={days[0]}
            onChange={(e) => setStart(e.target.value)}
          >
            {Array.from({ length: 53 }, (_, i) => {
              const start = new Date(monday - i * 7 * 86400000)
                .toISOString()
                .slice(0, 10);
              const end = new Date(+date(start) + 6 * 86400000)
                .toISOString()
                .slice(0, 10);
              return (
                <option key={start} value={start}>
                  {format(start, true)} – {format(end, true)}
                </option>
              );
            })}
          </select>
        </label>
      </header>
      {query.has("add") && <HrRecords section="attendance" />}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {cards.map(([label, value, Icon], i) => (
          <div
            key={label}
            className={
              panel + " flex min-h-[104px] items-center gap-4 px-4 py-3"
            }
          >
            <span
              className={
                colors[i] +
                " grid size-14 shrink-0 place-items-center rounded-xl"
              }
            >
              <Icon size={34} />
            </span>
            <div className="flex-1">
              <span className="font-medium">{label}</span>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
                <b className="text-[30px] leading-tight">{value}</b>
                {i > 0 && (
                  <span
                    className={
                      colors[i] +
                      " flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold"
                    }
                  >
                    <ArrowUpRight />
                    {percent(value, total)}%
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.62fr_1fr]">
        <section className={panel + " px-5 py-3"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={title}>Weekly Attendance Trend</h2>
            <div className="flex items-center gap-2 text-sm">
              <i className="size-3.5 rounded-full bg-[#00d65a]" />
              Present
              <i className="ml-4 size-3.5 rounded-full bg-[#656d79]" />
              Absent / On Leave
            </div>
          </div>
          <div className="relative mb-11 ml-12 mt-8 h-[156px] border-b border-l border-white/30">
            {[0, 1, 2, 3, 4].map((t) => (
              <div
                key={t}
                className="absolute inset-x-0 border-t border-white/15"
                style={{ bottom: t * 25 + "%" }}
              >
                <span className="absolute right-full mr-3 -translate-y-1/2 text-sm">
                  {(scale * t) / 4}
                </span>
              </div>
            ))}
            <div className="absolute inset-0 flex items-end justify-around">
              {week.map((row, i) => (
                <div
                  key={row.day}
                  className="relative flex h-full w-[13%] max-w-24 flex-col justify-end text-center font-semibold"
                  title={
                    row.present +
                    " present, " +
                    row.absent +
                    " absent, " +
                    row.leave +
                    " on leave"
                  }
                >
                  <div
                    className="flex items-center justify-center rounded-t-lg bg-[#656d79] text-sm"
                    style={{
                      height: ((row.absent + row.leave) / scale) * 100 + "%",
                    }}
                  >
                    {row.absent + row.leave || ""}
                  </div>
                  <div
                    className="flex items-center justify-center rounded-t-md bg-[#00bf49]"
                    style={{ height: (row.present / scale) * 100 + "%" }}
                  >
                    {row.present || ""}
                  </div>
                  <span className="absolute inset-x-0 top-full pt-1 text-sm leading-tight">
                    {["Mon", "Tue", "Wed", "Thu", "Fri"][i]}
                    <span className="block font-normal">{format(row.day)}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className={panel + " px-5 py-3"}>
          <h2 className={title}>Today&apos;s Attendance</h2>
          <div className="flex flex-wrap items-center justify-around gap-6 py-5">
            <div
              className="grid size-[182px] place-items-center rounded-full"
              style={{
                background:
                  "conic-gradient(#00bf49 " + present + "%, #555c65 0)",
              }}
            >
              <div className="grid size-[138px] content-center rounded-full bg-[#121619] text-center">
                <strong className="text-[30px]">{present}%</strong>Present
              </div>
            </div>
            <div className="min-w-40 flex-1 px-2">
              {[1, 2, 4, 3].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 border-b border-white/10 py-2 font-medium"
                >
                  <i
                    className={
                      "size-3 rounded-full " +
                      [
                        "",
                        "bg-green-500",
                        "bg-red-500",
                        "bg-orange-400",
                        "bg-purple-500",
                      ][i]
                    }
                  />
                  {["", "Present", "Absent", "Late", "On Leave"][i]}
                  <b className="ml-auto text-lg">{cards[i][1]}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className={panel + " min-w-0 px-5 py-3"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={title}>Department-wise Attendance (Today)</h2>
            <button className={link} onClick={() => setDetails(!details)}>
              {details ? "Hide Details" : "View Details"}
            </button>
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[580px] text-left text-sm">
              <thead>
                <tr>
                  {[
                    "Department",
                    "Total",
                    "Present",
                    "Absent",
                    "On Leave",
                    "Attendance %",
                  ].map((label) => (
                    <th key={label} className="px-3 py-2">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {departments.map((row, i) => (
                  <tr
                    key={i}
                    className={
                      "border-t border-white/10 " +
                      (i === departments.length - 1
                        ? "bg-white/5 font-bold"
                        : "")
                    }
                  >
                    <td className="px-3 py-1.5">{row.name}</td>
                    <td className="px-3">{row.total}</td>
                    <td className="px-3">{row.present}</td>
                    <td className="px-3">{row.absent}</td>
                    <td className="px-3">{row.leave}</td>
                    <td className="px-3">
                      <div className="flex items-center gap-3">
                        <span className="w-12 text-right">
                          {percent(row.present, row.total)}%
                        </span>
                        <progress
                          className="h-3 w-24 accent-green-500"
                          max={100}
                          value={percent(row.present, row.total)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {details && !query.has("add") && (
            <div className="mt-4">
              <HrRecords section="attendance" />
            </div>
          )}
        </section>
        <section className={panel + " px-5 py-3"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={title}>Recent Attendance Activity</h2>
            <button className={link} onClick={() => setAll(!all)}>
              {all ? "Show Less" : "View All"}
            </button>
          </div>
          <div className="mt-2 divide-y divide-white/10">
            {activity.slice(0, all ? activity.length : 5).map((row) => {
              const member = data.members.find((m) => m.id === row.employee);
              const i =
                row.kind === "leave" || row.presence === "On Leave"
                  ? 4
                  : row.late
                    ? 3
                    : row.presence === "Absent"
                      ? 2
                      : 1;
              const Icon = [Users, CheckCircle, XCircle, Clock, CalendarDots][
                i
              ];
              const action =
                row.kind === "leave"
                  ? row.status === "Pending"
                    ? "applied for leave"
                    : "· Leave " + row.status.toLowerCase()
                  : [
                      "",
                      "clocked in",
                      "was marked absent",
                      "marked late",
                      "was marked on leave",
                    ][i];
              const time = row.at
                ? new Date(row.at).toLocaleTimeString("en-US", {
                    timeZone: "Asia/Kolkata",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "";
              return (
                <article
                  key={row.id}
                  className="flex items-center gap-4 py-1.5"
                >
                  <span
                    className={
                      colors[i] +
                      " grid size-11 shrink-0 place-items-center rounded-2xl"
                    }
                  >
                    <Icon size={23} />
                  </span>
                  <div>
                    <strong>
                      {member?.name || "Employee"} {action}
                    </strong>
                    <p className="text-sm text-white/75">
                      {member?.department || "Unassigned"}　·　
                      {row.day === today ? "Today" : format(row.day)}
                      {time && ", " + time}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
          {!activity.length && (
            <p className="py-4 text-white/70">No attendance activity yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
