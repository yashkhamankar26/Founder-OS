"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { refreshWorkspace } from "@/lib/workspace-state";
import { button, field } from "./workflow-client";

export type Action = {
  id: string;
  name: string;
  args: Record<string, string | number>;
  preview?: Record<string, string | number>;
  status: string;
  error?: string;
  expiresAt: string;
  recordId: string;
  path: string;
  next?: Action;
};

export function ActionCard({ action, endpoint, href, reload }: {
  action: Action;
  endpoint: string;
  href: string;
  reload: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const pending = action.status === "pending";
  async function operate(operation: "edit" | "confirm" | "cancel", form?: FormData) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const args = form && Object.fromEntries(Object.entries(action.args).map(([key, value]) =>
        [key, typeof value === "number" ? Number(form.get(key)) : form.get(key)]));
      await api(endpoint, "POST", { actionId: action.id, operation, args });
      await reload();
      if (operation === "confirm") await refreshWorkspace();
    } catch (error) {
      setError(errorMessage(error));
      await reload().catch(() => undefined);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="mt-3 space-y-3 rounded-xl border border-emerald-400/40 bg-[#111a17] p-4 text-sm"
      onSubmit={event => {
        event.preventDefault();
        if (editing) void operate("edit", new FormData(event.currentTarget));
      }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="capitalize">{action.name.replaceAll("_", " ")}</strong>
        <span className="capitalize text-emerald-200">{busy ? "Working…" : pending ? "Pending confirmation" : action.status}</span>
      </div>
      <dl className="grid gap-2 sm:grid-cols-2">
        {Object.entries({ ...action.preview, ...action.args }).map(([key, value]) => (
          <div key={key} className="min-w-0">
            <dt className="text-xs capitalize text-white/65">{key.replace(/([A-Z])/g, " $1")}</dt>
            <dd className="break-words whitespace-pre-wrap">
              {editing && key in action.args && key !== "id" && key !== "customerId"
                ? <input className={field} aria-label={key} name={key} defaultValue={value} disabled={busy} />
                : value || "—"}
              {editing && (key === "id" || key === "customerId") && <input type="hidden" name={key} value={value} />}
            </dd>
          </div>
        ))}
      </dl>
      {pending && <div className="flex flex-wrap items-center gap-2">
        {editing ? <button disabled={busy} className={button}>Review changes</button> :
          <button type="button" disabled={busy} className={button + " !bg-emerald-700"} onClick={() => void operate("confirm")}>Confirm</button>}
        {Object.keys(action.args).some(key => key !== "id") &&
          <button type="button" disabled={busy} className={button} onClick={() => setEditing(!editing)}>{editing ? "Discard edits" : "Edit"}</button>}
        <button type="button" disabled={busy} className={button} onClick={() => void operate("cancel")}>Cancel</button>
        <span className="text-xs text-white/60">Expires {new Date(action.expiresAt).toLocaleTimeString()}</span>
      </div>}
      {action.status === "succeeded" && <Link className="text-emerald-300 underline" href={href}>Open record · {action.recordId}</Link>}
      {(error || action.error) && <p role="alert" className="text-red-200">{error || action.error}</p>}
    </form>
  );
}
