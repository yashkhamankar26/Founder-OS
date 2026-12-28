"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Users,
  Briefcase,
  Calendar,
  FileText,
  Lightning,
  Target,
  Envelope,
  Star,
} from "@phosphor-icons/react";
import { useHr, panel, control } from "../hr-shell";
import HrRecords from "../hr-records";

const jobs = [
  ["Frontend Developer", "Engineering", "Nagpur (Hybrid)", 64, "Hiring", 10],
  ["Backend Developer", "Engineering", "Nagpur (Hybrid)", 52, "Hiring", 8],
  ["Product Designer", "Product", "Remote", 38, "Hiring", 7],
  ["QA Engineer", "Engineering", "Nagpur", 26, "Screening", 5],
  ["DevOps Engineer", "Engineering", "Remote", 17, "Hiring", 3],
] as const;
const interviews = [
  ["Aarav Rane", 0, "Today, 3:00 PM", "Technical"],
  ["Priya Sharma", 2, "Today, 4:30 PM", "Design"],
  ["Mohit Kulkarni", 1, "Tomorrow, 11:00 AM", "Technical"],
  ["Sneha Nair", 3, "Tomorrow, 2:30 PM", "HR Round"],
] as const;
const activity = [
  [Envelope, "Offer sent to Rohit Deshmukh", "Backend Developer • 10 mins ago"],
  [
    Calendar,
    "Interview completed by Priya Sharma",
    "Product Designer • 1 hour ago",
  ],
  [Users, "New application received", "Frontend Developer • 2 hours ago"],
  [Star, "Candidate shortlisted: Kunal Mehta", "DevOps Engineer • 3 hours ago"],
  [
    Briefcase,
    "Job posted: UI/UX Designer",
    "Careers page & LinkedIn • 5 hours ago",
  ],
] as const;
const sources = [
  ["LinkedIn", 42, 138, "#149657"],
  ["Naukri", 20, 66, "#86d882"],
  ["Company Website", 15, 49, "#3199ef"],
  ["Referrals", 12, 39, "#9562fa"],
  ["Other", 11, 36, "#b2aeef"],
] as const;
const funnel = [
  ["Applications", 328],
  ["Screened", 180],
  ["Interviewed", 64],
  ["Shortlisted", 18],
  ["Offered", 6],
  ["Hired", 5],
] as const;
const titles: Record<string, string> = {
  jobs: "Job Openings",
  candidates: "Candidate Directory",
  profile: "Candidate Profile",
  interviews: "Interview Management",
  offers: "Offer Letters",
};
export default function Recruitment() {
  const { base, data } = useHr();
  const path = base + "recruitment/";
  const route = usePathname().split("/").pop() || "recruitment";
  const overview = route === "recruitment";
  const candidate = Number(useSearchParams().get("candidate"));
  const [profile, setProfile] = useState(interviews[candidate] ? candidate : 0);
  const [expanded, setExpanded] = useState(false);
  const [job, setJob] = useState<number>();
  const [period, setPeriod] = useState("2025-04");
  const sample = period === "2025-04";
  const cards = [
    [
      Briefcase,
      "Open Positions",
      12,
      "↑ +3",
      "vs. previous month",
      "text-green-300 bg-green-950",
    ],
    [
      Users,
      "Active Candidates",
      86,
      "↑ +18%",
      "vs. previous month",
      "text-blue-300 bg-blue-950",
    ],
    [
      Calendar,
      "Interviews (This Week)",
      14,
      "↑ +40%",
      "vs. last week",
      "text-purple-300 bg-purple-950",
    ],
    [
      FileText,
      "Offers Pending",
      4,
      "↓ -20%",
      "vs. previous month",
      "text-amber-300 bg-amber-950",
    ],
  ] as const;
  const icon = "inline mr-2 text-green-300";
  const list = (
    <section className={panel + " p-4"}>
      {overview && (
        <Link className="float-right text-green-300" href={path + "interviews"}>
          View All
        </Link>
      )}
      <h2 className="mb-3 text-lg font-bold">
        <Calendar className={icon} />
        Upcoming Interviews
      </h2>
      {interviews.map(([name, index, time, type], i) => (
        <button
          key={name}
          className="flex w-full items-center gap-3 border-b border-white/10 py-3 text-left"
          onClick={() => setProfile(i)}
        >
          <b className="grid size-9 shrink-0 place-items-center rounded-full bg-purple-950">
            {name
              .split(" ")
              .map((n) => n[0])
              .join("")}
          </b>
          <div className="mr-auto">
            <b>{name}</b>
            <p className="text-xs">{jobs[index][0]}</p>
          </div>
          <span className="text-xs">{time}</span>
          <span className="rounded-full bg-green-950 px-2 py-1 text-xs text-green-300">
            {type}
          </span>
        </button>
      ))}
    </section>
  );
  const positions = (
    <section className={panel + " min-w-0 p-4"}>
      {overview && (
        <Link className="float-right text-green-300" href={path + "jobs"}>
          View All Jobs
        </Link>
      )}
      <h2 className="mb-4 text-lg font-bold">
        <Briefcase className={icon} />
        Open Positions
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left [&_td]:p-2 [&_th]:p-2">
          <thead className="bg-white/5">
            <tr>
              {[
                "Job Title",
                "Department",
                "Location",
                "Applications",
                "Status",
                "Posted On",
                "",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {jobs.map(([name, dept, location, n, status, day], i) => (
              <tr key={name} className="border-b border-white/10">
                <td>
                  <b>{name}</b>
                </td>
                <td>{dept}</td>
                <td>{location}</td>
                <td>{n}</td>
                <td>
                  <span
                    className={
                      "rounded-full px-3 py-1 text-xs " +
                      (status === "Hiring"
                        ? "bg-green-950 text-green-300"
                        : "bg-yellow-950 text-yellow-300")
                    }
                  >
                    {status}
                  </span>
                </td>
                <td>Apr {day}, 2025</td>
                <td>
                  <button
                    aria-label={name + " details"}
                    onClick={() => setJob(i)}
                  >
                    •••
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {job !== undefined && (
        <div className="mt-3 flex justify-between">
          <b>
            {jobs[job][0]} · {jobs[job][3]} applications
          </b>
          <button onClick={() => setJob(undefined)}>Close</button>
        </div>
      )}
    </section>
  );
  return (
    <div className="space-y-5 text-sm text-white [color-scheme:dark]">
      <header className="flex flex-wrap items-center gap-4">
        <Users
          size={60}
          className="rounded-2xl bg-green-950 p-3 text-green-300"
        />
        <div className="mr-auto">
          <h1 className="text-3xl font-bold">
            {titles[route] || "Recruitment Overview"}
          </h1>
          <p>Track hiring progress, candidates and upcoming interviews.</p>
        </div>
        <span className="text-xs text-white/60">Reference preview</span>
        {overview && (
          <input
            aria-label="Reporting month"
            type="month"
            className={control}
            value={period}
            onChange={(e) => {
              if (e.target.value) setPeriod(e.target.value);
            }}
          />
        )}
      </header>
      {overview && sample && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(([Icon, title, n, change, hint, color]) => (
              <section
                className={panel + " flex items-center gap-4 p-4"}
                key={title}
              >
                <Icon size={56} className={"rounded-xl p-3 " + color} />
                <div>
                  <b>{title}</b>
                  <p className="text-3xl font-bold">
                    {n}{" "}
                    <span
                      className={
                        "rounded-full px-2 py-1 text-xs " +
                        (n === 4
                          ? "bg-red-950 text-red-300"
                          : "bg-green-950 text-green-300")
                      }
                    >
                      {change}
                    </span>
                  </p>
                  {hint}
                </div>
                <svg
                  viewBox="0 0 80 40"
                  className="ml-auto w-16 text-green-400"
                >
                  <path
                    d="M1 36 Q10 18 22 25 T41 17 T60 12 T79 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                </svg>
              </section>
            ))}
          </div>
          <div className="grid gap-4 xl:grid-cols-[1.15fr_.9fr_1fr]">
            <section className={panel + " p-4"}>
              <h2 className="text-lg font-bold">
                <Lightning className={icon} />
                Recruitment Funnel
              </h2>
              <div className="mt-5 flex items-center gap-4">
                <div className="flex-1 space-y-1">
                  {funnel.map(([name, n], i) => (
                    <div
                      key={name}
                      className="mx-auto rounded-md bg-emerald-700 py-1 text-center text-xs"
                      style={{
                        width: 100 - i * 12 + "%",
                        opacity: 1 - i * 0.1,
                        clipPath: "polygon(0 0,100% 0,92% 100%,8% 100%)",
                      }}
                    >
                      {name}
                      <p className="text-base font-bold">{n}</p>
                    </div>
                  ))}
                </div>
                <div>
                  Conversion Rate
                  <p className="text-3xl font-bold text-green-300">1.5%</p>Hired
                  / Applications
                  <div className="mt-6 rounded-xl bg-green-950 p-4">
                    <Target className={icon} />
                    Time to Hire<p className="text-xl font-bold">18 days</p>↓ -4
                    days
                  </div>
                </div>
              </div>
            </section>
            <section className={panel + " p-4"}>
              <h2 className="text-lg font-bold">Candidates by Source</h2>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
                <div
                  className="grid size-40 place-items-center rounded-full"
                  style={{
                    background:
                      "conic-gradient(#149657 42%,#86d882 42% 62%,#3199ef 62% 77%,#9562fa 77% 89%,#b2aeef 89%)",
                  }}
                >
                  <div className="grid size-28 place-content-center rounded-full bg-[#121619] text-center">
                    <b className="text-2xl">328</b>Applications
                  </div>
                </div>
                <div className="space-y-4 text-xs">
                  {sources.map(([name, p, n, c]) => (
                    <p key={name}>
                      <span style={{ color: c }}>● </span>
                      {name} {p}% ({n})
                    </p>
                  ))}
                </div>
              </div>
            </section>
            {list}
          </div>
          <div className="grid gap-4 xl:grid-cols-[1fr_2.1fr]">
            <section className={panel + " p-4"}>
              <button
                className="float-right text-green-300"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? "Close" : "View All"}
              </button>
              <h2 className="mb-3 text-lg font-bold">
                <Lightning className={icon} />
                Recent Activity
              </h2>
              {activity.map(([Icon, title, hint]) => (
                <div key={title} className="flex items-center gap-4 py-2">
                  <Icon
                    size={34}
                    className="rounded-full bg-green-950 p-2 text-green-300"
                  />
                  <div>
                    <b>{title}</b>
                    <p className="text-xs">{hint}</p>
                  </div>
                </div>
              ))}
              {expanded && (
                <Link href={path + "candidates"} className="text-green-300">
                  Candidate Directory →
                </Link>
              )}
            </section>
            {positions}
          </div>
        </>
      )}
      {overview && !sample && (
        <p className={panel + " p-6"}>
          No reference data for this month.{" "}
          <Link className="text-green-300" href={path + "jobs"}>
            View Job Openings
          </Link>
        </p>
      )}
      {route === "jobs" && (
        <>
          <HrRecords section="recruitment" />
          {positions}
        </>
      )}
      {route === "interviews" && (
        <>
          {list}
          <Link
            className="text-green-300"
            href={path + "profile?candidate=" + profile}
          >
            View {interviews[profile][0]} profile
          </Link>
        </>
      )}
      {route === "candidates" && (
        <section className={panel + " p-4"}>
          {interviews.map(([name, index], i) => (
            <Link
              key={name}
              className="block border-b border-white/10 p-4"
              href={path + "profile?candidate=" + i}
            >
              {name} · {jobs[index][0]}
            </Link>
          ))}
        </section>
      )}
      {route === "profile" && (
        <section className={panel + " space-y-4 p-5"}>
          <select
            className={control}
            value={profile}
            onChange={(e) => setProfile(Number(e.target.value))}
          >
            {interviews.map(([name], i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <p>
            {jobs[interviews[profile][1]][0]} · {interviews[profile][2]} ·{" "}
            {interviews[profile][3]}
          </p>
        </section>
      )}
      {route === "offers" && (
        <section className={panel + " p-5"}>
          <b>Offer sent to Rohit Deshmukh</b>
          <p>Backend Developer</p>
          <p>4 offers pending</p>
        </section>
      )}
      {data.positions > 0 && overview && (
        <Link className="text-green-300" href={path + "jobs"}>
          Workspace job openings ({data.positions})
        </Link>
      )}
    </div>
  );
}
