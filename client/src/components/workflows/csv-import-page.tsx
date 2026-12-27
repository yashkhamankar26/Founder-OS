"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import {
  CheckCircleIcon,
  DownloadSimpleIcon,
  FileArrowUpIcon,
  FileTextIcon,
  SlidersHorizontalIcon,
  TableIcon,
  UploadSimpleIcon,
  XIcon,
  type Icon,
} from "@phosphor-icons/react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { api, errorMessage } from "@/lib/api";
import { refreshWorkspace } from "@/lib/workspace-state";
import { button, field, panel, useWorkflows } from "./workflow-client";

const fields = {
  customers: ["Company", "Contact", "Email", "City"],
  invoices: [
    "Invoice number",
    "Customer",
    "Issue date",
    "Due date",
    "Total",
    "Paid amount",
    "Historical payment date",
  ],
  bank: ["Date", "Description", "Signed amount", "Reference"],
};
const required = { customers: 1, invoices: 5, bank: 3 };
type ImportType = keyof typeof fields;
type Row = {
  row: number;
  values: string[];
  ready: boolean;
  excluded: boolean;
  error: string;
  duplicate: string;
};

const ownerPanel = "rounded-xl border border-white/[0.16] bg-[#141414] px-4 py-[14px] sm:px-5";
const ownerField = "block h-8 w-full min-w-0 rounded-[7px] border border-white/25 bg-[#121212] px-3 text-[13px] text-white scheme-dark focus:border-emerald-400 focus:outline-none disabled:opacity-60";
const ownerButton = "inline-flex min-h-[33px] shrink-0 items-center justify-center gap-2.5 rounded-[8px] border px-4 py-1.5 text-[13px] font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";
const ownerPrimary = ownerButton + " border-[#219754] bg-[#087c39] hover:enabled:bg-[#07652f]";
const ownerSecondary = ownerButton + " border-white/35 bg-[#121212] hover:bg-white/10";

function ImportIcon({ icon: Icon, large = false }: { icon: Icon; large?: boolean }) {
  return <span className={`grid shrink-0 place-items-center rounded-[11px] bg-[#252525] text-white ${large ? "size-[54px]" : "size-12"}`}>
    <Icon size={large ? 28 : 25} weight="bold" aria-hidden="true" />
  </span>;
}

function ImportHeading({ icon, title, children }: { icon: Icon; title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 sm:gap-[26px]">
      <ImportIcon icon={icon} />
      <div className="min-w-0">
        <h2 className="text-[18px] leading-6 font-bold tracking-[-0.02em]">{title}</h2>
        <p className="text-[13px] leading-5 text-white/80">{children}</p>
      </div>
    </div>
  );
}

export function readCsv(text: string) {
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let closed = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else cell += c;
    } else if (c === "," || c === "\n" || c === "\r") {
      row.push(cell);
      cell = "";
      closed = false;
      if (c !== ",") {
        records.push(row);
        row = [];
        if (c === "\r" && source[i + 1] === "\n") i++;
      }
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (c === '"' || closed)
      throw new Error(
        "Invalid quoted field in CSV record " + (records.length + 1) + ".",
      );
    else cell += c;
  }
  if (quoted) throw new Error("A quoted field is incomplete.");
  if (cell || row.length || closed) records.push([...row, cell]);
  return records;
}

function downloadErrors(rows: Row[], names: string[]) {
  const escape = (input: unknown) => {
    let value = String(input ?? "");
    if (/^\s*[=+@\-\t\r]/.test(value) && !/^-?\d+(\.\d+)?$/.test(value))
      value = "'" + value;
    return '"' + value.replaceAll('"', '""') + '"';
  };
  const csv = [
    ["Record", ...names, "Reason"],
    ...rows.map((row) => [
      row.row,
      ...row.values,
      row.error || row.duplicate || "Excluded by reviewer",
    ]),
  ]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "founder-os-import-rejected.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CsvImportPage() {
  const { data, error, setError, endpoint, workspace } = useWorkflows();
  const finance = usePathname().includes("/finance/");
  const queryType = useSearchParams().get("type");
  const requested = finance ? "bank" : queryType;
  const [type, setType] = useState<ImportType>(
    requested === "invoices" || requested === "bank" ? requested : "customers",
  );
  const [raw, setRaw] = useState<string[][]>([]);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<number[]>([]);
  const [accountId, setAccount] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [excluded, setExcluded] = useState<number[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [result, setResult] = useState<{ count: number; replayed: boolean }>();
  const [busy, setBusy] = useState(false);
  const fileChooser = useRef<HTMLInputElement>(null);
  const fileRevision = useRef(0);
  const names = fields[type];
  const accepted = rows.filter(
    (row) => row.ready && !excluded.includes(row.row),
  );
  const rejected = rows.filter(
    (row) => !row.ready || excluded.includes(row.row),
  );
  const blocking = rejected.some((row) => !excluded.includes(row.row));

  function reset() {
    setRows([]);
    setExcluded([]);
    setResult(undefined);
    setConfirmed(false);
    setError("");
  }

  function clearFile() {
    fileRevision.current += 1;
    reset();
    setRaw([]);
    setFileName("");
    setMapping([]);
    if (fileChooser.current) fileChooser.current.value = "";
  }

  function chooseType(value: ImportType) {
    clearFile();
    setType(value);
  }

  function chooseColumn(index: number, value: number) {
    reset();
    setMapping((old) => old.map((column, i) => i === index ? value : column));
  }

  function excludeRow(row: number, exclude: boolean) {
    setConfirmed(false);
    setExcluded((old) => exclude ? [...old, row] : old.filter((number) => number !== row));
  }

  async function upload(file?: File) {
    if (!file) return;
    clearFile();
    const revision = fileRevision.current;
    try {
      if (file.size > 500000)
        throw new Error("Use a CSV under 500 KB with up to 300 data records.");
      const records = readCsv(await file.text());
      if (revision !== fileRevision.current) return;
      if (records.length < 2 || records.length > 301)
        throw new Error("Include a header and 1–300 data records.");
      setRaw(records);
      setFileName(file.name.slice(0, 200));
      setMapping(
        names.map((name, index) => {
          const match = records[0].findIndex(
            (col) => col.trim().toLowerCase() === name.toLowerCase(),
          );
          return match >= 0 ? match : index < records[0].length ? index : -1;
        }),
      );
    } catch (failure) {
      if (revision === fileRevision.current) setError(errorMessage(failure));
    }
  }

  async function request(commit: boolean) {
    setError("");
    setBusy(true);
    const payload = {
      type,
      fileName,
      accountId: type === "bank" ? accountId : undefined,
      excluded,
      rows: raw
        .slice(1)
        .flatMap((row, index) =>
          row.some((value) => value.trim())
            ? [{ row: index + 2, values: mapping.map((i) => row[i] ?? "") }]
            : [],
        ),
    };
    try {
      if (commit) {
        setResult(await api(endpoint + "/imports/commit", "POST", payload));
        await refreshWorkspace();
      } else {
        const preview = await api<{ rows: Row[] }>(
          endpoint + "/imports/preview",
          "POST",
          payload,
        );
        setRows(preview.rows);
        setConfirmed(false);
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (!finance) {
    const setupHref = workspace + "/owner/setup";
    const canPreview = raw.length > 0 && !mapping.slice(0, required[type]).includes(-1) && (type !== "bank" || Boolean(accountId));
    return (
      <OwnerWorkspacePage activePage="Workspace Setup" breadcrumbExtra="Import CSV" title={null}>
        <div className="@container space-y-4 pb-6 text-white">
          <header className="flex items-center gap-4 pb-0.5 sm:gap-7">
            <ImportIcon icon={FileTextIcon} large />
            <div>
              <h1 className="text-[24px] leading-7 font-bold tracking-[-0.02em]">Import CSV</h1>
              <p className="mt-0.5 text-[14px] leading-5 text-white/80">Map columns and review every record before saving.</p>
            </div>
          </header>

          {error && <p role="alert" className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">{error}</p>}

          {result ? (
            <section className={ownerPanel}>
              <ImportHeading icon={CheckCircleIcon} title="Import complete">
                {result.count} records {result.replayed ? "were already imported in this batch" : "imported"}. {excluded.length} excluded.
              </ImportHeading>
              <div className="mt-4 flex flex-wrap gap-3">
                {rejected.length > 0 && (
                  <button type="button" className={ownerSecondary} onClick={() => downloadErrors(rejected, names)}>
                    <DownloadSimpleIcon size={16} aria-hidden="true" />
                    Download rejected rows
                  </button>
                )}
                <button type="button" className={ownerPrimary} onClick={clearFile}>Start another import</button>
                <Link href={setupHref} className={ownerSecondary}>Return to setup</Link>
              </div>
            </section>
          ) : (
            <>
              <section className={ownerPanel}>
                <ImportHeading icon={UploadSimpleIcon} title="Import Source">
                  Select the type of data and upload your CSV file.
                </ImportHeading>
                <fieldset disabled={busy} className="mt-2 min-w-0 space-y-2 sm:ml-[74px]">
                  <div className="grid min-w-0 items-end gap-x-5 gap-y-3 @min-[760px]:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_auto] @min-[1200px]:max-w-[1184px] @min-[1200px]:gap-x-8">
                    <label className="min-w-0 space-y-1 text-[13px]">
                      <span className="block">Import type</span>
                      <select className={ownerField} value={type} onChange={(event) => chooseType(event.target.value as ImportType)}>
                        <option value="customers">Customers</option>
                        <option value="invoices">Invoices</option>
                        <option value="bank">Bank transactions</option>
                      </select>
                    </label>
                    <div className="min-w-0 space-y-1 text-[13px]">
                      <span className="block">CSV file</span>
                      <div className={ownerField + " flex items-center gap-3 pr-1.5"}>
                        <FileTextIcon size={17} className="shrink-0" aria-hidden="true" />
                        <span className={`min-w-0 flex-1 truncate ${fileName ? "" : "text-white/65"}`} title={fileName || undefined}>{fileName || "No file selected"}</span>
                        {fileName && (
                          <button type="button" aria-label="Remove CSV file" onClick={clearFile} className="grid size-6 shrink-0 place-items-center rounded hover:bg-white/10">
                            <XIcon size={16} weight="bold" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      ref={fileChooser}
                      type="file"
                      accept=".csv,text/csv"
                      hidden
                      onChange={(event) => void upload(event.target.files?.[0])}
                    />
                    <button type="button" className={ownerPrimary} onClick={() => fileChooser.current?.click()}>
                      <UploadSimpleIcon size={18} weight="bold" aria-hidden="true" />
                      {fileName ? "Change file" : "Choose file"}
                    </button>
                  </div>
                  {type === "bank" && (
                    <label className="block max-w-sm space-y-1 text-[13px]">
                      <span className="block">Bank account</span>
                      <select className={ownerField} value={accountId} onChange={(event) => { reset(); setAccount(event.target.value); }}>
                        <option value="">Select a bank account</option>
                        {data?.accounts.filter((row) => row.kind === "Bank" && row.status !== "Locked").map((row) => (
                          <option key={row.id} value={row.id}>{row.name}</option>
                        ))}
                      </select>
                      {data?.writeFinance && !data.accounts.some((row) => row.kind === "Bank" && row.status !== "Locked") && (
                        <Link className="inline-block text-emerald-300 hover:underline" href={workspace + "/owner/settings/bank-account"}>Add bank account</Link>
                      )}
                    </label>
                  )}
                  <p className="text-[13px] leading-5 text-white/80">
                    {type === "bank"
                      ? "Use positive amounts for deposits and negative amounts for withdrawals. Statement rows enter reconciliation without posting cash."
                      : type === "invoices"
                        ? "Use YYYY-MM-DD dates. Historical paid amounts update receivables without posting cash."
                        : "Company names and non-empty email addresses are checked within this workspace."}
                  </p>
                </fieldset>
              </section>

              <section className={ownerPanel}>
                <ImportHeading icon={SlidersHorizontalIcon} title="Map Columns">
                  Match your CSV columns with Founder OS fields.
                </ImportHeading>
                {raw.length > 0 ? (
                  <fieldset disabled={busy} className="mt-2 grid min-w-0 gap-x-6 gap-y-2 sm:ml-[74px] @min-[650px]:grid-cols-2 @min-[980px]:grid-cols-3 @min-[1200px]:gap-x-8">
                    {names.map((name, index) => (
                      <label key={name} className="min-w-0 space-y-1 text-[13px]">
                        <span className="block">{name}{index < required[type] ? " (required)" : ""}</span>
                        <select className={ownerField} value={mapping[index]} onChange={(event) => chooseColumn(index, Number(event.target.value))}>
                          <option value={-1}>Unmapped</option>
                          {raw[0].map((header, column) => (
                            <option key={column} value={column}>{header || "Column " + (column + 1)}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </fieldset>
                ) : (
                  <p className="mt-2 text-[13px] text-white/70 sm:ml-[74px]">Choose a CSV file to map its columns.</p>
                )}
              </section>

              <section className={ownerPanel}>
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <ImportHeading icon={TableIcon} title="Preview and Confirm">
                    {rows.length
                      ? `${accepted.length} will be imported. ${excluded.length} excluded.${blocking ? " Exclude all rejected rows before confirming." : ""}`
                      : "Review the validation results before confirming your import."}
                  </ImportHeading>
                  {rejected.length > 0 && (
                    <button type="button" className={ownerPrimary} disabled={busy} onClick={() => downloadErrors(rejected, names)}>
                      <DownloadSimpleIcon size={17} weight="bold" aria-hidden="true" />
                      Download rejected rows
                    </button>
                  )}
                </header>

                {rows.length > 0 && (
                  <div className="mt-3 max-h-[210px] overflow-auto">
                    <table className={`w-full text-left text-xs ${type === "invoices" ? "min-w-[1040px]" : "min-w-[640px]"}`}>
                      <thead className="sticky top-0 z-10 bg-[#141414]">
                        <tr className="border-b border-white/20 [&>th]:whitespace-nowrap [&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold">
                          <th scope="col"><span className="sr-only">Exclude</span></th>
                          <th scope="col">Record</th>
                          {names.map((name) => <th key={name} scope="col">{name}</th>)}
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => {
                          const isExcluded = excluded.includes(row.row);
                          return (
                            <tr key={row.row} className="border-b border-white/15 odd:bg-white/[0.025] [&>td]:px-3 [&>td]:py-2">
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={"Exclude record " + row.row}
                                  className="size-3.5 align-middle accent-emerald-600 scheme-dark"
                                  disabled={busy}
                                  checked={isExcluded}
                                  onChange={(event) => excludeRow(row.row, event.target.checked)}
                                />
                              </td>
                              <td>{row.row}</td>
                              {row.values.map((value, index) => (
                                <td key={index} className="max-w-[240px] break-words">{value}</td>
                              ))}
                              <td className="max-w-[280px] break-words">{isExcluded ? "Excluded" : row.error || row.duplicate || "Will import"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <footer className="mt-[29px] flex flex-wrap items-center justify-between gap-3">
                  {rows.length > 0 ? (
                    <label className="flex items-center gap-3 text-[13px]">
                      <input type="checkbox" className="size-4 shrink-0 accent-emerald-600 scheme-dark" disabled={busy} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                      I reviewed the rows marked for import
                    </label>
                  ) : <span />}
                  <div className="flex flex-wrap gap-3">
                    <Link href={setupHref} className={ownerSecondary}>Cancel</Link>
                    {rows.length > 0 ? (
                      <button type="button" className={ownerPrimary} disabled={busy || blocking || !accepted.length || !confirmed} onClick={() => void request(true)}>
                        <FileArrowUpIcon size={17} weight="bold" aria-hidden="true" />
                        {busy ? "Importing…" : "Confirm import"}
                      </button>
                    ) : (
                      <button type="button" className={ownerPrimary} disabled={busy || !canPreview} onClick={() => void request(false)}>
                        <TableIcon size={17} aria-hidden="true" />
                        {busy ? "Validating…" : "Validate and preview"}
                      </button>
                    )}
                  </div>
                </footer>
              </section>
            </>
          )}
        </div>
      </OwnerWorkspacePage>
    );
  }

  return (
    <main className="space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold">Import CSV</h1>
        <p className="text-sm text-white/70">
          Map columns and review every record before saving.
        </p>
      </header>
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      {result ? (
        <section className={panel}>
          <h2 className="font-semibold">Import complete</h2>
          <p className="my-2 text-sm">
            {result.count} records{" "}
            {result.replayed
              ? "were already imported in this batch"
              : "imported"}
            . {excluded.length} excluded.
          </p>
          {rejected.length > 0 && (
            <button
              className={button}
              data-workspace-button="secondary"
              onClick={() => downloadErrors(rejected, names)}
            >
              Download rejected rows
            </button>
          )}
          <button
            className={button + " ml-2"}
            data-workspace-button="primary"
            onClick={clearFile}
          >
            Start another import
          </button>
          {data?.owner && (
            <Link
              href={workspace + "/owner/setup"}
              className="ml-3 text-sm text-emerald-300"
            >
              Return to setup
            </Link>
          )}
          {finance && (
            <Link
              href={workspace + "/finance/reconciliation"}
              className="ml-3 text-sm text-emerald-300"
            >
              Open reconciliation
            </Link>
          )}
        </section>
      ) : (
        <>
          <section className={panel + " grid gap-4 sm:grid-cols-3"}>
            <label className="text-sm">
              Import type
              <select
                className={field}
                disabled={finance}
                value={type}
                onChange={(event) => chooseType(event.target.value as ImportType)}
              >
                <option value="customers">Customers</option>
                <option value="invoices">Invoices</option>
                <option value="bank">Bank transactions</option>
              </select>
            </label>
            <label className="text-sm">
              CSV file
              <input
                key={type}
                ref={fileChooser}
                type="file"
                accept=".csv,text/csv"
                className={field}
                onChange={(event) => void upload(event.target.files?.[0])}
              />
            </label>
            {type === "bank" && (
              <label className="text-sm">
                Bank account
                <select
                  className={field}
                  value={accountId}
                  onChange={(event) => {
                    reset();
                    setAccount(event.target.value);
                  }}
                >
                  <option value="">Select a bank account</option>
                  {data?.accounts
                    .filter(
                      (row) => row.kind === "Bank" && row.status !== "Locked",
                    )
                    .map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                </select>
                {data?.writeFinance &&
                  !data.accounts.some(
                    (row) => row.kind === "Bank" && row.status !== "Locked",
                  ) && (
                    <Link
                      className="mt-1 inline-block text-emerald-300"
                      href={
                        workspace +
                        (finance
                          ? "/finance/accounts/add"
                          : "/owner/settings/bank-account")
                      }
                    >
                      Add bank account
                    </Link>
                  )}
              </label>
            )}
            <p className="text-sm text-white/65 sm:col-span-3">
              {type === "bank"
                ? "Use positive amounts for deposits and negative amounts for withdrawals. Statement rows enter reconciliation without posting cash."
                : type === "invoices"
                  ? "Use YYYY-MM-DD dates. Historical paid amounts update receivables without posting cash."
                  : "Company names and non-empty email addresses are checked within this workspace."}
            </p>
          </section>
          {raw.length > 0 && (
            <section className={panel}>
              <h2 className="font-semibold">Map columns</h2>
              <div className="my-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {names.map((name, index) => (
                  <label key={name} className="text-sm">
                    {name}
                    {index < required[type] ? " (required)" : ""}
                    <select
                      className={field}
                      value={mapping[index]}
                      onChange={(event) => chooseColumn(index, Number(event.target.value))}
                    >
                      <option value={-1}>Unmapped</option>
                      {raw[0].map((header, col) => (
                        <option value={col} key={col}>
                          {header || "Column " + (col + 1)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <button
                className={button}
                data-workspace-button="primary"
                disabled={
                  busy ||
                  mapping.slice(0, required[type]).includes(-1) ||
                  (type === "bank" && !accountId)
                }
                onClick={() => void request(false)}
              >
                Validate and preview
              </button>
            </section>
          )}
          {rows.length > 0 && (
            <section className={panel + " space-y-3"}>
              <h2 className="font-semibold">Preview and confirm</h2>
              <p className="text-sm text-white/70">
                {accepted.length} will be imported. {excluded.length} excluded.{" "}
                {blocking ? "Exclude all rejected rows before confirming." : ""}
              </p>
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      <th>Record</th>
                      {names.map((name) => (
                        <th className="px-2" key={name}>
                          {name}
                        </th>
                      ))}
                      <th>Status</th>
                      <th>Exclude</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr className="border-b border-white/10" key={row.row}>
                        <td className="py-2">{row.row}</td>
                        {row.values.map((value, i) => (
                          <td key={i} className="px-2 py-2">
                            {value}
                          </td>
                        ))}
                        <td>
                          {excluded.includes(row.row)
                            ? "Excluded"
                            : row.error || row.duplicate || "Will import"}
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={"Exclude record " + row.row}
                            checked={excluded.includes(row.row)}
                            onChange={(event) => excludeRow(row.row, event.target.checked)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {rejected.length > 0 && (
                  <button
                    className={button}
                    data-workspace-button="secondary"
                    onClick={() => downloadErrors(rejected, names)}
                  >
                    Download rejected rows
                  </button>
                )}
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                  />
                  I reviewed the rows marked for import
                </label>
                <button
                  className={button}
                  data-workspace-button="primary"
                  disabled={busy || blocking || !accepted.length || !confirmed}
                  onClick={() => void request(true)}
                >
                  Confirm import
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
