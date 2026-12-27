import { useEffect, useState } from "react";
import { expenseReceiptHref } from "@/lib/expense-receipt";
import type { StoredExpense } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";

const fileExtensions = new Map([
  ["application/pdf", "pdf"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
  ["image/avif", "avif"],
  ["image/bmp", "bmp"],
]);

type FileData = { url: string; contentType: string; size: number };
type ReceiptResult = { file: FileData } | { error: string };
type LoadedReceipt = { href: string; receiptId?: string; signal: AbortSignal; result: ReceiptResult };
type Receipt = { status: "absent" | "loading" }
  | { status: "unavailable"; error: string; retry: () => void }
  | (FileData & { status: "ready"; name: string; preview: "pdf" | "image" | null });

export function useExpenseReceipt(expense: StoredExpense | undefined, orgSlug: string): Receipt {
  const receiptId = typeof expense?.receiptId === "string" ? expense.receiptId : undefined;
  const inline = expense?.receiptDataUrl;
  const href = receiptId && expense
    ? expenseReceiptHref(orgSlug, expense.id)
    : typeof inline === "string" && /^data:[\w.+/-]*;base64,[A-Za-z0-9+/]/i.test(inline) ? inline : undefined;
  const [loaded, setLoaded] = useState<LoadedReceipt>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!href) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;

    async function load(source: string) {
      const request = { href: source, receiptId, signal: controller.signal };
      const fail = (error: string) => {
        if (!request.signal.aborted) setLoaded({ ...request, result: { error } });
      };
      try {
        const response = await fetch(source, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) {
          fail(response.status === 404
            ? "The attached receipt could not be found."
            : "The attached receipt could not be loaded.");
          return;
        }
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        if (!blob.size) {
          fail("The attached receipt is empty.");
          return;
        }
        const type = blob.type.split(";")[0];
        const contentType = fileExtensions.has(type) ? type : "application/octet-stream";
        objectUrl = URL.createObjectURL(blob.slice(0, blob.size, contentType));
        setLoaded({ ...request, result: { file: { url: objectUrl, contentType, size: blob.size } } });
      } catch {
        fail("The attached receipt could not be loaded.");
      }
    }

    void load(href);
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [href, receiptId, attempt]);

  if (!href) return { status: "absent" };
  if (loaded?.href !== href || loaded.receiptId !== receiptId || loaded.signal.aborted) return { status: "loading" };
  if ("error" in loaded.result) {
    return {
      status: "unavailable",
      error: loaded.result.error,
      retry: () => {
        setLoaded(undefined);
        setAttempt((current) => current + 1);
      },
    };
  }

  const file = loaded.result.file;
  const extension = fileExtensions.get(file.contentType);
  const storedName = typeof expense?.receiptName === "string" ? expense.receiptName.trim() : "";
  const name = storedName || `Expense receipt${extension ? "." + extension : ""}`;
  const preview = file.contentType === "application/pdf" ? "pdf" : file.contentType.startsWith("image/") ? "image" : null;
  return { status: "ready", ...file, name, preview };
}
