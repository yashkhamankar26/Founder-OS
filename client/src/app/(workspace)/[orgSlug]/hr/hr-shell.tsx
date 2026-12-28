"use client";

import PunchClock from "@/components/layouts/punch-clock";
import Link from "next/link";
import { WorkspaceBrand } from "@/components/layouts/workspace-brand";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Bell,
  CalendarDots,
  CaretDown,
  ChartBar,
  CheckSquare,
  Clock,
  Database,
  FileText,
  Gear,
  House,
  Lightning,
  MagnifyingGlass,
  Megaphone,
  Question,
  Rocket,
  Sparkle,
  TreeStructure,
  Umbrella,
  User,
  UserList,
  Users,
  type Icon,
} from "@phosphor-icons/react";
import { api, errorMessage, workspaceHome } from "@/lib/api";
import {
  getAccount,
  getWorkspace,
  logoutWorkspace,
} from "@/lib/workspace-state";
import { WorkspaceAvatar } from "@/components/ui/avatar";

export const links: [string, [string, string, Icon][]][] = [
  [
    "Workspace",
    [
      ["dashboard", "HR Dashboard", House],
      ["employees", "Employees", Users],
      ["structure", "Organization Structure", TreeStructure],
      ["attendance", "Attendance", CalendarDots],
      ["shifts", "Shifts & Scheduling", Clock],
      ["leave", "Leave Management", Umbrella],
      ["payroll", "Payroll & Salary", Database],
      ["recruitment", "Recruitment", UserList],
      ["onboarding", "Onboarding & Offboarding", Rocket],
      ["performance", "Performance", ChartBar],
      ["requests", "Requests & Approvals", CheckSquare],
      ["announcements", "Announcements & Documents", Megaphone],
      ["reports", "HR Reports", FileText],
    ],
  ],
  [
    "Intelligence & Automation",
    [
      ["automations", "Automation Centre", Lightning],
      ["ai", "Founder AI", Sparkle],
    ],
  ],
  [
    "General",
    [
      ["notifications", "Notifications", Bell],
      ["settings", "HR Settings", Gear],
      ["profile", "My Profile", User],
    ],
  ],
];
type Day = { day: string; present: number; absent: number; leave: number; late: number };
type Data = {
  salaryAssignments:{employee:string;structure:string;employment:string;effective:string;earnings:{name:string;amount:number}[];deductions:{name:string;amount:number}[]}[];
  structures: {id:string;name:string;description:string;components:string[];employees:string[];active:boolean}[];
  statutory: {year:number;enabled:boolean[];regime:string;slab:string;exemption:number;pfEmployee:number;pfEmployer:number;ceiling:number;esiEmployee:number;esiEmployer:number;threshold:number;ptState:string;monthly:number;annual:number;lwfState:string;lwfEmployee:number;lwfEmployer:number;frequency:string}[];
  payroll: {period:string;stage:number;payslips?:{index:number;at:string;actor:string}[];history?:{stage:number;at:string;actor:string}[];reviewed?:number[];lines:{employeeId?:string;designation?:string;employee?:string;name:string;gross:number;deduction:number}[]}[];
  policies: {id:string;name:string;description:string;location:string;cl:number;sl:number;el:number;carry:number;accrual:string;workflow:string;effective:string;active:boolean}[];
  leaveTypes: {name:string;description:string;paid:boolean;days:number|null;carry:number|null;expiry:number;active:boolean}[];
  allocations: {employee:string;year:string;days:number[]}[];
  assignments: {day:string;employee:string;shiftId:string|null;at:string;actor:string}[];
  shifts: { createdBy?:string; createdAt?:string; updatedAt?:string; updatedBy?:string; breakMinutes?:number; graceMinutes?:number; weekdays?:number[]; timezone?:string; id:string; name:string; code:string; description:string; type:string; start:string; end:string; status:string; employees:string[]; created:string }[];
  teams: { id: string; name: string; code?: string; description: string; department: string; location: string; lead: string; manager: string; members: string[]; status: string }[];
  designations: { name: string; code?: string; description: string; department: string; level: string; active: boolean }[];
  departments: { name: string; description: string; head: string; created: string; archived: boolean }[];
  today: string;
  week: Day[];
  attendance: (Day & { name: string; total: number })[];
  days: string[];
  current: Day;
  total: number;
  requests: number;
  lifecycleSettings?: [string[],string[]];
  templates:{id:string;name:string;description:string;category:string;department:string;status:string;tasks:string[];at:string;actor:string}[];
  offers:{id:string;candidate:string;name:string;email:string;role:string;department:string;salary:number;joining:string;status:string;created:string;sent?:string}[];
  candidates:{created?:string;events?:{type:string;detail:string;at:string;actor:string;feedback?:string;interviewer?:string;mode?:string;feedbackAt?:string}[];id:string;name:string;email:string;phone:string;role:string;experience:number;rating:number;source:string;stage:string;at:string}[];
  positions: number;
  actions: number[];
  version: number;
  members: {
    avatar?: string;
    email?: string;
    employeeId?: string;
    title?: string;
    joined?: string;
    manager?: string;
    managerId?: string;
    location?: string;
    phone?:string;
    salary?:number|null;
    deduction?:number;
    leave?: number | null;
    employment?: string;
    documents?: { name: string; verified: boolean }[];
    history?: { at: string; detail: string }[];
    id: string;
    name: string;
    department?: string;
    status: string;
    role: string;
  }[];
  records: {
    id: string;
    kind: string;
    employee?: string;
    detail: string;
    presence?: string;
    late?: boolean;
    checkIn?: string;
    checkOut?: string;
    lateMinutes?: number;
    issue?: string;
    job?:{department:string;location:string;employment:string;manager:string;applicants:number;state:string};
    actor?:string;
    requested?:string;exitType?:string;
    exit?:boolean;
    templateId?:string;startedAt?:string;
    buddy?:string;target?:string;notes?:{text:string;at:string;actor:string}[];
    tasks?:{name:string;done:boolean;owner?:string;due?:string;completedAt?:string}[];
    requestId?: string;
    leaveType?: string;
    submittedAt?: string;
    reviewedAt?: string;
    reviewer?: string;
    manual?: boolean;
    location?: string;
    proof?: { id: string; name: string; size: number };
    at?: string;
    status: string;
    day: string;
  }[];
};
const HR = createContext<{
  data: Data;
  base: string;
  setStart: (day: string) => void;
  submit: (change: unknown) => Promise<void>;
  refresh: () => Promise<void>;
} | null>(null);
export function useHr() {
  return useContext(HR)!;
}
export function activeDesignations(data: Data, extra: string[] = []) {
  const inactive = new Set(data.designations.filter(row => !row.active).map(row => row.name.toLowerCase()));
  return [...new Set([...data.designations.map(row => row.name), ...data.members.map(row => row.title || ""), ...extra])]
    .filter(name => name && !inactive.has(name.toLowerCase()));
}
export function activeDepartments(data: Data, extra: string[] = []) {
  const inactive = new Set(data.departments.filter(row => row.archived).map(row => row.name.toLowerCase()));
  return [...new Set([...data.departments.map(row => row.name), ...data.members.map(row => row.department || ""), ...extra])]
    .filter(name => name && !inactive.has(name.toLowerCase()));
}
export const panel = "rounded-xl border border-[#363b40] bg-[#121619]";
export const control =
  "rounded-[10px] border border-[#3b4146] bg-[#171b1f] px-3 py-2 text-white";

export default function HrLayout({ children }: { children: ReactNode }) {
  const workspace = getWorkspace()!;
  const account = getAccount()!;
  const router = useRouter();
  const path = usePathname();
  const base = "/" + encodeURIComponent(workspace.slug) + "/hr/";
  const page = path.split("/")[3];
  const [, , , , subpage, action] = path.split("/");
  const paramsForPage = useSearchParams();
  const employee = paramsForPage.get("employee") ?? (page === "employees" && subpage && !["add", "bulk-import", "documents", "history"].includes(subpage) ? decodeURIComponent(subpage) : null);
  const structure = paramsForPage.get("view") ?? ({ departments: "departments", designations: "designation", teams: "reporting" } as Record<string, string>)[subpage];
  const adding = action === "add" || paramsForPage.has("add");
  const [expanded, setExpanded] = useState(page === "structure");
  const [attendanceOpen, setAttendanceOpen] = useState(page === "attendance");
  const [recruitOpen,setRecruitOpen]=useState(page==="recruitment")
  const [onboardingOpen,setOnboardingOpen]=useState(page==="onboarding");
  const recruitLinks=[["jobs","Job Openings"],["candidates","Candidate Directory"],["profile","Candidate Profile"],["interviews","Interview Management"],["offers","Offer Letters"]];
  const onboardingLinks=[["templates","Onboarding Templates"],["details","Employee Onboarding Details"],["exits","Exit Requests"],["checklist","Offboarding Checklist"]];
  const [payrollOpen,setPayrollOpen]=useState(page==="payroll");
  const payrollLinks=[["structures","Salary Structures"],["assign","Assign Employee Salary"],["run","Run Monthly Payroll"],["review","Payroll Review"],["details","Payroll Run Details"],["payslips","Payslip Management"],["tax","Tax & Statutory Settings"]];
  const [leaveOpen,setLeaveOpen] = useState(page === "leave");
  const leaveLinks = [["requests","Leave Requests"],["calendar","Leave Calendar"],["balances","Leave Balances"],["types","Leave Types"],["policies","Leave Policies"]];
  const [shiftOpen,setShiftOpen] = useState(page === "shifts");
  const shiftLinks = [["create","Create Shift"],["edit","Edit Shift"],["assignment","Shift Assignment"]];
  const attendanceLinks = [
    ["daily", "Daily Attendance"], ["logs", "Attendance Logs"], ["manual", "Manual Attendance"],
    ["regularization", "Regularization Requests"], ["calendar", "Attendance Calendar"],
  ];
  const submenu = [["departments", "Departments"], ["designation", "Designations"], ["reporting", "Team & Reporting"]];
  const addingEmployee = subpage === "add" || adding;
  const endpoint = "/workspaces/" + encodeURIComponent(workspace.slug) + "/hr";
  const [data, setData] = useState<Data>();
  const [start, setStart] = useState("");
  const params = new URLSearchParams();
  if (start) params.set("start", start);
  if ((page === "employees" && !employee) || page === "structure" || page === "onboarding" || page === "payroll" || page === "leave" || page === "shifts" || (page === "attendance" && ["daily", "logs", "manual", "regularization", "calendar"].includes(subpage))) params.set("photos", "1");
  const dataUrl = params.size ? endpoint + "?" + params : endpoint;
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [menu, setMenu] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let active = true;
    const load = () =>
      api<Data>(dataUrl)
        .then((value) => {
          if (active) {
            setData(value);
            setError("");
          }
        })
        .catch((reason) => {
          if (active) setError(errorMessage(reason));
        });
    void load();
    const interval = page === "attendance" ? window.setInterval(() => {
      if (!document.hidden) void load();
    }, 30000) : undefined;
    window.addEventListener("focus", load);
    window.addEventListener("attendance-updated", load);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", load);
      window.removeEventListener("attendance-updated", load);
    };
  }, [dataUrl, page]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  async function submit(change: unknown) {
    if (!data) return;
    const result = await api<{ warning?: string }>(endpoint, "POST", {
      change,
      version: data.version,
    });
    setData(await api<Data>(dataUrl));
    setError(result.warning ?? "");
  }
  const refresh = async () => setData(await api<Data>(dataUrl));
  const items = links.flatMap(([, entries]) => entries);
  const initials = account.user.name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const avatar = (
    <WorkspaceAvatar size={40} className="bg-[#e2f1e7] text-[#18372b]">
      {initials}
    </WorkspaceAvatar>
  );
  const matches = [
    ...items.map(([id, label]) => ({ label, href: base + id })),
    ...(data?.members.map((row) => ({
      label: row.name + (row.department ? " · " + row.department : ""),
      href: base + "employees/" + encodeURIComponent(row.id),
    })) ?? []),
  ]
    .filter((row) =>
      row.label.toLowerCase().includes(search.trim().toLowerCase()),
    )
    .slice(0, 8);
  return (
    <div className="min-h-dvh bg-[#090b0d] text-white [font-family:Arial,sans-serif]">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/[0.09] bg-[#0b0c0c] px-[9px] py-3 lg:flex ${menu ? "flex" : "hidden"}`}
      >
        <div onClick={() => setMenu(false)}>
          <WorkspaceBrand href={base + "dashboard"} className="px-2" />
        </div>
        <select
          aria-label="Organization"
          className={control + " mt-4 w-full text-sm"}
          value={workspace.slug}
          onChange={(event) => {
            const selected = account.workspaces.find(
              (row) => row.slug === event.target.value,
            );
            if (selected) router.push(workspaceHome(selected));
          }}
        >
          {account.workspaces.map((row) => (
            <option key={row.slug} value={row.slug}>
              {row.name}
            </option>
          ))}
        </select>
        <nav className="hr-sidebar-nav min-h-0 flex-1 overflow-y-auto">
          {links.map(([group, entries]) => (
            <div key={group} className="mt-4">
              <h2 className="mb-2 px-2 text-[10px] font-medium uppercase text-white/55">{group}</h2>
              {entries.map(([id, label, Icon]) => id === "onboarding" ? (
                <div key={id}>
                  <div className={"flex items-center rounded-[7px] text-[12px] " + (page === id ? "bg-[#252626]" : "hover:bg-white/[0.06]")}>
                    <Link className="flex h-[30px] flex-1 items-center gap-[9px] px-[9px]" href={base + id} onClick={() => { setOnboardingOpen(true); setMenu(false); }}><Icon size={18} />{label}</Link>
                    <button className="p-2" aria-expanded={onboardingOpen} aria-label="Toggle Onboarding & Offboarding" onClick={() => setOnboardingOpen(!onboardingOpen)}><CaretDown className={onboardingOpen ? "rotate-180" : ""} /></button>
                  </div>
                  {onboardingOpen && <div className="ml-4 border-l border-white/10 pl-2">{onboardingLinks.map(([key, text]) =>
                    <Link key={key} href={base + id + "/" + key} onClick={() => setMenu(false)} aria-current={page === id && subpage === key ? "page" : undefined}
                      className={"block rounded-md px-3 py-2 text-xs " + (page === id && subpage === key ? "bg-[#074425] text-green-300" : "hover:bg-white/10")}>•　{text}</Link>)}</div>}
                </div>
              ) : id === "recruitment" ? (
                <div key={id}>
                  <div className={"flex items-center rounded-[7px] text-[12px] " + (page === id ? "bg-[#252626]" : "hover:bg-white/[0.06]")}>
                    <Link className="flex h-[30px] flex-1 items-center gap-[9px] px-[9px]" href={base + id} onClick={() => { setRecruitOpen(true); setMenu(false); }}><Icon size={18} />{label}</Link>
                    <button className="p-2" aria-expanded={recruitOpen} aria-label="Toggle Recruitment" onClick={() => setRecruitOpen(!recruitOpen)}><CaretDown className={recruitOpen ? "rotate-180" : ""} /></button>
                  </div>
                  {recruitOpen && <div className="ml-4 border-l border-white/10 pl-2">{recruitLinks.map(([key, text]) =>
                    <Link key={key} href={base + id + "/" + key} onClick={() => setMenu(false)} aria-current={page === id && subpage === key ? "page" : undefined}
                      className={"block rounded-md px-3 py-2 text-xs " + (page === id && subpage === key ? "bg-[#074425] text-green-300" : "hover:bg-white/10")}>•　{text}</Link>)}</div>}
                </div>
              ) : id === "payroll" ? (
                <div key={id}>
                  <div className={"flex items-center rounded-[7px] text-[12px] " + (page === id ? "bg-[#252626]" : "hover:bg-white/[0.06]")}>
                    <Link className="flex h-[30px] flex-1 items-center gap-[9px] px-[9px]" href={base + id} onClick={() => { setPayrollOpen(true); setMenu(false); }}><Icon size={18} />{label}</Link>
                    <button className="p-2" aria-expanded={payrollOpen} aria-label="Toggle Payroll & Salary" onClick={() => setPayrollOpen(!payrollOpen)}><CaretDown className={payrollOpen ? "rotate-180" : ""} /></button>
                  </div>
                  {payrollOpen && <div className="ml-4 border-l border-white/10 pl-2">{payrollLinks.map(([key, text]) =>
                    <Link key={key} href={base + "payroll/" + key} onClick={() => setMenu(false)} aria-current={page === id && subpage === key ? "page" : undefined}
                      className={"block rounded-md px-3 py-2 text-xs " + (page === id && subpage === key ? "bg-[#074425] text-green-300" : "hover:bg-white/10")}>•　{text}</Link>)}</div>}
                </div>
              ) : id === "leave" ? (
                <div key={id}>
                  <div className={"flex items-center rounded-[7px] text-[12px] " + (page === id ? "bg-[#252626]" : "hover:bg-white/[0.06]")}>
                    <Link className="flex h-[30px] flex-1 items-center gap-[9px] px-[9px]" href={base + id} onClick={() => { setLeaveOpen(true); setMenu(false); }}><Icon size={18} />{label}</Link>
                    <button className="p-2" aria-expanded={leaveOpen} aria-label="Toggle Leave Management" onClick={() => setLeaveOpen(!leaveOpen)}><CaretDown className={leaveOpen ? "rotate-180" : ""} /></button>
                  </div>
                  {leaveOpen && <div className="ml-4 border-l border-white/10 pl-2">{leaveLinks.map(([key, text]) =>
                    <Link key={key} href={base + "leave/" + key} onClick={() => setMenu(false)} aria-current={page === id && subpage === key ? "page" : undefined}
                      className={"block rounded-md px-3 py-2 text-xs " + (page === id && subpage === key ? "bg-[#074425] text-green-300" : "hover:bg-white/10")}>•　{text}</Link>)}</div>}
                </div>
              ) : id === "shifts" ? (
                <div key={id}>
                  <div className={"flex items-center rounded-[7px] text-[12px] " + (page === id ? "bg-[#252626]" : "hover:bg-white/[0.06]")}>
                    <Link className="flex h-[30px] flex-1 items-center gap-[9px] px-[9px]" href={base + id} onClick={() => { setShiftOpen(true); setMenu(false); }}><Icon size={18} />{label}</Link>
                    <button className="p-2" aria-expanded={shiftOpen} aria-label="Toggle Shifts & Scheduling" onClick={() => setShiftOpen(!shiftOpen)}><CaretDown className={shiftOpen ? "rotate-180" : ""} /></button>
                  </div>
                  {shiftOpen && <div className="ml-4 border-l border-white/10 pl-2">{shiftLinks.map(([key, text]) =>
                    <Link key={key} href={base + "shifts/" + key} onClick={() => setMenu(false)} aria-current={page === id && subpage === key ? "page" : undefined}
                      className={"block rounded-md px-3 py-2 text-xs " + (page === id && subpage === key ? "bg-[#074425] text-green-300" : "hover:bg-white/10")}>•　{text}</Link>)}</div>}
                </div>
              ) : id === "attendance" ? (
                <div key={id}>
                  <div className={"flex items-center rounded-[7px] text-[12px] " + (page === id ? "bg-[#252626]" : "hover:bg-white/[0.06]")}>
                    <Link className="flex h-[30px] flex-1 items-center gap-[9px] px-[9px]" href={base + id} onClick={() => { setAttendanceOpen(true); setMenu(false); }}><Icon size={18} />{label}</Link>
                    <button className="p-2" aria-expanded={attendanceOpen} aria-label="Toggle Attendance" onClick={() => setAttendanceOpen(!attendanceOpen)}><CaretDown className={attendanceOpen ? "rotate-180" : ""} /></button>
                  </div>
                  {attendanceOpen && <div className="ml-4 border-l border-white/10 pl-2">{attendanceLinks.map(([key, text]) =>
                    <Link key={key} href={base + "attendance/" + key} onClick={() => setMenu(false)} aria-current={page === id && subpage === key ? "page" : undefined}
                      className={"block rounded-md px-3 py-2 text-xs " + (page === id && subpage === key ? "bg-[#074425] text-green-300" : "hover:bg-white/10")}>•　{text}</Link>)}</div>}
                </div>
              ) : id === "structure" ? (
                <div key={id}>
                  <div className={"flex items-center rounded-[7px] text-[12px] " + (page === id ? "bg-[#252626]" : "hover:bg-white/[0.06]")}>
                    <Link className="flex h-[30px] flex-1 items-center gap-[9px] px-[9px]" href={base + id} onClick={() => { setExpanded(true); setMenu(false); }}><Icon size={18} />{label}</Link>
                    <button className="p-2" aria-expanded={expanded} aria-label="Toggle Organization Structure" onClick={() => setExpanded(!expanded)}><CaretDown className={expanded ? "rotate-180" : ""} /></button>
                  </div>
                  {expanded && <div className="ml-4 border-l border-white/10 pl-2">{submenu.map(([key, text]) =>
                    <Link key={key} href={base + "structure/" + (key === "reporting" ? "teams" : key === "designation" ? "designations" : key)} onClick={() => setMenu(false)} aria-current={structure === key ? "page" : undefined}
                      className={"block rounded-md px-3 py-2 text-xs " + (page === id && structure === key ? "bg-[#074425] text-green-300" : "hover:bg-white/10")}>•　{text}</Link>)}</div>}
                </div>
              ) : (
                <Link
                  key={id}
                  href={base + id}
                  onClick={() => setMenu(false)}
                  aria-current={page === id ? "page" : undefined}
                  className={`flex h-[30px] items-center gap-[9px] rounded-[7px] px-[9px] text-[12px] transition-colors ${page === id ? "bg-[#252626] font-medium text-white" : "text-white/85 hover:bg-white/[0.06]"}`}
                >
                  <Icon size={18} className="shrink-0 text-white/75" />
                  {label}
                  {id === "notifications" && !!data?.requests && (
                    <span className="ml-auto size-2.5 rounded-full bg-green-400" />
                  )}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-3 shrink-0 rounded-[9px] border border-white/10 bg-[#161717] p-2">
        <details>
          <summary className="flex cursor-pointer items-center gap-3">
            {avatar}
            <div className="min-w-0 text-[11px] leading-[1.35]">
              <strong className="block truncate">{account.user.name}</strong>
              {workspace.roleName}
            </div>
            <CaretDown className="ml-auto" />
          </summary>
          <Link
            className="mt-2 block text-center text-sm"
            href={`/${encodeURIComponent(workspace.slug)}/${workspace.role}/dashboard`}
          >
            Back to {workspace.role === "owner" ? "Owner" : "Employee"}{" "}
            workspace
          </Link>
        </details>
        <button type="button" data-workspace-button="secondary" onClick={logoutWorkspace}
          className="mt-2 flex h-[27px] w-full items-center justify-center rounded-[6px] border border-white/[0.12] text-[11px] hover:bg-white/[0.06]">
          Logout
        </button>
        </div>
      </aside>
      {menu && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMenu(false)}
        />
      )}
      <header className="fixed inset-x-0 top-0 z-20 flex h-14 items-center gap-3 bg-[#0e0f0f] px-5 lg:left-64">
        <button className="lg:hidden" onClick={() => setMenu(true)}>
          Menu
        </button>
        <div className="hidden text-[12px] text-white/60 md:block">
          {page === "onboarding" ? <><Link href={base+"onboarding"}>Onboarding & Offboarding</Link> &nbsp; &gt; &nbsp; <strong>{onboardingLinks.find(([key])=>key===subpage)?.[1] ?? "Employee Lifecycle"}</strong></> : page === "recruitment" ? <><Link href={base+"recruitment"}>Recruitment</Link> &nbsp; &gt; &nbsp; <strong>{recruitLinks.find(([key])=>key===subpage)?.[1] ?? "Overview"}</strong></> : page === "payroll" ? <><Link href={base+"payroll"}>Payroll & Salary</Link> &nbsp; &gt; &nbsp; <strong>{payrollLinks.find(([key])=>key===subpage)?.[1] ?? "Payroll Overview"}</strong></> : page === "leave" ? <><Link href={base+"leave"}>Leave Management</Link> &nbsp; &gt; &nbsp; <strong>{leaveLinks.find(([key])=>key===subpage)?.[1] ?? "Leave Overview"}</strong></> : page === "shifts" ? <><Link href={base+"shifts"}>Shifts & Scheduling</Link> &nbsp; &gt; &nbsp; <strong>{shiftLinks.find(([key])=>key===subpage)?.[1] ?? "All Shifts"}</strong></> : page === "attendance" ? <><Link href={base + "attendance"}>Attendance</Link>　›　<strong className="text-white">{attendanceLinks.find(([key]) => key === subpage)?.[1] ?? "Attendance Overview"}</strong></> : page === "structure" ? <>
            Organization Structure　›　{structure ? <Link href={base + "structure/" + (structure === "reporting" ? "teams" : structure === "designation" ? "designations" : "departments")}>
              {structure === "reporting" ? "Teams & Reporting Managers" : structure === "designation" ? "Designations" : "Departments"}
            </Link> : subpage === "positions" ? "Position Management" : subpage === "reporting-lines" ? "Reporting Lines" : "Organization Chart"}
            {adding && <strong className="text-white">　›　{structure === "reporting" ? "Add Team" : structure === "designation" ? "Add Designation" : "Add Department"}</strong>}
          </> : page === "employees" ? <Link href={base + "employees"}>Employees　›　{employee ? data?.members.find(row => row.id === employee)?.name : addingEmployee ? "Add Employee" : subpage === "bulk-import" || paramsForPage.has("bulk") ? "Bulk Import Employees" : subpage === "documents" || paramsForPage.has("documents") ? "Employee Documents" : subpage === "history" || paramsForPage.has("history") ? "Employment History" : "Employee Directory"}</Link> : <>HR　/　{items.find(([id]) => id === page)?.[1]}</>}
        </div>
        <div
          className={
            "relative ml-auto flex h-[29px] w-full max-w-[340px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[9px] text-[12px] text-white/55 focus-within:border-emerald-400/60"
          }
        >
          <MagnifyingGlass size={16} />
          <input
            ref={searchInput}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={structure === "reporting" ? "Search employees, teams, or managers..." : "Search employees, departments..."}
            className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/55"
            onKeyDown={(event) => {
              if (event.key === "Escape") setSearch("");
              if (event.key === "Enter" && matches[0]) {
                router.push(matches[0].href);
                setSearch("");
              }
            }}
          />
          <kbd className="hidden rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] sm:block">
            Ctrl K
          </kbd>
          {search && (
            <div className={panel + " absolute inset-x-0 top-full p-2"}>
              {matches.map((row) => (
                <Link
                  key={row.href}
                  className="block p-2 hover:bg-white/10"
                  href={row.href}
                  onClick={() => setSearch("")}
                >
                  {row.label}
                </Link>
              ))}
              {!matches.length && "No matches"}
            </div>
          )}
        </div>
        <PunchClock />
        <Link
          aria-label="Notifications"
          href={base + "notifications"}
          className="relative grid size-8 shrink-0 place-items-center text-white/70 hover:text-white"
        >
          <Bell size={20} />
          {!!data?.requests && (
            <span className="absolute right-1 top-1 size-2.5 rounded-full bg-[#18cc83] ring-2 ring-[#0e0f0f]" />
          )}
        </Link>
        <button
          aria-label="Help"
          className="grid size-8 shrink-0 place-items-center text-white/70 hover:text-white"
          onClick={() =>
            alert(
              "Use Quick Actions to invite employees, record attendance and review leave. Select a week to see attendance history.",
            )
          }
        >
          <Question size={19} />
        </button>
        <Link href={base + "profile"} aria-label="My Profile">
          <WorkspaceAvatar size={28} className="bg-[#a994df] text-white">{initials}</WorkspaceAvatar>
        </Link>
      </header>
      <main className="fixed inset-x-0 bottom-0 top-14 overflow-y-auto px-5 pb-6 lg:left-64">
        {error && (
          <p role="alert" className="mb-3 text-red-300">
            {error}
          </p>
        )}
        {data ? (
          <HR.Provider value={{ data, base, setStart, submit, refresh }}>
            {children}
          </HR.Provider>
        ) : (
          !error && "Loading HR workspace…"
        )}
      </main>
    </div>
  );
}
