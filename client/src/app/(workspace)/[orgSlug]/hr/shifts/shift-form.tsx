"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FloppyDisk,
  Users,
  ClockCounterClockwise,
  ArrowLeft,
  Briefcase,
  Calendar,
  Clock,
  Coffee,
  FileText,
  Globe,
  Info,
  Plus,
  Stack,
  Tag,
  Timer,
} from "@phosphor-icons/react";
import { useHr, panel, control } from "../hr-shell";
import { minutes, timeLabel, primary } from "../attendance/attendance-utils";
import { errorMessage } from "@/lib/api";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const presets: Record<string, string[]> = {
  Morning: ["09:00", "17:00", "Standard day shift"],
  Evening: ["14:00", "22:00", "Second shift (operations)"],
  Night: ["22:00", "06:00", "Overnight support shift"],
  General: ["10:00", "19:00", "Flexible shift (core hours)"],
  Support: ["08:00", "16:00", "Customer support (rotational)"],
};
const hours = (n: number) =>
  [
    Math.floor(n / 60) ? Math.floor(n / 60) + " hours" : "",
    n % 60 ? (n % 60) + " min" : "",
  ]
    .filter(Boolean)
    .join(" ") || "0 hours";
const field =
  "flex items-center gap-3 rounded-[10px] border border-white/20 bg-[#1a1e22] px-4 py-3 focus-within:border-green-400 [&_input]:w-full [&_select]:w-full [&_select]:bg-[#1a1e22] [&_input]:outline-none";
const required = <span className="text-red-400">*</span>;

type Shift = ReturnType<typeof useHr>["data"]["shifts"][number];
export default function ShiftForm({ shift }: { shift?: Shift }) {
  const { base, submit, data } = useHr();
  const router = useRouter();
  const path = base + "shifts";
  const type = useSearchParams().get("template") || "";
  const preset = presets[type];
  const [name, setName] = useState(
    shift?.name ?? (preset ? type : "General") + " Shift",
  );
  const [code, setCode] = useState(
    shift?.code ??
      (preset
        ? "SFT-" + String((data.shifts?.length ?? 0) + 1).padStart(3, "0")
        : "GS-01"),
  );
  const [start, setStart] = useState(shift?.start ?? preset?.[0] ?? "09:00");
  const [end, setEnd] = useState(shift?.end ?? preset?.[1] ?? "18:00");
  const [breakMinutes, setBreak] = useState(
    shift?.breakMinutes ?? (shift ? 0 : 60),
  );
  const [graceMinutes, setGrace] = useState(
    shift?.graceMinutes ?? (shift ? 0 : 10),
  );
  const [weekdays, setDays] = useState(
    shift?.weekdays ?? (shift ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4]),
  );
  const [timezone, setZone] = useState(shift?.timezone ?? "Asia/Kolkata");
  const [description, setDescription] = useState(
    shift?.description ??
      preset?.[2] ??
      "Standard day shift for all full-time employees. Includes a 1-hour lunch break.",
  );
  const [status, setStatus] = useState(shift?.status ?? "Active");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const span = (minutes(end) - minutes(start) + 1440) % 1440;
  const dayText =
    weekdays.length > 1 && weekdays.every((d, i) => d === weekdays[0] + i)
      ? days[weekdays[0]] + " – " + days[weekdays.at(-1)!]
      : weekdays.map((i) => days[i]).join(", ");
  const summary = [
    [Briefcase, "Shift Name", name],
    [Tag, "Shift Code", code],
    [Clock, "Working Hours", hours(span) + " / day"],
    [
      Coffee,
      "Break Duration",
      breakMinutes === 60 ? "1 hour" : hours(breakMinutes),
    ],
    [
      Stack,
      "Net Working Hours",
      span > breakMinutes
        ? hours(span - breakMinutes) + " / day"
        : "Invalid duration",
    ],
    [Calendar, "Working Days", dayText],
    [
      Globe,
      "Time Zone",
      timezone === "Asia/Kolkata" ? "IST (GMT+05:30)" : "UTC",
    ],
  ] as const;
  async function save() {
    if (busy) return;
    if (!weekdays.length || span <= breakMinutes) {
      setError("Select working days and a break shorter than the shift.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await submit({
        action: "shift",
        id: shift?.id,
        shift: {
          name,
          code,
          start,
          end,
          breakMinutes,
          graceMinutes,
          weekdays,
          timezone,
          description,
          type: shift?.type ?? (preset ? type : "General"),
          status,
          employees: shift?.employees ?? [],
        },
      });
      router.push(path);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  return (
    <form
      action={save}
      className="space-y-6 text-sm text-white [color-scheme:dark]"
    >
      <header className="flex items-center gap-5">
        <Link href={path} aria-label="Back to shifts" className={control}>
          <ArrowLeft size={20} />
        </Link>
        {!shift && (
          <Calendar
            size={54}
            className="rounded-xl bg-[#0b3924] p-3 text-green-300"
          />
        )}
        <div>
          <h1 className="text-3xl font-bold">
            {shift ? "Edit Shift" : "Create Shift"}
          </h1>
          <p className="text-base text-white/80">
            {shift
              ? "Update shift details, timing, and working days."
              : "Define a new work shift for your organization."}
          </p>
        </div>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[1.74fr_1fr]">
        <section className={panel}>
          <header className="flex items-center gap-5 border-b border-white/10 px-6 py-4">
            <FileText size={46} className="rounded-lg bg-white/10 p-3" />
            <div>
              <h2 className="text-lg font-bold">Shift Details</h2>
              {shift
                ? "Edit the shift configuration and working rules."
                : "Set the basic details and working rules for this shift."}
            </div>
          </header>
          <div className="grid gap-x-8 gap-y-6 p-6 sm:grid-cols-2">
            <label>
              Shift Name {required}
              <div className={field + " mt-2"}>
                {!shift && <Briefcase size={21} />}
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </label>
            <label>
              Shift Code {required}
              <div className={field + " mt-2"}>
                {!shift && <Tag size={21} />}
                <input
                  required
                  maxLength={120}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
            </label>
            {(
              [
                ["Start Time", start, setStart],
                ["End Time", end, setEnd],
              ] as const
            ).map(([label, value, set]) => (
              <label key={label}>
                {label} {required}
                <div className={field + " mt-2"}>
                  <Clock size={21} />
                  <select value={value} onChange={(e) => set(e.target.value)}>
                    {Array.from({ length: 96 }, (_, i) => {
                      const t =
                        String(Math.floor(i / 4)).padStart(2, "0") +
                        ":" +
                        String((i % 4) * 15).padStart(2, "0");
                      return (
                        <option key={t} value={t}>
                          {timeLabel(t)}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </label>
            ))}
            <label>
              Break Duration{" "}
              {shift ? <Info className="inline" size={17} /> : required}
              <div className={field + " mt-2"}>
                <Coffee size={21} />
                <select
                  value={breakMinutes}
                  onChange={(e) => setBreak(Number(e.target.value))}
                >
                  {[0, 15, 30, 45, 60, 90, 120].map((n) => (
                    <option key={n} value={n}>
                      {n} minutes{n === 60 ? " (1 hour)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </label>
            <label>
              Grace Period <Info className="inline" size={17} />
              <div className={field + " mt-2"}>
                <Timer size={21} />
                <select
                  value={graceMinutes}
                  onChange={(e) => setGrace(Number(e.target.value))}
                >
                  {[0, 5, 10, 15, 20, 30, 45, 60].map((n) => (
                    <option key={n} value={n}>
                      {n} minutes
                    </option>
                  ))}
                </select>
              </div>
            </label>
            <fieldset className="sm:col-span-2">
              <legend>Working Days {required}</legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {days.map((d, i) => (
                  <label
                    key={d}
                    className={
                      "flex cursor-pointer flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-3 " +
                      (weekdays.includes(i)
                        ? "border-green-600 bg-[#074425]"
                        : "border-white/20")
                    }
                  >
                    <input
                      type="checkbox"
                      className="size-4 accent-green-500"
                      checked={weekdays.includes(i)}
                      onChange={(e) =>
                        setDays(
                          e.target.checked
                            ? [...weekdays, i].sort()
                            : weekdays.filter((n) => n !== i),
                        )
                      }
                    />
                    {d}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className={shift ? "" : "sm:col-span-2"}>
              Time Zone {required}
              <div className={field + " mt-2"}>
                <Globe size={21} />
                <select
                  value={timezone}
                  onChange={(e) => setZone(e.target.value)}
                >
                  <option value="Asia/Kolkata">
                    (GMT+05:30){" "}
                    {shift ? "Asia/Kolkata" : "India Standard Time – IST"}
                  </option>
                  <option value="UTC">
                    (GMT+00:00) Coordinated Universal Time – UTC
                  </option>
                </select>
              </div>
            </label>
            {shift && (
              <div>
                Status
                <button
                  type="button"
                  role="switch"
                  aria-checked={status === "Active"}
                  onClick={() =>
                    setStatus(status === "Active" ? "Inactive" : "Active")
                  }
                  className="mt-3 flex items-center gap-3 rounded-full border border-green-700 px-3 py-2"
                >
                  <span
                    className={
                      "flex w-10 rounded-full p-1 " +
                      (status === "Active"
                        ? "justify-end bg-green-500"
                        : "bg-white/20")
                    }
                  >
                    <span className="size-4 rounded-full bg-white" />
                  </span>
                  {status}
                </button>
              </div>
            )}
            <label className="sm:col-span-2">
              Description
              <div className={field + " mt-2 !items-start"}>
                <FileText size={21} />
                <textarea
                  className="w-full bg-transparent outline-none"
                  rows={2}
                  maxLength={250}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <span className="block text-right text-xs text-white/65">
                {description.length} / 250
              </span>
            </label>
          </div>
        </section>
        <aside className="space-y-5">
          {shift ? (
            <Overview shift={shift} />
          ) : (
            <>
              <section className={panel}>
                <header className="flex items-center gap-5 border-b border-white/10 p-5">
                  <Calendar
                    size={46}
                    className="rounded-lg bg-[#0b3924] p-3 text-green-300"
                  />
                  <div>
                    <h2 className="text-lg font-bold">Shift Summary</h2>A quick
                    overview of the shift you&apos;re creating.
                  </div>
                </header>
                <dl className="px-5 py-3">
                  {summary.map(([Icon, label, value]) => (
                    <div
                      key={label}
                      className="grid grid-cols-[auto_1fr_1fr] items-center gap-4 px-3 py-2 even:bg-white/[.025]"
                    >
                      <Icon size={20} />
                      <dt>{label}</dt>
                      <dd className="break-words font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className={panel}>
                <header className="flex items-center gap-5 border-b border-white/10 p-5">
                  <Info
                    size={46}
                    className="rounded-lg bg-[#0b3924] p-3 text-green-300"
                  />
                  <h2 className="text-lg font-bold">Info & Guidelines</h2>
                </header>
                <ul className="ml-5 list-disc space-y-3 p-5 marker:text-green-400">
                  <li>
                    Working hours are calculated as: End Time – Start Time –
                    Break Duration.
                  </li>
                  <li>
                    Grace period allows late punch-in or early punch-out up to
                    the set time.
                  </li>
                  <li>
                    You can assign this shift to employees after creation.
                  </li>
                </ul>
              </section>
            </>
          )}
        </aside>
      </div>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      <footer className="flex justify-end gap-4">
        <Link href={path} className={control + " px-8 py-3"}>
          Cancel
        </Link>
        <button disabled={busy} className={primary + " px-8"}>
          {shift ? <FloppyDisk size={20} /> : <Plus size={20} />}
          {busy ? "Saving..." : shift ? "Save Changes" : "Create Shift"}
        </button>
      </footer>
    </form>
  );
}

function Overview({ shift }: { shift: Shift }) {
  const { data } = useHr();
  const members = data.members.filter((m) => m.status === "Active");
  const assigned = members.filter((m) => shift.employees.includes(m.id));
  const departments = [
    ...new Set(assigned.map((m) => m.department || "Unassigned")),
  ];
  const date = (value: string) =>
    new Date(value).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  const entries = [
    [Users, "Assigned Employees", assigned.length],
    [
      Stack,
      "Department Coverage",
      assigned.length &&
      departments.length ===
        new Set(members.map((m) => m.department || "Unassigned")).size
        ? "All Departments"
        : departments.join(", ") || "None",
    ],
    [Calendar, "Effective From", date(shift.created)],
    [Tag, "Shift Type", shift.type],
    [Calendar, "Created On", date(shift.created)],
  ] as const;
  return (
    <>
      <section className={panel}>
        <header className="flex items-center gap-4 border-b border-white/10 p-5">
          <Users
            size={44}
            className="rounded-lg bg-[#0b3924] p-3 text-green-300"
          />
          <div>
            <h2 className="text-lg font-bold">Shift Overview</h2>Key information
            about this shift.
          </div>
        </header>
        <dl className="divide-y divide-white/10 px-5 py-3">
          {entries.map(([Icon, label, value]) => (
            <div key={label} className="flex items-center gap-4 py-3">
              <Icon size={21} className="shrink-0 text-green-400" />
              <dt>{label}</dt>
              <dd className="ml-auto text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className={panel}>
        <header className="flex items-center gap-4 border-b border-white/10 p-5">
          <ClockCounterClockwise
            size={44}
            className="rounded-lg bg-[#0b3924] p-3 text-green-300"
          />
          <div>
            <h2 className="text-lg font-bold">Audit Information</h2>Tracking of
            changes for this shift.
          </div>
        </header>
        <div className="space-y-4 p-6">
          {(
            [
              ["Last Updated", shift.updatedAt, shift.updatedBy],
              ["Created", shift.createdAt || shift.created, shift.createdBy],
            ] as const
          ).map(([label, at, actor], i) => (
            <div key={label} className="flex gap-5">
              <span
                className={
                  "mt-1 size-4 rounded-full " +
                  (i ? "bg-gray-500" : "bg-green-500")
                }
              />
              <div className="flex-1 space-y-1">
                <b>{label}</b>
                {!i && (
                  <span className="float-right rounded-full bg-green-900 px-3 py-1 text-xs text-green-300">
                    Current
                  </span>
                )}
                <p>
                  {at
                    ? date(at) +
                      (at.includes("T")
                        ? ", " +
                          new Date(at).toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Asia/Kolkata",
                          })
                        : "")
                    : "Unavailable"}
                </p>
                {actor && <p className="text-white/75">by {actor}</p>}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
