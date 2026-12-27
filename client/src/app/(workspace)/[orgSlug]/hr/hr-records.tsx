"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/api";
import { control, links, panel, useHr } from "./hr-shell";

const kinds: Record<string, string> = {
  attendance: "attendance",
  shifts: "shift",
  leave: "leave",
  payroll: "payroll",
  recruitment: "position",
  onboarding: "onboarding",
  performance: "probation",
  requests: "correction",
  announcements: "announcement",
};
const button =
  "rounded-lg bg-[#00b947] px-4 py-2 font-semibold text-white disabled:opacity-50";
export default function HrRecords({ section, mode }: { section: string; mode?: "daily" | "logs" | "manual" | "regularization" }) {

  const query = useSearchParams();
  const { data, submit } = useHr();
  const [adding, setAdding] = useState(query.has("add") || mode === "manual");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const label = links
    .flatMap(([, rows]) => rows)
    .find(([id]) => id === section)?.[1];
  const kind = kinds[section];
  const rows = data.records
    .filter(row => mode === "daily" ? row.day === data.today : mode === "regularization" ? row.kind === "correction" : true)
    .filter((row) =>
      section === "notifications"
        ? row.status === "Pending" || row.kind === "announcement"
        : section === "reports" ||
          row.kind === kind ||
          (section === "requests" && row.kind === "leave"),
    )
    .reverse();
  const active = data.members.filter((row) => row.status === "Active");
  async function save(change: unknown) {
    setBusy(true);
    setError("");
    try {
      await submit(change);
      setAdding(false);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (fields.presence === "Late") {
      fields.presence = "Present";
      return void save({ action: "record", entry: { kind, ...fields, late: true } });
    }
    void save({ action: "record", entry: { kind, ...fields } });
  }
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{mode === "daily" ? "Daily Attendance" : mode === "logs" ? "Attendance Logs" : mode === "manual" ? "Manual Attendance" : mode === "regularization" ? "Regularization Requests" : label ?? "Page unavailable"}</h1>
        {kind && mode !== "logs" && mode !== "daily" && (
          <button className={button} onClick={() => setAdding(!adding)}>
            {adding ? "Cancel" : "Add " + kind}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      {adding && kind && (
        <form
          onSubmit={create}
          className={panel + " grid gap-4 p-5 md:grid-cols-2"}
        >
              {!["announcement", "position"].includes(kind) && (
                <select className={control} name="employee" required>
                  <option value="">Select employee</option>
                  {active.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              )}
              <input
                className={control}
                type="date"
                name="day"
                aria-label="Date"
                defaultValue={data.today}
                required
              />
              {kind === "attendance" ? (
                <select
                  name="presence"
                  className={control}
                  aria-label="Attendance status"
                >
                  {["Present", "Late", "Absent", "On Leave"].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              ) : null}
              <input
                name="detail"
                className={control}
                placeholder={kind === "position" ? "Position title" : "Details"}
                required={kind !== "attendance"}
                defaultValue={kind === "attendance" ? "Attendance" : ""}
                maxLength={200}
              />
          <button className={button} disabled={busy}>
            Save
          </button>
        </form>
      )}
      <section className={panel + " divide-y divide-white/10 p-5"}>
        {rows.length ? (
          rows.map((row) => (
            <article
              key={row.id}
              className="flex flex-wrap items-center gap-4 py-4"
            >
              <span>{row.day}</span>
              <strong>
                {
                  data.members.find((member) => member.id === row.employee)
                    ?.name
                }
              </strong>
              <span className="flex-1">
                {row.detail} {row.late ? "Late" : row.presence}
              </span>
              <span>{row.status}</span>
              {row.status === "Pending" &&
                section !== "reports" &&
                (["leave", "correction"].includes(row.kind)
                  ? ["Approved", "Rejected"]
                  : ["Closed"]
                ).map((status) => (
                  <button
                    key={status}
                    className={control}
                    disabled={busy}
                    onClick={() =>
                      void save({ action: "resolve", id: row.id, status })
                    }
                  >
                    {status === "Closed"
                      ? "Close"
                      : status === "Approved"
                        ? "Approve"
                        : "Reject"}
                  </button>
                ))}
            </article>
          ))
        ) : (
          "No records yet."
        )}
      </section>
    </div>
  );
}
