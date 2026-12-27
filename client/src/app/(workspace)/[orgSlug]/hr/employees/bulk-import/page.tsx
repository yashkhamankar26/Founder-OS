"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  CloudArrowUp,
  DownloadSimple,
  FileText,
  Info,
  Question,
  ShieldCheck,
  Stack,
  UploadSimple,
  Warning,
} from "@phosphor-icons/react";
import { readCsv } from "@/components/workflows/csv-import-page";
import { ApiError, errorMessage } from "@/lib/api";
import { EmployeeTabs } from "../employee-directory";
import { control, panel, useHr } from "../../hr-shell";

const fields = {
  name: "Employee Name",
  email: "Work Email",
  department: "Department",
  title: "Designation",
  joiningDate: "Joining Date",
  employeeId: "Employee ID",
};
const template =
  "Full Name,Email,Department,Designation,Joining Date,Employee ID";
const sample =
  template +
  "\nRohit Bodalkar,rohit@example.com,Engineering,Software Developer,2025-01-15,EMP-001\nPriya Deshmukh,priya@example.com,HR,HR Executive,2025-02-01,EMP-002\nAman Rai,aman@example.com,Design,UI Designer,2025-02-10,EMP-003";
const instructions = [
  "Download the employee import template.",
  "Fill in employee details (e.g., Name, Email, Department, Designation, Joining Date, etc.).",
  "Upload the file (CSV or Excel).",
  "Map your file columns to Founder OS fields.",
  "Review the data, fix any validation errors, and import.",
];
const steps = [
  ["Upload File", "Choose a CSV or Excel file"],
  ["Map Columns", "Match file columns with employee fields"],
  ["Review & Import", "Validate data and import employees"],
];
const aliases: Record<string, string> = {
  fullname: "name",
  employeename: "name",
  name: "name",
  email: "email",
  workemail: "email",
  department: "department",
  designation: "title",
  title: "title",
  joiningdate: "joiningDate",
  employeeid: "employeeId",
};
const lower = (value?: string) => value?.trim().toLowerCase() ?? "";
const section = panel + " min-w-0 px-5 py-3";
const link =
  "inline-flex items-center gap-2 font-semibold text-[#57bfff] hover:underline";

export default function BulkImport() {
  const { data, base, submit, refresh } = useHr();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState("");
  const [dragging, setDragging] = useState(false);
  const directory = base + "employees";
  async function upload(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setShow("");
    setRows([]);
    setHeaders([]);
    setFile("");
    try {
      if (file.size > 10 * 1024 * 1024 || !/\.(csv|xls|xlsx)$/i.test(file.name))
        throw new Error("Choose a CSV, XLS or XLSX file up to 10 MB.");
      let table: string[][];
      if (/\.csv$/i.test(file.name)) table = readCsv(await file.text());
      else {
        const { read, utils } = await import("xlsx");
        const book = read(await file.arrayBuffer(), {
          sheetRows: 102,
          sheets: 0,
          cellFormula: false,
          dateNF: "yyyy-mm-dd",
        });
        table = utils.sheet_to_json<string[]>(book.Sheets[book.SheetNames[0]], {
          header: 1,
          raw: false,
          defval: "",
          blankrows: false,
          dateNF: "yyyy-mm-dd",
        });
      }
      const [head, ...body] = table.filter((row) =>
        row.some((value) => value.trim()),
      );
      if (
        !head ||
        !body.length ||
        body.length > 100 ||
        head.length > 50 ||
        body.some((row) => row.length > head.length)
      )
        throw new Error(
          "Use a header row and 1–100 employee records with up to 50 columns.",
        );
      const used = new Set<string>();
      setMapping(
        head.map((label) => {
          const key = aliases[lower(label).replace(/[^a-z]/g, "")];
          if (!key || used.has(key)) return "";
          used.add(key);
          return key;
        }),
      );
      setHeaders(head);
      setRows(body);
      setFile(file.name);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  const emails = new Set(data.members.map((row) => lower(row.email)));
  const ids = new Set(
    data.members.map((row) => lower(row.employeeId)).filter(Boolean),
  );
  const checked = rows.map((row, i) => {
    const value = (key: string) => row[mapping.indexOf(key)]?.trim() ?? "";
    const name = value("name"),
      email = value("email"),
      employeeId = value("employeeId"),
      joiningDate = value("joiningDate");
    const department = value("department"),
      title = value("title");
    const errors = [];
    if (!name || name.length > 200) errors.push("Check employee name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      errors.push("Check work email");
    if (employeeId.length > 80 || department.length > 120 || title.length > 120)
      errors.push("Field too long");
    if (
      joiningDate &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(joiningDate) ||
        !Number.isFinite(Date.parse(joiningDate)) ||
        new Date(joiningDate).toISOString().slice(0, 10) !== joiningDate)
    )
      errors.push("Use YYYY-MM-DD for joining date");
    const duplicate =
      emails.has(lower(email)) || (!!employeeId && ids.has(lower(employeeId)));
    if (!errors.length && !duplicate) {
      emails.add(lower(email));
      if (employeeId) ids.add(lower(employeeId));
    }
    return {
      index: i + 2,
      errors,
      duplicate,
      employee: {
        name,
        email,
        department,
        title,
        employeeId,
        joiningDate: joiningDate || undefined,
      },
    };
  });
  const ready = checked.filter((row) => !row.errors.length && !row.duplicate);
  const invalid = checked.filter((row) => row.errors.length);
  const duplicates = checked.filter((row) => row.duplicate);
  const step = !rows.length
    ? 0
    : mapping.includes("name") && mapping.includes("email")
      ? 2
      : 1;
  async function save() {
    if (busy || !ready.length) return;
    setBusy(true);
    setError("");
    try {
      await submit({
        action: "bulkInvite",
        rows: ready.map((row) => row.employee),
      });
      router.replace(directory);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) {
        try {
          await refresh();
          setShow("duplicates");
          setError(
            "The directory has been refreshed. Review the updated counts and retry any remaining records.",
          );
        } catch (refreshError) {
          setError(errorMessage(refreshError));
        }
      } else setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3 text-sm">
      <header className="flex items-center gap-5">
        <span className="grid size-[62px] place-items-center rounded-xl bg-[#19334d] text-[#57bfff]">
          <UploadSimple size={36} />
        </span>
        <div>
          <h1 className="text-[26px] font-bold leading-tight">
            Bulk Import Employees
          </h1>
          <p className="text-[15px] text-white/80">
            Add multiple employees at once using a CSV or Excel file.
          </p>
        </div>
      </header>
      <EmployeeTabs tab={2} />
      <ol className={panel + " grid gap-4 px-5 py-5 md:grid-cols-3"}>
        {steps.map(([label, caption], i) => (
          <li key={label} className="flex items-center justify-center gap-4">
            <span
              className={
                "grid size-9 place-items-center rounded-full text-base font-semibold " +
                (i === step ? "bg-[#00b947]" : "bg-[#292d32]")
              }
            >
              {i + 1}
            </span>
            <div>
              <b>{label}</b>
              <p className="text-[13px] text-white/80">{caption}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="grid gap-3 xl:grid-cols-[1.63fr_1fr]">
        <section className={section}>
          <div className="flex items-center gap-3">
            <FileText size={30} className="text-[#57bfff]" />
            <div>
              <h2 className="text-lg font-bold">Upload Employee File</h2>
              <p>Upload a CSV or Excel file containing employee details.</p>
            </div>
          </div>
          <input
            ref={input}
            hidden
            type="file"
            accept=".csv,.xls,.xlsx"
            onChange={(event) => {
              void upload(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <button
            disabled={busy}
            className={
              "mt-5 flex min-h-[162px] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#57bfff] " +
              (dragging ? "bg-[#19334d]" : "bg-[#14202a]")
            }
            onClick={() => input.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void upload(event.dataTransfer.files[0]);
            }}
          >
            <CloudArrowUp className="text-[#57bfff]" size={48} />
            <strong className="break-all text-base">
              {busy ? "Working…" : file || "Drag & drop your file here"}
            </strong>
            <span>or click to browse</span>
            <span className="mt-2 rounded-full bg-[#19334d] px-4 py-1 text-xs">
              CSV, XLS, XLSX (Max 10 MB)
            </span>
          </button>
          <div className="mt-3 flex flex-wrap justify-center gap-10">
            <a
              className={link}
              download="employee-template.csv"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(template + "\n")
              }
            >
              <DownloadSimple size={20} />
              Download Template
            </a>
            <button
              className={link}
              onClick={() => setShow(show === "sample" ? "" : "sample")}
            >
              <Question size={20} />
              See Sample File
            </button>
          </div>
          {show === "sample" && (
            <pre className="mt-3 overflow-auto text-xs">{sample}</pre>
          )}
        </section>
        <section className={section}>
          <h2 className="flex items-center gap-3 text-lg font-bold">
            <Info size={25} className="text-[#57bfff]" />
            Import Instructions
          </h2>
          <ol className="mt-5 space-y-3">
            {instructions.map((text, i) => (
              <li key={text} className="flex gap-4">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#19334d] text-[#57bfff]">
                  {i + 1}
                </span>
                {text}
              </li>
            ))}
          </ol>
        </section>
      </div>
      <div className="grid gap-3 xl:grid-cols-[1.74fr_1fr]">
        <section className={section}>
          <div className="flex items-center gap-3">
            <Stack size={30} className="text-[#57bfff]" />
            <div>
              <h2 className="text-lg font-bold">Column Mapping & Preview</h2>
              <p>
                Match the columns from your file with Founder OS employee
                fields.
              </p>
            </div>
          </div>
          <div className="mt-3 max-h-52 overflow-auto">
            <table className="w-full min-w-[580px] text-left">
              <thead className="bg-[#24282c]">
                <tr>
                  {[
                    "Your File Column",
                    "Map to Founder OS Field",
                    "Sample Data (First 3 Rows)",
                  ].map((label) => (
                    <th className="px-2 py-1.5" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {headers.map((header, i) => (
                  <tr key={i} className="border-b border-white/10">
                    <td className="max-w-48 truncate px-2">{header}</td>
                    <td className="p-1">
                      <select
                        aria-label={"Map " + header}
                        className={control + " w-full !py-1"}
                        value={mapping[i]}
                        disabled={busy}
                        onChange={(event) => {
                          const key = event.target.value;
                          setMapping(
                            mapping.map((old, j) =>
                              j === i ? key : old === key ? "" : old,
                            ),
                          );
                        }}
                      >
                        <option value="">Skip column</option>
                        {Object.entries(fields).map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="max-w-80 truncate px-2">
                      {rows
                        .slice(0, 3)
                        .map((row) => row[i])
                        .join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && (
              <p className="py-6 text-center text-white/65">
                Upload a file to preview its columns.
              </p>
            )}
          </div>
        </section>
        <section className={section}>
          <div className="flex items-center gap-3">
            <ShieldCheck size={30} className="text-[#57bfff]" />
            <div>
              <h2 className="text-lg font-bold">Validation Status</h2>
              <p>
                {rows.length
                  ? "We've checked your file for required fields and data issues."
                  : "Name and work email are required."}
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-2 font-semibold">
            <div className="flex items-center gap-4 rounded-lg bg-[#0c4026] p-3 text-green-300">
              <CheckCircle size={22} />
              {ready.length} records ready to import
            </div>
            <div className="flex items-center gap-4 rounded-lg border border-white/10 p-3">
              <Warning size={22} className="text-red-400" />
              {invalid.length}{" "}
              {invalid.length === 1 ? "record has" : "records have"} errors
              <button
                className={link + " ml-auto"}
                onClick={() => setShow(show === "errors" ? "" : "errors")}
              >
                View Errors
              </button>
            </div>
            <div className="flex items-center gap-4 rounded-lg border border-white/10 p-3">
              <Info size={22} className="text-[#57bfff]" />
              {duplicates.length} duplicate employees
              <button
                className={link + " ml-auto"}
                onClick={() =>
                  setShow(show === "duplicates" ? "" : "duplicates")
                }
              >
                Check Duplicates
              </button>
            </div>
          </div>
          {(show === "errors" || show === "duplicates") && (
            <div className="mt-3 max-h-36 overflow-auto">
              {(show === "errors" ? invalid : duplicates).map((row) => (
                <p key={row.index}>
                  Row {row.index} ·{" "}
                  {show === "errors"
                    ? row.errors.join(", ")
                    : row.employee.email + " · " + row.employee.employeeId}
                </p>
              ))}
              {!(show === "errors" ? invalid : duplicates).length && (
                <p>No issues found.</p>
              )}
            </div>
          )}
        </section>
      </div>
      {error && (
        <p className="text-red-300" role="alert">
          {error}
        </p>
      )}
      <footer className="flex flex-wrap items-center justify-between gap-3">
        <Link href={directory} className={control + " !px-5 !py-3"}>
          Cancel
        </Link>
        {rows.length > 0 && (
          <span className="text-white/75">
            Only ready records receive invitations. Invalid and duplicate rows
            are skipped.
          </span>
        )}
        <button
          disabled={busy || !ready.length}
          onClick={() => void save()}
          className="flex items-center gap-2 rounded-xl bg-[#00b947] px-5 py-3 text-base font-semibold disabled:opacity-50"
        >
          <UploadSimple size={22} />
          Import Employees ({ready.length})
        </button>
      </footer>
    </div>
  );
}
