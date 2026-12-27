"use client";

import Link from "next/link";
import { Briefcase, CalendarCheck, CalendarDots, CalendarX, CaretRight, Chair, Database, Fingerprint, Hourglass, Lightning, Megaphone, Pencil, ShieldCheck, UserPlus, Users, type Icon } from "@phosphor-icons/react";
import { control, panel, useHr } from "../hr-shell";

const blue = "bg-[#19334d] text-[#57bfff]";
const red = "bg-[#432225] text-[#ff7373]";
const green = "bg-[#0c4026] text-[#00f66c]";
const gold = "bg-[#493f12] text-[#ffed50]";
const violet = "bg-[#30284c] text-[#c38aff]";
const gray = "bg-[#272c30] text-white";
const actions: [string, string, Icon, string][] = [
  ["Pending leave approvals", "leave", CalendarCheck, red], ["Attendance corrections", "requests", Pencil, gray],
  ["Incomplete onboarding", "onboarding", UserPlus, blue], ["Upcoming probation reviews", "performance", ShieldCheck, violet],
  ["Payroll exceptions", "payroll", Database, gold],
];
const quick: [string, string, Icon][] = [
  ["Add Employee", "employees?add=1", UserPlus], ["Review Leave", "leave", CalendarDots],
  ["Attendance", "attendance?add=1", Fingerprint], ["Announcement", "announcements?add=1", Megaphone],
];
function Heading({ icon: Icon, label }: { icon: Icon; label: string }) {
  return <h2 className="flex items-center gap-4 text-[23px] font-bold tracking-tight">
    <span className={gray + " grid size-11 place-items-center rounded-xl"}><Icon size={28} /></span>{label}
  </h2>;
}
const date = (day: string) => new Date(day + "T00:00:00Z");
const format = (day: string) => date(day).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
export default function Dashboard() {
  const { data, base, setStart } = useHr();
  const { current, week, days } = data;
  const cards: [string, number, Icon, string, string][] = [
    ["Total Employees", data.total, Users, blue, "employees"], ["Present Today", current.present, CalendarCheck, green, "attendance"],
    ["Absent Today", current.absent, CalendarX, red, "attendance"], ["On Leave", current.leave, Chair, violet, "leave"],
    ["Pending Requests", data.requests, Hourglass, gold, "requests"], ["Open Positions", data.positions, Briefcase, blue, "recruitment"],
  ];
  const max = Math.max(4, ...week.map(row => row.present + row.absent + row.leave));
  const scale = Math.ceil(max / 4) * 4;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3 pb-1">
      <div className="flex items-center gap-4">
        <span className="grid size-[62px] place-items-center rounded-2xl border border-green-800 bg-[#082b1a] text-[#00fa77]"><Users size={37} /></span>
        <div><h1 className="text-[29px] font-bold leading-tight tracking-tight">HR Overview</h1><p className="text-lg">Manage your workforce efficiently</p></div>
      </div>
      <label className={control + " flex items-center gap-2"}><CalendarDots size={21} />
        <select aria-label="Attendance week" value={days[0]} onChange={event => setStart(event.target.value)} className="bg-transparent text-[15px]">
          {Array.from({ length: 53 }, (_, i) => {
            const today = date(data.today);
            const start = new Date(+today - ((today.getUTCDay() + 6) % 7 + i * 7) * 86400000);
            const end = new Date(+start + 6 * 86400000);
            const day = start.toISOString().slice(0, 10);
            return <option className="bg-[#16191c]" key={day} value={day}>{i === 0 ? "This Week" : i === 1 ? "Last Week" : "Week"} ({format(day)} – {format(end.toISOString().slice(0, 10))}, {end.getUTCFullYear()})</option>;
          })}
        </select>
      </label>
    </div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6 2xl:gap-[18px]">
      {cards.map(([label, count, Icon, color, path]) => <Link key={label} href={base + path} className={panel + " flex min-h-[102px] items-start gap-4 p-3 hover:border-green-500"}>
        <span className={color + " grid size-[60px] shrink-0 place-items-center rounded-xl"}><Icon size={37} /></span>
        <div><div className="text-[16px] tracking-tight">{label}</div><strong className="text-[36px] leading-tight">{count}</strong></div>
      </Link>)}
    </div>
    <div className="grid gap-[18px] xl:grid-cols-[1.27fr_1fr]">
      <section className={panel + " px-5 py-4"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Heading icon={CalendarDots} label="Weekly Attendance" />
          <div className="flex items-center gap-2 text-[15px]"><span className="size-3.5 rounded-full bg-[#00dc60]" />Present<span className="ml-2 size-3.5 rounded-full bg-[#636974]" />Absent / on leave</div>
        </div>
        <div className="relative mb-9 ml-14 mr-2 mt-9 h-[230px] border-b border-l border-white/40">
          {[0, 1, 2, 3, 4].map(tick => <div key={tick} className="absolute inset-x-0 border-t border-white/15" style={{ bottom: tick * 25 + "%" }}>
            <span className="absolute right-full mr-3 -translate-y-1/2 text-lg">{tick * scale / 4}</span>
          </div>)}
          <div className="absolute inset-0 flex items-end justify-around">
            {week.map((row, i) => <div key={row.day} className="relative flex h-full w-[13%] max-w-[82px] flex-col justify-end text-center text-xl font-bold"
              title={format(row.day) + " · " + row.present + " present, " + row.absent + " absent, " + row.leave + " on leave"}>
              <div className="flex items-center justify-center rounded-t-lg bg-[#555c65]" style={{ height: (row.absent + row.leave) / scale * 100 + "%" }}>{row.absent + row.leave || ""}</div>
              <div className="flex items-center justify-center rounded-t-lg bg-gradient-to-b from-[#00d950] to-[#00be47]" style={{ height: row.present / scale * 100 + "%" }}>{row.present || ""}</div>
              <span className="absolute inset-x-0 top-full pt-2 text-lg font-normal">{["Mon", "Tue", "Wed", "Thu", "Fri"][i]}</span>
            </div>)}
          </div>
        </div>
      </section>
      <section className={panel + " px-5 py-4"}>
        <Heading icon={Lightning} label="Today’s HR Action Centre" />
        <div className="mt-1 px-3">{actions.map(([label, path, Icon, color], index) => <Link key={path} href={base + path} className="flex h-[59px] items-center gap-5 hover:text-green-400">
          <span className={color + " grid size-[46px] place-items-center rounded-xl"}><Icon size={26} /></span>
          <div className="flex h-full flex-1 items-center gap-3 border-b border-white/10 text-[19px] tracking-tight">
            {label}<b className={(index === 0 ? red : index === 3 ? violet : gold) + " ml-auto rounded-full px-5 py-1 text-lg"}>{data.actions[index]}</b><CaretRight />
          </div>
        </Link>)}</div>
      </section>
    </div>
    <section className={panel + " px-5 pb-5 pt-4"}>
      <Heading icon={Lightning} label="Quick Actions" />
      <div className="mt-3 grid grid-cols-2 gap-5 lg:grid-cols-4">
        {quick.map(([label, path, Icon], index) => <Link key={path} href={base + path} className={`flex h-[116px] flex-col items-center justify-center gap-2 rounded-[14px] border text-xl font-bold hover:border-green-400 ${index === 0 ? "border-2 border-[#00ea63] bg-[#102e21] [&_svg]:text-[#00f36e]" : "border-[#42474c] bg-[#1b2024]"}`}>
          <Icon size={42} />{label}
        </Link>)}
      </div>
    </section>
  </div>;
}
