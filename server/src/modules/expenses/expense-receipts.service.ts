import { randomUUID } from "node:crypto";
import { Binary } from "mongodb";
import { bad, missing } from "../../common/errors/app-error.ts";
import type { Database } from "../../config/database.ts";
import { receiptLimit } from "./expense-submission.validation.ts";
import type { Expense } from "./expenses.validation.ts";

export type ExpenseReceiptRef = { id: string; name: string; size: number };
export type ExpenseReceiptFile = ExpenseReceiptRef & {
  _id: string;
  workspaceId: string;
  data: Binary;
};

const receiptData =
  /^data:(application\/pdf|image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

function safeName(value: string) {
  return (
    value
      .replace(/[\u0000-\u001f\u007f\\/]/g, "_")
      .trim()
      .slice(0, 150) || "Expense receipt"
  );
}

export function validFile(bytes: Buffer, mime: string) {
  switch (mime) {
    case "application/pdf":
      return bytes.subarray(0, 5).toString("ascii") === "%PDF-";
    case "image/png":
      return bytes
        .subarray(0, 8)
        .equals(Buffer.from("89504e470d0a1a0a", "hex"));
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/gif":
      return /^GIF8[79]a$/.test(bytes.subarray(0, 6).toString("ascii"));
    case "image/webp":
      return (
        bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP"
      );
    default:
      return false;
  }
}

function receiptFile(name: string, bytes: Buffer) {
  const contentType = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"]
    .find((mime) => validFile(bytes, mime)) ?? "application/octet-stream";
  return { name, bytes, contentType };
}

export function parseExpenseReceipt(data: string, allowLegacyFormats = false) {
  const match = receiptData.exec(data);
  if (
    !match ||
    (!allowLegacyFormats &&
      !["application/pdf", "image/jpeg", "image/png"].includes(match[1]))
  ) {
    throw bad("Choose a PNG, JPG, or PDF receipt.");
  }
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > receiptLimit)
    throw bad("The receipt must be 10 MB or smaller.");
  if (!validFile(bytes, match[1]))
    throw bad("The receipt format does not match the file type.");
  return { bytes, mimeType: match[1] };
}

export async function storeExpenseReceipt(
  db: Database,
  workspaceId: string,
  name: string,
  data: string,
  allowLegacyFormats = false,
) {
  const { bytes } = parseExpenseReceipt(data, allowLegacyFormats);
  const id = randomUUID();
  const ref = { id, name: safeName(name), size: bytes.length };
  await db.expenseReceipts.insertOne({
    _id: id,
    ...ref,
    workspaceId,
    data: new Binary(bytes),
  });
  return ref;
}

export function expenseReceiptRef(
  expense: Expense,
): ExpenseReceiptRef | undefined {
  if (
    typeof expense.receiptId !== "string" ||
    typeof expense.receiptSize !== "number"
  )
    return undefined;
  return {
    id: expense.receiptId,
    name: safeName(
      typeof expense.receiptName === "string" ? expense.receiptName : "",
    ),
    size: expense.receiptSize,
  };
}

function legacyReceipt(expense: Expense) {
  const data =
    typeof expense.receiptDataUrl === "string"
      ? receiptData.exec(expense.receiptDataUrl)
      : null;
  if (!data) return undefined;
  return {
    name: safeName(
      typeof expense.receiptName === "string" ? expense.receiptName : "",
    ),
    size: Buffer.byteLength(data[2], "base64"),
    data: data[2],
  };
}

export function describeExpenseReceipt(expense: Expense) {
  const receipt = expenseReceiptRef(expense) ?? legacyReceipt(expense);
  return receipt ? { name: receipt.name, size: receipt.size } : undefined;
}

export async function readExpenseReceipt(
  db: Database,
  workspaceId: string,
  expense: Expense,
) {
  const ref = expenseReceiptRef(expense);
  if (ref) {
    const file = await db.expenseReceipts.findOne({ _id: ref.id, workspaceId });
    if (file) return receiptFile(file.name, Buffer.from(file.data.value()));
  }
  const legacy = legacyReceipt(expense);
  if (legacy)
    return receiptFile(legacy.name, Buffer.from(legacy.data, "base64"));
  throw missing();
}
