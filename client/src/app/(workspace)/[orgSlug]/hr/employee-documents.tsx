"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  DotsThreeVertical,
  DownloadSimple,
  Eye,
  FileText,
  Funnel,
  Lock,
  UploadSimple,
  Folder,
  Check,
  Clock,
} from "@phosphor-icons/react";
import { api, errorMessage } from "@/lib/api";
import { control, panel, useHr } from "./hr-shell";

export type DocumentInfo = {
  name: string;
  verified: boolean;
  id?: string;
  category?: string;
  size?: number;
  verifiedOn?: string;
  verifiedBy?: string;
};
const categories = [
  "Employment Agreement",
  "Identity Verification",
  "Tax Documents",
  "Certificates",
];
const button =
  "rounded-lg border border-white/15 px-3 py-1 hover:bg-white/10 disabled:opacity-40";
const amount = (size: number) =>
  size >= 1048576
    ? (size / 1048576).toFixed(1) + " MB"
    : Math.round(size / 1024) + " KB";
export default function EmployeeDocuments({
  endpoint,
  documents,
  name,
  employeeId,
  reload,
}: {
  endpoint: string;
  documents: DocumentInfo[];
  name: string;
  employeeId: string;
  reload: () => Promise<void>;
}) {
  const { data, base } = useHr();
  const router = useRouter();
  const [group, setGroup] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [showFilter, setShowFilter] = useState(false);
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const path = endpoint + "/documents";
  const used = documents.reduce((sum, doc) => sum + (doc.size ?? 0), 0);
  const percentage = (used / (500 * 1024 ** 2)) * 100;
  const groups = [
    ...categories,
    ...(documents.some((doc) => !doc.category) ? ["Other Documents"] : []),
  ];
  const list = (key: string) =>
    documents.filter(
      (doc) => !key || (doc.category || "Other Documents") === key,
    );
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await reload();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }
  function upload(key: string) {
    setCategory(key);
    input.current?.click();
  }
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="space-y-4">
        <section className={panel + " p-4"}>
          <h2 className="text-xl font-bold">Documents</h2>
          <p className="mb-3 border-b border-white/10 pb-4 text-sm">
            Manage employee documents and verification.
          </p>
          {["", ...groups].map((key) => (
            <button
              key={key}
              onClick={() => setGroup(key)}
              className={
                "mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold " +
                (key === group
                  ? "bg-[#19334d] text-[#57bfff]"
                  : "hover:bg-white/5")
              }
            >
              <FileText size={20} />
              {key || "All Documents"}
              <span className="ml-auto rounded-md border border-white/15 px-1.5">
                {list(key).length}
              </span>
            </button>
          ))}
        </section>
        <section className={panel + " space-y-3 p-4"}>
          <h3 className="flex items-center gap-3 font-bold">
            <Database size={28} className="text-[#57bfff]" />
            Document Storage
          </h3>
          <p>Used {used ? amount(used) : "0 MB"} of 500 MB</p>
          <div className="flex items-center gap-3">
            <progress
              value={percentage}
              max={100}
              className="h-2 flex-1 accent-green-500"
            />
            {Math.round(percentage)}%
          </div>
          <p className="flex items-center gap-3 rounded-lg bg-[#19334d] p-3 text-sm">
            <Lock size={24} />
            Documents are encrypted and securely stored.
          </p>
        </section>
      </aside>
      <section className={panel + " min-w-0 space-y-4 p-4"}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <h2 className="text-xl font-bold">Employee Documents</h2>
            <p className="text-sm">
              All documents for {name} ({employeeId})
            </p>
          </div>
          <input
            className={control}
            placeholder="Search documents..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button
            className={control + " flex items-center gap-2"}
            onClick={() => setShowFilter(!showFilter)}
          >
            <Funnel />
            Filter
          </button>
          <button
            disabled={busy}
            className="flex items-center gap-2 rounded-lg bg-[#00b947] px-4 py-2 font-semibold"
            onClick={() =>
              setCategory(
                group && categories.includes(group) ? group : categories[0],
              )
            }
          >
            <UploadSimple />
            Upload Documents
          </button>
        </div>
        <select
          className={control}
          aria-label="Employee"
          value={endpoint.split("/").at(-1)}
          onChange={(event) =>
            router.push(
              base +
                "employees?employee=" +
                event.target.value +
                "&documents=1",
            )
          }
        >
          {data.members.map((row) => (
            <option key={row.id} value={encodeURIComponent(row.id)}>
              {row.name}
            </option>
          ))}
        </select>
        {showFilter && (
          <select
            className={control + " ml-2"}
            aria-label="Verification status"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="">All statuses</option>
            <option>Verified</option>
            <option>Pending Verification</option>
          </select>
        )}
        {category && (
          <div className="flex flex-wrap gap-2">
            <select
              className={control}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {categories.map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
            <button
              className={control}
              disabled={busy}
              onClick={() => upload(category)}
            >
              Choose Files
            </button>
            <button className={button} onClick={() => setCategory("")}>
              Cancel
            </button>
          </div>
        )}
        <input
          ref={input}
          type="file"
          hidden
          multiple
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            void run(async () => {
              for (const file of files) {
                if (file.size > 5 * 1024 ** 2)
                  throw new Error("Maximum file size is 5 MB.");
                const data = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () =>
                    resolve(String(reader.result).split(",")[1]);
                  reader.onerror = () =>
                    reject(new Error("Unable to read file."));
                  reader.readAsDataURL(file);
                });
                await api(path, "POST", {
                  category,
                  name: file.name,
                  mime: file.type,
                  data,
                });
              }
              setCategory("");
            });
          }}
        />
        {error && (
          <p role="alert" className="text-red-300">
            {error}
          </p>
        )}
        {groups
          .filter((key) => !group || group === key)
          .map((key) => {
            const rows = list(key).filter(
              (doc) =>
                doc.name.toLowerCase().includes(search.toLowerCase()) &&
                (!filter || doc.verified === (filter === "Verified")),
            );
            return (
              <div
                key={key}
                className="overflow-x-auto rounded-xl border border-white/15"
              >
                <div className="flex items-center gap-3 bg-[#1b2024] px-3 py-2">
                  <Folder size={22} className="text-[#57bfff]" />
                  <strong>
                    {key} ({rows.length})
                  </strong>
                  {categories.includes(key) && (
                    <button
                      disabled={busy}
                      className={button + " ml-auto text-sm text-[#57bfff]"}
                      onClick={() => upload(key)}
                    >
                      + Upload
                    </button>
                  )}
                </div>
                <table className="w-full min-w-[790px] text-left text-sm">
                  <thead className="bg-[#24282c] text-[13px]">
                    <tr>
                      {[
                        "Document Name",
                        "File Size",
                        "Status",
                        "Verified On",
                        "Verified By",
                        "Actions",
                      ].map((label) => (
                        <th key={label} className="px-3 py-1.5">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((doc, index) => {
                      const url = "/api/founder" + path + "/" + doc.id;
                      return (
                        <tr
                          key={doc.id ?? index}
                          className="border-t border-white/10"
                        >
                          <td className="max-w-64 break-words px-3 py-2">
                            <span className="mr-2 rounded bg-red-800 px-1 text-xs uppercase">
                              {doc.name.split(".").at(-1)?.slice(0, 4)}
                            </span>
                            {doc.name}
                          </td>
                          <td className="px-3">
                            {doc.size ? amount(doc.size) : "—"}
                          </td>
                          <td className="px-3">
                            <span
                              className={
                                "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs " +
                                (doc.verified
                                  ? "bg-[#0c4026] text-green-300"
                                  : "bg-[#493f12] text-yellow-300")
                              }
                            >
                              {doc.verified ? (
                                <>
                                  <Check />
                                  Verified
                                </>
                              ) : (
                                <>
                                  <Clock />
                                  Pending Verification
                                </>
                              )}
                            </span>
                          </td>
                          <td className="px-3">
                            {doc.verifiedOn
                              ? new Date(doc.verifiedOn).toLocaleDateString(
                                  "en-US",
                                  { dateStyle: "medium" },
                                )
                              : "—"}
                          </td>
                          <td className="px-3">{doc.verifiedBy || "—"}</td>
                          <td className="px-3">
                            {doc.id ? (
                              <div className="flex gap-2">
                                <button
                                  aria-label="View document"
                                  className={button}
                                  onClick={async () => {
                                    const preview = window.open(
                                      "about:blank",
                                      "_blank",
                                    );
                                    if (!preview)
                                      return setError(
                                        "Allow pop-ups to preview documents.",
                                      );
                                    preview.opener = null;
                                    try {
                                      const response = await fetch(url);
                                      if (!response.ok)
                                        throw new Error(
                                          "Document unavailable.",
                                        );
                                      const src = URL.createObjectURL(
                                        await response.blob(),
                                      );
                                      preview.location.href = src;
                                      setTimeout(
                                        () => URL.revokeObjectURL(src),
                                        60000,
                                      );
                                    } catch (reason) {
                                      preview.close();
                                      setError(errorMessage(reason));
                                    }
                                  }}
                                >
                                  <Eye />
                                </button>
                                <a
                                  className={button}
                                  href={url}
                                  download
                                  aria-label="Download document"
                                >
                                  <DownloadSimple />
                                </a>
                                <details className="relative">
                                  <summary
                                    className={
                                      button + " cursor-pointer list-none"
                                    }
                                    aria-label="More actions"
                                  >
                                    <DotsThreeVertical />
                                  </summary>
                                  <div
                                    className={
                                      panel +
                                      " absolute bottom-full right-0 z-10 grid w-44 gap-2 p-3"
                                    }
                                  >
                                    <button
                                      disabled={busy}
                                      onClick={(event) => {
                                        event.currentTarget
                                          .closest("details")
                                          ?.removeAttribute("open");
                                        void run(async () => {
                                          await api(
                                            path + "/" + doc.id,
                                            "PATCH",
                                            { verified: !doc.verified },
                                          );
                                        });
                                      }}
                                    >
                                      {doc.verified
                                        ? "Mark pending"
                                        : "Verify document"}
                                    </button>
                                    <button
                                      disabled={busy}
                                      className="text-red-400 hover:text-red-300"
                                      onClick={(event) => {
                                        event.currentTarget
                                          .closest("details")
                                          ?.removeAttribute("open");
                                        if (
                                          window.confirm(
                                            `Permanently delete “${doc.name}” from ${name}’s documents?`,
                                          )
                                        ) {
                                          void run(async () => {
                                            await api(
                                              path + "/" + doc.id,
                                              "DELETE",
                                            );
                                          });
                                        }
                                      }}
                                    >
                                      Delete document
                                    </button>
                                  </div>
                                </details>
                              </div>
                            ) : (
                              "Record only"
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!rows.length && (
                  <p className="px-3 py-2 text-sm text-white/60">
                    No documents found.
                  </p>
                )}
              </div>
            );
          })}
      </section>
    </div>
  );
}
