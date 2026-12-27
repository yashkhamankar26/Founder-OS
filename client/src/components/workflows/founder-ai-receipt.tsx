"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { button, field } from "./workflow-client";

type Receipt = {
  vendor: string | null;
  date: string | null;
  invoiceNumber: string | null;
  currency: string | null;
  amount: number | null;
  tax: number | null;
  gstin: string | null;
  lineItems: string[];
  warnings: string[];
};

export function FounderAiReceipt({
  root,
  consent,
}: {
  root: string;
  consent: boolean;
}) {
  const [attachment, setAttachment] = useState<{
    name: string;
    data: string;
  }>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const workspace = "/workspaces" + root;
  async function extract(file: File) {
    if (!consent || busy) return;
    setError("");
    setReceipt(undefined);
    setSaved(false);
    if (file.size > 2 * 1024 * 1024) {
      setError("Choose a receipt of 2 MB or less.");
      return;
    }
    setBusy(true);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read the receipt."));
        reader.readAsDataURL(file);
      });
      setReceipt(
        await api<Receipt>(workspace + "/ai/receipt", "POST", {
          data,
          consent: true,
        }),
      );
      setAttachment({ name: file.name, data });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="rounded-lg border border-white/10 p-3">
      <summary className="cursor-pointer text-sm">
        Scan receipt or invoice
      </summary>
      <label className="mt-2 block text-xs text-white/65">
        Upload a PDF, PNG, or JPEG to Gemini for extraction, up to 2 MB.
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          className={field}
          disabled={!consent || busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void extract(file);
          }}
        />
      </label>
      {busy && (
        <p role="status" className="mt-2 text-xs">
          Processing receipt…
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-200">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="mt-2 text-sm text-emerald-200">
          Draft saved.{" "}
          <Link className="underline" href={root + "/employee/raise-expense"}>
            Open expense draft
          </Link>
        </p>
      )}
      {receipt && attachment && !saved && (
        <form
          className="mt-3 space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const input = new FormData(event.currentTarget);
            setBusy(true);
            setError("");
            try {
              const endpoint = workspace + "/expense-submissions/draft";
              const current = await api<{ draft: unknown }>(endpoint);
              if (current.draft)
                throw new Error(
                  "You already have an expense draft. Finish it before saving this receipt.",
                );
              await api(endpoint, "PATCH", {
                revision: null,
                fields: {
                  title: String(input.get("vendor") ?? ""),
                  date: String(input.get("date") ?? ""),
                  amount: String(input.get("amount") ?? ""),
                  category: "",
                  method: "",
                  project: "",
                  notes: receipt.invoiceNumber
                    ? "Invoice reference " + receipt.invoiceNumber
                    : "",
                },
                receipt: { kind: "upload", ...attachment },
              });
              setSaved(true);
            } catch (failure) {
              setError(errorMessage(failure));
            } finally {
              setBusy(false);
            }
          }}
        >
          <p className="text-xs text-white/70">
            Verify the extracted values before saving. Submission happens from
            the expense page.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="text-xs">
              Vendor
              <input
                name="vendor"
                className={field}
                maxLength={150}
                defaultValue={receipt.vendor ?? ""}
              />
            </label>
            <label className="text-xs">
              Receipt date
              <input
                name="date"
                type="date"
                className={field}
                defaultValue={receipt.date ?? ""}
              />
            </label>
            <label className="text-xs">
              Amount in INR
              <input
                name="amount"
                type="number"
                min="0"
                max="999999999999"
                step="0.01"
                className={field}
                defaultValue={
                  receipt.currency?.toUpperCase() === "INR" &&
                  receipt.amount !== null
                    ? receipt.amount.toFixed(2)
                    : ""
                }
              />
            </label>
          </div>
          <p className="text-xs text-white/65">
            {[
              receipt.invoiceNumber && `Invoice ${receipt.invoiceNumber}`,
              receipt.currency,
              receipt.tax !== null && `Tax ${receipt.tax}`,
              receipt.gstin && `GSTIN ${receipt.gstin}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {receipt.lineItems.map((line, index) => (
            <p className="text-xs text-white/65" key={index}>
              {line}
            </p>
          ))}
          {receipt.warnings.map((warning) => (
            <p key={warning} className="text-xs text-amber-200">
              {warning}
            </p>
          ))}
          <button className={button} disabled={busy}>
            Save reviewed expense draft
          </button>
        </form>
      )}
    </details>
  );
}
