"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Briefcase,
  ChartBar,
  TreeStructure,
  Users,
  CheckCircle,
  Star,
  CalendarCheck,
  CaretRight,
  Database,
  DotsThreeVertical,
  Envelope,
  FileText,
  House,
  IdentificationCard,
  Laptop,
  MapPin,
  Pencil,
  Phone,
  ClockCounterClockwise,
  AirplaneTilt,
  Trophy,
  User,
  Wallet,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/avatar";
import EmployeeDocuments, { type DocumentInfo } from "./employee-documents";
import { useSearchParams } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { getWorkspace } from "@/lib/workspace-state";
import { activeDesignations, control, panel, useHr } from "../hr-shell";

const fields = {
  name: "Full Name",
  employeeId: "Employee ID",
  department: "Department",
  title: "Designation",
  phone: "Phone",
  location: "Location",
  employment: "Employment Type",
  office: "Work Location",
  manager: "Reporting Manager",
  probationPeriod: "Probation Period",
  confirmationDate: "Confirmation Date",
  workMode: "Work Mode",
  leave: "Earned Leave",
  salary: "Annual Salary (INR)",
  cycle: "Payment Cycle",
  nextPay: "Next Pay Date",
  rating: "Overall Rating",
  lastReview: "Last Review",
  nextReview: "Next Review",
};
type Profile = Record<keyof typeof fields, string | number | null> & {
  documents: DocumentInfo[];
  assets: string[];
};
type Employee = {
  profile: Profile;
  email: string;
  avatar?: string;
  status: string;
  joined?: string;
  version: number;
  used: number;
  attendance: number[];
  history: { detail: string; at: string; actor: string }[];
  records: {
    kind: string;
    day: string;
    status: string;
    presence?: string;
    detail: string;
    id: string;
  }[];
};
const date = (value?: string | number | null) =>
  value
    ? new Date(String(value)).toLocaleDateString("en-US", {
        dateStyle: "medium",
        timeZone: "Asia/Kolkata",
      })
    : "—";
const tile =
  "grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#292d32]";
const badge =
  "inline-flex items-center gap-2 rounded-full border border-green-600 bg-[#064524] px-3 py-1 text-sm text-white";
const tabs = [
  "Overview",
  "Personal Information",
  "Employment",
  "Attendance",
  "Leaves",
  "Salary & Payroll",
  "Documents",
  "Performances",
  "Assets",
  "Activity History",
];
const icons = [
  House,
  User,
  Briefcase,
  CalendarCheck,
  AirplaneTilt,
  Wallet,
  FileText,
  Trophy,
  Laptop,
  ClockCounterClockwise,
];

export default function EmployeeProfile({ id, edit = false, initialTab = 0 }: { id: string; edit?: boolean; initialTab?: number }) {
  const { data, base, refresh } = useHr();
  const endpoint =
    "/workspaces/" +
    encodeURIComponent(getWorkspace()!.slug) +
    "/hr/employees/" +
    encodeURIComponent(id);
  const [employee, setEmployee] = useState<Employee>();
  const [tab, setTab] = useState(useSearchParams().has("documents") ? 6 : initialTab);
  const [editing, setEditing] = useState(edit);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api<Employee>(endpoint)
      .then((value) => {
        if (live) setEmployee(value);
      })
      .catch((reason) => {
        if (live) setError(errorMessage(reason));
      });
    return () => {
      live = false;
    };
  }, [endpoint]);
  if (!employee) return <p>{error || "Loading employee…"}</p>;
  const {
    profile: p,
    email,
    status,
    attendance,
    used,
    history,
    records,
  } = employee;
  const editable =
    getWorkspace()?.role === "owner" ||
    data.members.find((row) => row.id === id)?.role === "Employee";
  const [present, absent, leave] = attendance;
  const total = present + absent + leave;
  const attendanceLabel = total
    ? Math.round((present / total) * 100) +
      "% (" +
      present +
      "/" +
      total +
      " days)"
    : "No records";
  const remaining = p.leave === null ? "—" : Number(p.leave) - used;
  const verified = p.documents.filter((doc) => doc.verified).length;
  const last = history[0];
  const label = status === "Active" ? "Active Employee" : status;
  const rows = [
    [
      "Basic Information",
      "Core details of the employee.",
      [
        ["Employee ID", p.employeeId],
        ["Department", p.department],
        ["Designation", p.title],
        ["Joining Date", date(employee.joined)],
      ],
    ],
    [
      tabs[1],
      "Personal and contact details.",
      [
        ["Full Name", p.name],
        ["Email", email],
        ["Phone", p.phone],
      ],
    ],
    [
      tabs[2],
      "Job, type and work location.",
      [
        ["Employment Type", p.employment],
        ["Work Location", p.office],
        ["Reporting Manager", p.manager],
        ["Probation Period", p.probationPeriod],
        ["Confirmation Date", date(p.confirmationDate)],
        ["Work Mode", p.workMode],
      ],
    ],
    [
      tabs[3],
      "Attendance records and working hours.",
      [
        ["This Month", attendanceLabel],
        ["Present", present + " days"],
        ["Absent", absent + " days"],
        ["On Leave", leave + " days"],
      ],
    ],
    [
      tabs[4],
      "Leave balance and request history.",
      [
        ["Earned Leave", p.leave],
        ["Used", used],
        ["Remaining", remaining],
      ],
    ],
    [
      tabs[5],
      "Compensation and payroll records.",
      [
        [
          "Annual Salary",
          p.salary === null
            ? "—"
            : "₹" + Number(p.salary).toLocaleString("en-IN"),
        ],
        ["Payment Cycle", p.cycle],
        ["Next Pay Date", date(p.nextPay)],
      ],
    ],
    [
      tabs[6],
      "Employment documents and verification.",
      [
        ["Total Documents", p.documents.length],
        ["Verified", verified],
        ["Pending", p.documents.length - verified],
      ],
    ],
    [
      tabs[7],
      "Goals, feedback and reviews.",
      [
        ["Overall Rating", p.rating === null ? "—" : p.rating + " ★ / 5"],
        ["Last Review", date(p.lastReview)],
        ["Next Review", date(p.nextReview)],
      ],
    ],
    [
      tabs[8],
      "Assigned equipment and return status.",
      [
        ["", p.assets.join(", ") || "No assets assigned"],
        ["", p.assets.length + " Assigned"],
      ],
    ],
    [
      tabs[9],
      "Employment changes and audit records.",
      [
        ["Last Activity", last?.detail],
        [
          "Date & Time",
          last
            ? new Date(last.at).toLocaleString("en-US", {
                timeZone: "Asia/Kolkata",
              })
            : "—",
        ],
      ],
    ],
  ] as [string, string, [string, string | number | null | undefined][]][];
  const summary = [
    [3, "Attendance (This Month)", attendanceLabel],
    [
      4,
      "Leave Balance",
      remaining === "—" ? remaining : remaining + " days remaining",
    ],
    [5, "Next Pay Date", date(p.nextPay)],
    [7, "Performance Rating", p.rating === null ? "—" : p.rating + " / 5"],
    [8, "Assets", p.assets.length + " Assigned"],
    [6, "Total Documents", p.documents.length + " (" + verified + " Verified)"],
  ] as const;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = Object.fromEntries(
      Object.keys(fields).map((key) => {
        const raw = String(form.get(key) ?? "");
        return [
          key,
          ["leave", "salary", "rating"].includes(key)
            ? raw
              ? Number(raw)
              : null
            : raw,
        ];
      }),
    );
    const lines = (key: string) =>
      String(form.get(key))
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    const documents = lines("documents").map((name) => ({
      name: name.replace(/^✓ /, ""),
      verified: name.startsWith("✓ "),
    }));
    setBusy(true);
    setError("");
    try {
      await api(endpoint, "PATCH", {
        version: employee!.version,
        profile: { ...value, managerId: (p as Profile & { managerId?: string }).managerId, documents, assets: lines("assets") },
      });
      setEmployee(await api<Employee>(endpoint));
      setEditing(false);
      await refresh();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  const visible = tab === 1 ? rows.slice(0, 2) : [rows[tab]];
  const firstName = String(p.name).split(" ")[0];
  const manager = data.members.find(row => row.name === p.manager);
  const overview = [
    ["Department", p.department, Users],
    ["Designation", p.title, Briefcase],
    ["Reporting Manager", manager?.title ? manager.name + " (" + manager.title + ")" : p.manager, TreeStructure],
    ["Joining Date", date(employee.joined), CalendarCheck],
  ] as const;
  const details = [
    ["Basic Information", "Core details of the employee.", User, [
      ["Employee ID", p.employeeId], ["Full Name", p.name], ["Email", email], ["Phone", p.phone], ["Work Location", p.office || p.location],
    ]],
    ["Employment Summary", "Job, type and employment details.", Briefcase, [
      ["Employment Type", p.employment], ["Company Join Date", date(employee.joined)], ["Probation Period", p.probationPeriod],
      ["Confirmation Date", date(p.confirmationDate)], ["Work Mode", p.workMode],
    ]],
  ] as const;
  const highlights = [summary[0], summary[1], [5, "Annual Salary", rows[5][2][0][1]] as const, summary[3]];
  const heading = (Icon: typeof User, title: string, caption: string) => (
    <div className="mb-3 flex items-center gap-3 border-b border-white/15 pb-3">
      <span className={tile + " !bg-[#19334d] text-[#57bfff]"}><Icon size={26} /></span>
      <div><h2 className="text-lg font-bold leading-tight">{title}</h2><p className="text-sm text-white/80">{caption}</p></div>
    </div>
  );
  return (
    <div className="space-y-5 pt-3 text-[15px]">
      <header className="flex flex-wrap items-center gap-6 py-1">
        <Avatar
          size={90}
          src={employee.avatar}
          className="bg-[#225fb9] text-[34px] font-bold"
        >
          {String(p.name)
            .split(" ")
            .slice(0, 2)
            .map((word) => word[0])
            .join("")
            .toUpperCase()}
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-5">
            <h1 className="text-[29px] font-bold leading-tight">{p.name}</h1>
            <span className={badge}><i className="size-2.5 rounded-full bg-green-500" />{label}</span>
          </div>
          <p className="mt-1 text-base">
            {p.title || "—"}　·　{p.employeeId || "—"}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-10 gap-y-1 text-sm">
            <span className="flex items-center gap-3">
              <Envelope size={18} />
              {email}
            </span>
            <span className="flex items-center gap-3">
              <Phone size={18} />
              {p.phone || "—"}
            </span>
            <span className="flex items-center gap-3">
              <MapPin size={18} />
              {p.location || "—"}
            </span>
          </div>
        </div>
        {editable && (
          <button
            className={control + " flex items-center gap-2 !bg-[#00b947] font-semibold"}
            onClick={() => setEditing(!editing)}
          >
            <Pencil size={19} />
            {editing ? "Cancel" : "Edit Employee"}
          </button>
        )}
        <details className="relative">
          <summary
            aria-label="More actions"
            className={control + " cursor-pointer list-none !px-1"}
          >
            <DotsThreeVertical size={23} />
          </summary>
          <div className={panel + " absolute right-0 z-10 grid w-48 gap-3 p-4"}>
            {editable && !editing && (
              <button
                type="button"
                className="flex items-center gap-2 hover:text-green-400"
                onClick={(event) => {
                  event.currentTarget.closest("details")?.removeAttribute("open");
                  setEditing(true);
                }}
              >
                <Pencil size={17} />
                Edit Employee
              </button>
            )}
            <Link href={base + "employees"}>Employee directory</Link>
            <button onClick={() => window.print()}>Print profile</button>
          </div>
        </details>
      </header>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      {editing && editable ? (
        <form
          className={panel + " grid gap-4 p-5 md:grid-cols-3"}
          onSubmit={save}
        >
          {Object.entries(fields).map(([key, label]) => (
            <label key={key} className="grid gap-1">
              {label}
              <input
                name={key}
                list={key === "title" ? "employee-designations" : undefined}
                className={control}
                required={key === "name"}
                defaultValue={p[key as keyof typeof fields] ?? ""}
                type={
                  ["leave", "salary", "rating"].includes(key)
                    ? "number"
                    : ["nextPay", "lastReview", "nextReview", "confirmationDate"].includes(key)
                      ? "date"
                      : "text"
                }
                min={0}
                max={key === "rating" ? 5 : undefined}
                step={key === "rating" || key === "salary" ? 0.01 : undefined}
              />
            </label>
          ))}
          <datalist id="employee-designations">
            {activeDesignations(data).map(name => <option key={name} value={name} />)}
          </datalist>
          <label className="grid gap-1">
            Documents (one per line, prefix verified items with ✓)
            <textarea
              className={control}
              name="documents"
              defaultValue={p.documents.filter(doc => !doc.id)
                .map((doc) => (doc.verified ? "✓ " : "") + doc.name)
                .join("\n")}
            />
          </label>
          <label className="grid gap-1">
            Assigned assets (one per line)
            <textarea
              className={control}
              name="assets"
              defaultValue={p.assets.join("\n")}
            />
          </label>
          <button
            className="self-end rounded-lg bg-green-700 p-3"
            disabled={busy}
          >
            {busy ? "Saving…" : "Save Changes"}
          </button>
        </form>
      ) : (
        <>
          <nav className="flex gap-2 overflow-x-auto pb-1">
            {tabs.map((name, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={name}
                  aria-pressed={tab === i}
                  onClick={() => setTab(i)}
                  className={
                    control +
                    " flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap !px-3 text-[13px] font-semibold " +
                    (tab === i ? "!border-[#00e764] !bg-[#074425]" : "")
                  }
                >
                  <Icon size={21} />
                  {name}
                </button>
              );
            })}
          </nav>
          {tab === 6 ? <EmployeeDocuments endpoint={endpoint} documents={p.documents} name={String(p.name)} employeeId={String(p.employeeId || id)}
            reload={async () => { setEmployee(await api<Employee>(endpoint)); await refresh(); }} /> :
          <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_27%]">
            {tab === 0 ? <div className="min-w-0 space-y-5">
              <section className={panel + " p-4"}>
                {heading(IdentificationCard, "Employee Overview", "A quick summary of " + firstName + "’s employment and key details.")}
                <div className="grid grid-cols-2 gap-y-4 2xl:grid-cols-4">
                  {overview.map(([name, value, Icon]) => <div key={name} className="flex min-w-0 items-center gap-3 px-2 2xl:border-r 2xl:border-white/15 last:border-0">
                    <span className={tile}><Icon size={26} /></span>
                    <div className="min-w-0"><p className="text-sm text-white/80">{name}</p><strong className="break-words">{value || "—"}</strong></div>
                  </div>)}
                </div>
              </section>
              <div className="grid gap-4 lg:grid-cols-2">
                {details.map(([name, caption, Icon, fields]) => <section key={name} className={panel + " min-w-0 px-4 py-3"}>
                  {heading(Icon, name, caption)}
                  <dl className="divide-y divide-white/10">
                    {fields.map(([key, value]) => <div key={key} className="grid grid-cols-[43%_1fr] gap-2 px-2 py-1.5">
                      <dt className="text-white/80">{key}</dt><dd className="break-words font-medium">{value || "—"}</dd>
                    </div>)}
                  </dl>
                </section>)}
              </div>
              <section className={panel + " p-4"}>
                {heading(ChartBar, "Current Highlights", "Key numbers and current status for " + firstName + ".")}
                <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                  {highlights.map(([index, name, value]) => {
                    const Icon = index === 5 ? Database : icons[index];
                    return <button key={name} onClick={() => setTab(index)} className="flex items-center gap-3 rounded-xl border border-white/15 p-2.5 text-left hover:bg-white/5">
                      <span className={tile + " !bg-[#19334d] text-[#57bfff]"}><Icon size={26} /></span>
                      <span><span className="block text-[13px]">{name}</span><strong>{value}</strong>
                        {index === 7 && p.rating !== null && <Star weight="fill" className="ml-1 inline text-yellow-400" />}</span>
                    </button>;
                  })}
                </div>
              </section>
            </div> :
            <section
              className={panel + " divide-y divide-white/15 overflow-hidden"}
            >
              {visible.map(([name, description, values]) => {
                const index = rows.findIndex((row) => row[0] === name);
                const Icon =
                  index === 0
                    ? User
                    : index === 1
                      ? IdentificationCard
                      : index === 5
                        ? Database
                        : icons[index];
                return (
                  <button
                    key={name}
                    onClick={() => setTab(Math.max(1, index))}
                    className="grid min-h-[66px] w-full items-center gap-4 px-4 py-2 text-left hover:bg-white/5 lg:grid-cols-[31%_1fr_24px]"
                  >
                    <span className="flex items-center gap-5">
                      <span className={tile}>
                        <Icon size={28} />
                      </span>
                      <span>
                        <strong className="block text-[17px]">{name}</strong>
                        <span className="text-[13px]">{description}</span>
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-3">
                      {values.map(([key, value], i) => (
                        <span
                          key={i}
                          className={
                            "min-w-0 flex-1 break-words " +
                            (index === 8 && i === 0 ? "!flex-[3]" : "")
                          }
                        >
                          <span className="block text-sm text-white/85">
                            {key}
                          </span>
                          {index === 8 && i === 1 ? (
                            <span className={badge}>{value}</span>
                          ) : value === "" ? (
                            "—"
                          ) : (
                            (value ?? "—")
                          )}
                        </span>
                      ))}
                    </span>
                    <CaretRight size={22} className="hidden lg:block" />
                  </button>
                );
              })}
              {tab === 1 && (
                <p className="p-5">Location · {p.location || "—"}</p>
              )}
              {tab === 9 &&
                history.map((row, i) => (
                  <p key={i} className="p-4">
                    {date(row.at)} · {row.detail} ·{" "}
                    {data.members.find((m) => m.id === row.actor)?.name}
                  </p>
                ))}
              {tab > 0 &&
                records
                  .filter(
                    (row) =>
                      row.kind ===
                      (
                        {
                          3: "attendance",
                          4: "leave",
                          5: "payroll",
                          7: "probation",
                        } as Record<number, string>
                      )[tab],
                  )
                  .map((row) => (
                    <p key={row.id} className="p-4">
                      {date(row.day)} · {row.detail} ·{" "}
                      {row.presence || row.status}
                    </p>
                  ))}
            </section>}
            <aside className={panel + " p-4"}>
              <div className="mb-5 px-2">
                <h2 className="mb-2 text-lg font-bold">Employee Status</h2>
                <span className={badge}>
                  <i className="size-3 rounded-full bg-green-500" />
                  {label}
                </span>
                <p className="mt-2">{p.employeeId || "—"}　·　{p.title || "—"}</p>
              </div>
              <div className="divide-y divide-white/10 rounded-xl border border-white/15 px-2 py-1">
              {summary.map(([i, name, value]) => {
                const Icon = i === 5 ? Database : icons[i];
                return (
                  <button
                    key={i}
                    onClick={() => setTab(i)}
                    className={
                      "flex w-full items-center gap-4 py-3 text-left hover:text-green-400"
                    }
                  >
                    <span
                      className={
                        tile + (i === 7 ? " !bg-[#34331c] text-yellow-300" : " !bg-[#19334d] text-[#57bfff]")
                      }
                    >
                      <Icon size={28} />
                    </span>
                    <span>
                      <span className="block text-sm">{name}</span>
                      <strong className={i === 8 ? "rounded-full bg-[#19334d] px-3 py-1 text-[#57bfff]" : "text-base"}>{value}</strong>
                      {i === 6 && verified > 0 && verified === p.documents.length && <CheckCircle size={19} weight="fill" className="ml-2 inline text-green-400" />}
                    </span>
                    <CaretRight className="ml-auto shrink-0" size={19} />
                  </button>
                );
              })}
              </div>
            </aside>
          </div>}
        </>
      )}
    </div>
  );
}
