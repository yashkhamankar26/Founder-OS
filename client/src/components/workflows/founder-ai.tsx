"use client";

import Link from "next/link";
import { WorkspaceAvatar } from "@/components/ui/avatar";
import { getAccount } from "@/lib/workspace-state";
import { useParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  SparkleIcon,
  PlusIcon,
  PaperPlaneTiltIcon,
  ChatDotsIcon,
  ArrowRightIcon,
  ChartBarIcon,
  FileTextIcon,
  TargetIcon,
  DownloadSimpleIcon,
} from "@phosphor-icons/react";
import { api, errorMessage } from "@/lib/api";
import { OwnerNavbar } from "@/components/layouts/owner-workspace-navigation";
import { button, field, panel } from "./workflow-client";
import { FounderAiReceipt } from "./founder-ai-receipt";
import { ActionCard, type Action } from "./founder-ai-action";

type Role = "owner" | "finance" | "admin" | "employee" | "custom";
type Proposal = {
  id: string;
  expiresAt: string;
  eligibleItems: number;
  settings: Record<string, string | number | boolean | number[]>;
};
type Message = {
  id: string;
  role: "user" | "model";
  text: string;
  sources?: { path: string; label: string }[];
  facts?: unknown[];
  proposal?: Proposal;
  action?: Action;
};
type View = {
  enabled: boolean;
  canManage: boolean;
  name: string;
  drafts: boolean;
  history: { _id: string; title: string; updatedAt?: string }[];
};
type Chat = { _id: string; title: string; messages: Message[] };
const suggestions: Record<Role, string[]> = {
  owner: [
    "Summarize recorded cash over the last 30 days",
    "Which payments are overdue?",
    "Propose a cash-risk alert below ₹1,00,000",
  ],
  finance: [
    "Which invoices are overdue?",
    "Show approved expenses awaiting reimbursement",
    "Explain the cash forecast and missing data",
  ],
  admin: [
    "Summarize team membership",
    "Which expenses await approval?",
    "Show my assigned onboarding tasks",
  ],
  employee: [
    "What is the status of my expenses?",
    "Show my onboarding checklist",
  ],
  custom: [
    "What workspace information can you help me with?",
    "Show my assigned tasks",
  ],
};
const surface =
  "rounded-[14px] border border-[#35383a] bg-gradient-to-br from-[#191b1d] to-[#121416]";
const greenButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#19cb67] bg-gradient-to-b from-[#07ac4b] to-[#008937] px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:opacity-45";
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const amounts: Record<string, string> = {
  invoiced: "Revenue invoiced",
  cashInflow: "Cash inflow",
  inflow: "Cash inflow",
  outflow: "Cash outflow",
  net: "Net cash flow",
  outstanding: "Outstanding receivables",
  available: "Available cash",
  closing: "Forecast closing cash",
  upcoming: "Upcoming payments",
  amount: "Amount",
  total: "Total",
};
function fieldLabel(key: string) {
  return (
    amounts[key] ??
    (
      {
        id: "Record",
        date: "Date",
        due: "Due date",
        daysOverdue: "Days overdue",
      } as Record<string, string>
    )[key] ??
    key.replace(/([A-Z])/g, " $1")
  );
}
function fieldValue(key: string, value: unknown) {
  return typeof value === "number" && amounts[key]
    ? money.format(value)
    : String(value ?? "—");
}

function ChatUserAvatar() {
  const initials = getAccount()?.user.name.trim().split(/\s+/).slice(0, 2)
    .map((part) => part.charAt(0)).join("").toUpperCase();
  return (
    <WorkspaceAvatar size={40} className="bg-white/90 text-xs font-bold text-[#184b31]">
      {initials || "You"}
    </WorkspaceAvatar>
  );
}

function exportSummary(message: Message) {
  const records = message.facts?.length
    ? "\n\nSource data\n" + JSON.stringify(message.facts, null, 2)
    : "";
  const url = URL.createObjectURL(
    new Blob([message.text + records], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "founder-ai-summary.txt";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Facts({ data }: { data: unknown }) {
  if (!data || typeof data !== "object") return null;
  const fields = Object.entries(data).filter(
    ([, value]) =>
      value === null || ["number", "string", "boolean"].includes(typeof value),
  );
  const list = Array.isArray(data)
    ? data
    : "rows" in data && Array.isArray(data.rows)
      ? data.rows
      : [];
  const rows = list.filter(
    (row): row is Record<string, unknown> =>
      !!row && typeof row === "object" && !Array.isArray(row),
  );
  const keys = Array.from(new Set(rows.flatMap(Object.keys))).slice(0, 6);
  const cards = Array.isArray(data)
    ? []
    : fields.filter(
        ([key, value]) => amounts[key] && typeof value === "number",
      );
  const details = Array.isArray(data)
    ? []
    : fields.filter(([key]) => !cards.some(([card]) => card === key));
  if (!cards.length && !details.length && !keys.length) return null;
  return (
    <div className="mt-3 space-y-2.5 text-xs">
      {cards.length > 0 && (
        <dl className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          {cards.map(([key, value]) => (
            <div
              key={key}
              className={surface + " flex items-center gap-2.5 p-3"}
            >
              <ChartBarIcon
                size={23}
                className="shrink-0 text-emerald-200"
                aria-hidden="true"
              />
              <div>
                <dt className="text-white/75">{fieldLabel(key)}</dt>
                <dd className="mt-1 text-base font-bold tabular-nums">
                  {fieldValue(key, value)}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      )}
      {details.length > 0 && (
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-white/65">
          {details.map(([key, value]) => (
            <div className="flex gap-1" key={key}>
              <dt className="capitalize">{fieldLabel(key)}</dt>
              <dd className="text-white/90">{fieldValue(key, value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {keys.length > 0 && (
        <div className={surface + " overflow-x-auto p-3"}>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <FileTextIcon size={18} aria-hidden="true" />
            {keys.includes("outstanding")
              ? "Top Outstanding Invoices"
              : keys.includes("source") && keys.includes("amount")
                ? "Upcoming Cash Commitments"
                : "Supporting Records"}
          </p>
          <table className="w-full text-left">
            <thead>
              <tr>
                {keys.map((key) => (
                  <th
                    key={key}
                    scope="col"
                    className="px-2 py-1.5 capitalize text-white/75"
                  >
                    {fieldLabel(key)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className="border-t border-white/10">
                  {keys.map((key) => (
                    <td key={key} className="px-2 py-1.5">
                      {fieldValue(key, row[key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function FounderAi({ role }: { role: Role }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const root = "/" + encodeURIComponent(orgSlug);
  const url = "/workspaces" + root + "/ai";
  const [view, setView] = useState<View>();
  const [chat, setChat] = useState<Chat>();
  const [draft, setDraft] = useState("");
  const [partial, setPartial] = useState("");
  const [pendingPrompt, setPendingPrompt] = useState("");
  const [consent, setConsent] = useState(false);
  const user = getAccount()?.user.id;
  const consentKey = user ? JSON.stringify(["founder-ai-consent", user, orgSlug, role]) : null;

  function changeConsent(checked: boolean) {
    setConsent(checked);
    const key = consentKey;
    if (!key) return;
    try {
      if (checked) sessionStorage.setItem(key, "yes");
      else sessionStorage.removeItem(key);
    } catch {
      // Keep the current checkbox usable when browser storage is blocked.
    }
  }
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [rename, setRename] = useState(false);
  const [title, setTitle] = useState("");
  const [snapshot, setSnapshot] =
    useState<{ data: unknown; sources: { path: string; label: string }[] }[]>();
  const [allConversations, setAllConversations] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>();
  const controller = useRef<AbortController | null>(null);
  const messages = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);

  useLayoutEffect(() => {
    const pane = messages.current;
    if (pane && followLatest.current) pane.scrollTop = pane.scrollHeight;
  }, [chat, pendingPrompt, partial]);

  useEffect(() => {
    let ignore = false;
    void api<View>(url)
      .then(async (data) => {
        if (ignore) return;
        const key = consentKey;
        try {
          setConsent(Boolean(key && sessionStorage.getItem(key) === "yes"));
        } catch {
          setConsent(false);
        }
        setView(data);
        if (data.enabled && data.history[0]) {
          const recent = await api<Chat>(url + "/chats/" + data.history[0]._id);
          if (!ignore) setChat((current) => current ?? recent);
        }
      })
      .catch((error) => {
        if (!ignore) setFailure(errorMessage(error));
      });
    return () => {
      ignore = true;
      controller.current?.abort();
    };
  }, [url, consentKey]);

  async function refresh() {
    setView(await api<View>(url));
  }
  async function open(id: string) {
    setChat(await api<Chat>(url + "/chats/" + id));
    setRename(false);
  }
  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setFailure("");
    setNotice("");
    try {
      await action();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    const prompt = draft.trim();
    if (!view?.enabled || !prompt || !consent || busy) return;
    followLatest.current = true;
    setPendingPrompt(prompt);
    setPartial("");
    await perform(async () => {
      const request = new AbortController();
      controller.current = request;
      try {
        let id = chat?._id;
        if (!id) {
          id = (await api<{ _id: string }>(url + "/chats", "POST"))._id;
          await open(id);
        }
        const result = await fetch(
          "/api/founder" + url + "/chats/" + id + "/ask",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Founder-Client": "1",
            },
            body: JSON.stringify({ prompt, consent }),
            signal: request.signal,
          },
        );
        if (!result.ok)
          throw new Error(
            (await result.json()).error?.message ??
              "Founder AI could not answer.",
          );
        const reader = result.body?.getReader();
        if (!reader) throw new Error("The response stream was unavailable.");
        const decoder = new TextDecoder();
        let buffer = "";
        let completed = false;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line) continue;
            const event = JSON.parse(line);
            if (event.error) throw new Error(event.error);
            if (typeof event.delta === "string")
              setPartial((text) => text + event.delta);
            if (event.message) completed = true;
          }
        }
        if (!completed) throw new Error("The response ended early. Try again.");
        setDraft("");
        await open(id);
        await refresh();
      } catch (error) {
        if (!request.signal.aborted) throw error;
        setNotice("Request stopped.");
      } finally {
        controller.current = null;
        setPartial("");
        setPendingPrompt("");
      }
    });
  }
  function sourcePath(path: string) {
    if (path.startsWith("hr/")) return root + "/" + path;
    if (role === "custom") return root + "/custom/dashboard";
    if (role === "finance" && path.startsWith("invoices/")) return root + "/finance/invoices";
    if (role === "finance" && path === "customers") return root + "/finance/invoices";
    if (path === "cash-plan")
      return (
        root +
        (role === "owner"
          ? "/owner/cash-planning"
          : "/finance/cash-flow/forecast")
      );
    if (path === "accounts" && role === "owner")
      return root + "/owner/cash-planning";
    if (path === "my-expenses" && role !== "employee")
      return root + "/" + role + "/expenses";
    return root + "/" + role + "/" + path;
  }

  return (
    <section data-founder-ai className="flex h-full min-h-0 min-w-0 flex-col gap-2 overflow-hidden bg-[#0b0d0e] px-3 pb-2 pt-1 text-white sm:px-4 [&>header]:shrink-0">
      {role === "owner" && (
        <OwnerNavbar activePage="AI Assistant" title={null} breadcrumbs />
      )}
      <header className="flex items-center gap-4 py-1">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#0d2a1d] text-emerald-100">
          <SparkleIcon size={32} aria-hidden="true" />
        </span>
        <div>
          <h1 className="flex flex-wrap items-center gap-3 text-[26px] font-bold tracking-tight">
            {view?.name ?? "Founder OS AI"}{" "}
            <span className="rounded-full border border-emerald-500/25 bg-[#123023] px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              Beta
            </span>
          </h1>
          <p className="text-sm text-white/80">
            Your business copilot for finance, expenses, invoices, and more.
          </p>
        </div>
      </header>
      {failure && (
        <p
          role="alert"
          className="rounded-lg border border-red-400/20 bg-red-500/10 p-3 text-sm text-red-200"
        >
          {failure}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-emerald-200">
          {notice}
        </p>
      )}
      {!view && !failure && <p role="status">Loading Founder AI…</p>}
      {view && (
        <section className="relative shrink-0 rounded-2xl border border-white/20 bg-[#151718] px-3 py-2 sm:px-5" aria-labelledby="ai-settings-title">
          <div className="flex items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-gradient-to-br from-[#35383a] to-[#242627]">
              <SparkleIcon size={27} aria-hidden="true" />
            </span>
            <div>
              <h2 id="ai-settings-title" className="text-xl font-bold tracking-tight sm:text-2xl">Chat consent</h2>
              <p className="mt-0.5 text-sm text-white/65">Choose whether to allow Gemini to process your chat.</p>
            </div>
            <button type="button" className={button + " ml-auto shrink-0"} aria-controls="founder-ai-settings-controls"
              aria-expanded={settingsOpen ?? false} onClick={() => setSettingsOpen((open) => !open)}>
              {settingsOpen ? "Hide settings" : "Show settings"}
            </button>
          </div>
          {settingsOpen && <div id="founder-ai-settings-controls" className="absolute inset-x-0 top-full z-30 mt-1 rounded-xl border border-white/20 bg-[#151718] p-4 shadow-2xl">
          {view.canManage && <Link className="text-emerald-300 underline" href={root + "/owner/ai-settings"}>Manage workspace AI settings</Link>}
          <label className="mt-4 flex items-start gap-2 border-t border-white/15 pt-4 text-xs text-white/70">
            <input type="checkbox" className="mt-0.5 accent-emerald-500" checked={consent} disabled={!view.enabled}
              onChange={(event) => changeConsent(event.target.checked)} />
            <span>Allow Google Gemini to process this chat and relevant authorized workspace data. Avoid entering passwords, keys, or bank credentials.</span>
          </label>
          </div>}
        </section>
      )}
      {view && !view.enabled && (
        <p className={panel + " text-sm"}>
          Founder AI is disabled for this workspace or role. An owner can enable it in AI
          Settings.
        </p>
      )}
      {view && (
        <div className="grid min-h-0 min-w-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-2.5 lg:grid-cols-[minmax(200px,19.5%)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
          <aside className={surface + " flex max-h-36 min-h-0 min-w-0 flex-col gap-2 overflow-hidden p-2.5 sm:p-3 lg:max-h-none"}>
            <button
              type="button"
              className={greenButton + " w-full"}
              disabled={busy || !view.enabled}
              onClick={() => {
                setChat(undefined);
                setDraft("");
                setRename(false);
                setSnapshot(undefined);
              }}
            >
              <PlusIcon size={18} aria-hidden="true" /> New Chat
            </button>
            <h2 className="px-1 pt-2 text-sm font-semibold">
              Recent Conversations
            </h2>
            {!view.history.length && (
              <p className="px-1 text-xs text-white/60">
                No conversations yet.
              </p>
            )}
            <ul className="flex min-h-0 gap-1 overflow-x-auto lg:block lg:space-y-1 lg:overflow-y-auto lg:overscroll-contain">
              {view.history
                .slice(0, allConversations ? undefined : 5)
                .map((row) => (
                  <li key={row._id} className="w-48 shrink-0 lg:w-auto">
                    <button
                      disabled={busy}
                      aria-current={chat?._id === row._id ? "true" : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2.5 text-left text-xs ${chat?._id === row._id ? "border-emerald-400 bg-[#123626] text-white" : "border-transparent border-b-white/10 hover:bg-white/5"}`}
                      onClick={() => void perform(() => open(row._id))}
                    >
                      <ChatDotsIcon
                        size={20}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm">
                          {row.title}
                        </span>
                        {row.updatedAt && (
                          <time
                            dateTime={row.updatedAt}
                            className="mt-1 block text-[11px] text-white/60"
                          >
                            {new Date(row.updatedAt).toLocaleString()}
                          </time>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
            {view.history.length > 5 && (
              <button
                type="button"
                className="mx-auto flex items-center gap-2 text-xs font-medium text-emerald-300 hover:underline"
                aria-expanded={allConversations}
                onClick={() => setAllConversations((value) => !value)}
              >
                {allConversations
                  ? "Show Recent Conversations"
                  : "View All Conversations"}{" "}
                <ArrowRightIcon size={16} aria-hidden="true" />
              </button>
            )}
          </aside>
          <div
            className={
              surface + " flex min-h-0 min-w-0 flex-col overflow-hidden p-2.5 sm:p-4"
            }
          >
            <div ref={messages} role="region" aria-label="Chat messages" tabIndex={0}
              onScroll={({ currentTarget }) => {
                followLatest.current = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 48;
              }}
              className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1 focus-visible:outline-emerald-400">
            <button
              className={button}
              disabled={busy || !view.enabled}
              onClick={() =>
                void perform(async () => {
                  setSnapshot(await api<typeof snapshot>(url + "/snapshot"));
                })
              }
            >
              Load workspace snapshot
            </button>
            {snapshot && (
              <section aria-label="Workspace snapshot">
                <h2 className="text-sm font-semibold">Workspace snapshot</h2>
                <p className="text-xs text-white/65">
                  Calculated by Founder OS without a Gemini request.
                </p>
                {snapshot.map(({ data, sources }, index) => (
                  <div key={index}>
                    <Facts data={data} />
                    {sources.map(({ path, label }) => (
                      <Link
                        key={path}
                        className={button + " mt-2 inline-flex"}
                        href={sourcePath(path)}
                      >
                        {label}
                      </Link>
                    ))}
                  </div>
                ))}
              </section>
            )}
            {chat && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                {rename ? (
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void perform(async () => {
                        await api(url + "/chats/" + chat._id, "PATCH", {
                          title,
                        });
                        await open(chat._id);
                        await refresh();
                      });
                    }}
                  >
                    <input
                      aria-label="Conversation title"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      required
                      maxLength={80}
                      className={field}
                    />
                    <button className={button} disabled={busy}>
                      Save name
                    </button>
                    <button
                      type="button"
                      className={button}
                      onClick={() => setRename(false)}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <h2 className="text-sm font-semibold">{chat.title}</h2>
                )}
                <div className="flex gap-2">
                  {!rename && (
                    <button
                      className={button}
                      disabled={busy}
                      onClick={() => {
                        setTitle(chat.title);
                        setRename(true);
                      }}
                    >
                      Rename
                    </button>
                  )}
                  <button
                    className={button}
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Delete this conversation?"))
                        void perform(async () => {
                          await api(url + "/chats/" + chat._id, "DELETE");
                          setChat(undefined);
                          await refresh();
                        });
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
            {!chat?.messages.length && !pendingPrompt && (
              <div className="space-y-2">
                <h2 className="font-semibold">How can Founder AI help?</h2>
                <div className="flex flex-wrap gap-2">
                  {suggestions[role].map((prompt) => (
                    <button
                      type="button"
                      key={prompt}
                      disabled={busy}
                      className={button}
                      onClick={() => setDraft(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chat?.messages.map((message) => (
              <article key={message.id} className={surface + " p-3"}>
                <div className="flex items-start gap-3">
                  {message.role === "user" ? <ChatUserAvatar /> : (
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#075730] text-white">
                      <SparkleIcon size={22} aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h3 className="mb-1 text-sm font-semibold">
                      {message.role === "user" ? "You" : view.name}
                    </h3>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white/90">
                      {message.text}
                    </p>
                  </div>
                </div>
                {message.facts?.map((fact, index) => (
                  <Facts key={index} data={fact} />
                ))}
                {message.sources?.length ? (
                  <section className={surface + " mt-3 p-3"}>
                    <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                      <TargetIcon size={19} aria-hidden="true" />
                      Open Source Records
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {message.sources.map((source) => (
                        <Link
                          className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/45 bg-[#12271b] px-3 py-1.5 text-xs text-white hover:bg-[#1b3a29]"
                          key={source.path}
                          href={sourcePath(source.path)}
                        >
                          {source.label}
                          <ArrowRightIcon size={14} aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  </section>
                ) : null}
                {chat && [message.action, message.action?.next].map(action => action && (
                  <ActionCard key={action.id} action={action} endpoint={url + "/chats/" + chat._id + "/records"}
                    href={sourcePath(action.path)} reload={() => open(chat._id)} />
                ))}
                {message.proposal && (
                  <div className="mt-3 space-y-2 rounded-lg border border-emerald-400/30 p-3 text-xs">
                    <h4 className="font-semibold">Automation proposal</h4>
                    <Facts data={message.proposal.settings} />
                    <p>
                      Working days{" "}
                      {(message.proposal.settings.days as number[])
                        .map(
                          (day) =>
                            ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
                              day
                            ],
                        )
                        .join(", ")}
                    </p>
                    <p>
                      {message.proposal.eligibleItems} preview items · Expires{" "}
                      {new Date(
                        message.proposal.expiresAt,
                      ).toLocaleTimeString()}
                    </p>
                    <div className="flex gap-2">
                      {[true, false].map((confirm) => (
                        <button
                          key={String(confirm)}
                          className={button}
                          disabled={busy}
                          onClick={() =>
                            void perform(async () => {
                              if (!chat || !message.proposal) return;
                              await api(
                                url + "/chats/" + chat._id + "/actions",
                                "POST",
                                { actionId: message.proposal.id, confirm },
                              );
                              await open(chat._id);
                              setNotice(
                                confirm
                                  ? "Rule saved in Automation Centre."
                                  : "Proposal cancelled.",
                              );
                            })
                          }
                        >
                          {confirm
                            ? message.proposal?.settings.enabled
                              ? "Confirm and enable rule"
                              : "Confirm paused rule"
                            : "Cancel proposal"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {message.role === "model" && (
                  <button
                    type="button"
                    className={button + " mt-3 inline-flex items-center gap-2"}
                    onClick={() => exportSummary(message)}
                  >
                    <DownloadSimpleIcon size={17} aria-hidden="true" /> Export
                    Summary
                  </button>
                )}
              </article>
            ))}
            {pendingPrompt && (
              <div className="space-y-2 rounded-lg border border-white/10 p-3 text-sm">
                <div className="flex items-start gap-3">
                  <ChatUserAvatar />
                  <div className="min-w-0">
                    <h3 className="mb-1 font-semibold">You</h3>
                    <p className="whitespace-pre-wrap break-words text-white/90">{pendingPrompt}</p>
                  </div>
                </div>
                <p className="whitespace-pre-wrap" role="status">
                  {partial || "Founder AI is reviewing your request…"}
                </p>
              </div>
            )}
            {role === "employee" && view.drafts && (
              <FounderAiReceipt root={root} consent={view.enabled && consent} />
            )}
            </div>
            <form
              className="shrink-0 pt-2"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              {view.enabled && !consent && (
                <button type="button" className="mb-2 text-left text-xs text-emerald-200 underline underline-offset-2" onClick={() => setSettingsOpen(true)}>
                  Allow Gemini in Chat consent to send messages
                </button>
              )}
              <div className="flex min-w-0 items-end gap-3 rounded-xl border border-white/35 bg-[#181b1e] p-1.5 focus-within:border-emerald-400">
                <SparkleIcon
                  size={22}
                  className="mb-2 ml-2 shrink-0 text-white/75"
                  aria-hidden="true"
                />
                <textarea
                  aria-label="Ask Founder AI"
                  rows={2}
                  maxLength={2000}
                  className="min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2 text-sm text-white outline-none placeholder:text-white/50"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    if (!event.repeat) event.currentTarget.form?.requestSubmit();
                  }}
                  placeholder="Ask anything about your business…"
                />
                <button
                  aria-label="Send message"
                  className={greenButton + " size-11 shrink-0 !p-0"}
                  disabled={busy || !view.enabled || !consent || !draft.trim()}
                >
                  <PaperPlaneTiltIcon size={22} aria-hidden="true" />
                </button>
                {pendingPrompt && (
                  <button
                    type="button"
                    className={button}
                    onClick={() => controller.current?.abort()}
                  >
                    Stop
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
