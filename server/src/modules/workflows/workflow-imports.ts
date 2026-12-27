import { createHash } from "node:crypto";
import { z } from "zod";
import { bad, conflict, denied } from "../../common/errors/app-error.ts";
import { minor } from "../../common/utils/money.ts";
import { todayInWorkspace } from "../../common/utils/workspace-date.ts";
import type { Database } from "../../config/database.ts";
import type { ServerConfig } from "../../config/env.ts";
import type { SendMail } from "../../infrastructure/email/mailer.ts";
import { allowsResource } from "../access/access.service.ts";
import { updateState } from "../organizations/organization-state.service.ts";
import type { Member, Organization } from "../organizations/organization.model.ts";
import { resources } from "../organizations/organization.validation.ts";
import { recordDay } from "./financial-position.ts";
import { addActivity, workflow } from "./workflow-state.ts";
import type { ImportInput } from "./workflow.validation.ts";

const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("base64url");
const normalize = (value: unknown) => String(value ?? "").trim().toLowerCase();
const identity = (value: string) => /^[\p{L}\p{N}][\p{L}\p{N}_/-]{0,119}$/u.test(value);
const day = (value: string) => z.iso.date().safeParse(value).success;
const email = (value: string) => !value || z.email().safeParse(value).success;
const money = (value: string) => {
  const plain = value.replaceAll(",", "").replace(/^₹\s*/, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(plain) || Math.abs(Number(plain)) > 1e12) return null;
  return minor(Number(plain)) / 100;
};

export function prepareImport(workspace: Organization, member: Member, input: ImportInput) {
  const { type, accountId } = input;
  const key = type === "bank" ? "reconciliation" : type;
  if (!allowsResource(workspace, member, key, resources[key], "write")) throw denied();
  const customers = workspace.state.customers?.value ?? [];
  const invoices = workspace.state.invoices?.value ?? [];
  const entries = workspace.state.reconciliation?.value.entries ?? [];
  const savedTxs = workspace.state.transactions?.value ?? [];
  const account = workspace.state.accounts?.value.accounts.find((row) => String(row.id) === accountId && row.kind === "Bank" && row.status !== "Locked");
  if (type === "bank" && !account) throw bad("Choose an unlocked bank account.");
  const omitted = new Set(input.excluded);
  const companies = new Set(customers.map(({ company }) => normalize(company)));
  const emails = new Set(customers.map(({ email }) => normalize(email)).filter(Boolean));
  const numbers = new Set(invoices.map(({ id }) => normalize(id)));
  const bankKey = (date: unknown, amount: number, text: unknown) => JSON.stringify([recordDay(date), minor(amount), normalize(text)]);
  const bankRows = new Set(entries.filter((row) => String(row.accountId) === accountId).map((row) => bankKey(row.date, row.amount, row.reference || row.description)));
  const local = new Set<string>();
  const createCustomers = [];
  const createInvoices = [];
  const createEntries = [];
  const today = todayInWorkspace();
  const rows = [];
  for (const { row, values } of input.rows) {
    const [a = "", b = "", c = "", d = "", e = "", f = "", g = ""] = values.map((value) => value.trim());
    let error = "";
    let duplicate = "";
    const excluded = omitted.has(row);
    if (type === "customers") {
      if (!a || a.length > 200 || b.length > 250 || d.length > 200 || !email(c)) error = "Provide a company name and a valid email if supplied.";
      const name = normalize(a);
      const address = normalize(c);
      if (companies.has(name) || local.has("company:" + name)) duplicate = "Company name matches an existing or earlier row.";
      else if (address && (emails.has(address) || local.has("email:" + address))) duplicate = "Email matches an existing or earlier row.";
      if (!error && !duplicate && !excluded) {
        local.add("company:" + name);
        if (address) local.add("email:" + address);
        createCustomers.push({ id: "CUS-" + digest(name).slice(0, 10), company: a, contact: b, email: c, city: d, status: "Active", totalBilled: 0, outstanding: 0, paidInvoices: 0, overdueInvoices: 0 });
      }
    } else if (type === "invoices") {
      const total = money(e);
      const paid = f ? money(f) : 0;
      const customer = customers.find(({ company }) => normalize(company) === normalize(b));
      if (!identity(a)) error = "Provide an invoice number using letters, numbers, slash, hyphen or underscore.";
      else if (!customer) error = "Import or create this customer first.";
      else if (!day(c) || !day(d) || d < c || c > today) error = "Provide valid issue and due dates in YYYY-MM-DD.";
      else if (total === null || total <= 0 || paid === null || paid < 0 || paid > total) error = "Provide a positive total and a paid amount between zero and the total.";
      else if (paid && (!day(g) || g < c || g > today)) error = "Provide an effective date for the historical payment.";
      const number = normalize(a);
      if (numbers.has(number) || local.has(number)) duplicate = "Invoice number matches an existing or earlier row.";
      if (!error && !duplicate && !excluded && customer && total !== null && paid !== null) {
        local.add(number);
        createInvoices.push({ id: a, client: customer.company, customerId: String(customer.id), issueDate: c, dueDate: d, amount: total,
          paidAmount: paid, historicalPaidDate: paid ? g : undefined, balance: (minor(total) - minor(paid)) / 100,
          status: paid === total ? "Paid" : d < today ? "Overdue" : "Pending" });
      }
    } else {
      const amount = money(c);
      if (!day(a) || a > today || !b || b.length > 200 || !amount || d.length > 120) error = "Provide a past or current date, description, and non-zero signed amount.";
      if (amount) {
        const key = bankKey(a, amount, d || b);
        if (bankRows.has(key) || local.has(key)) duplicate = "Bank entry matches the account, date, signed amount and reference or description.";
        else if (savedTxs.some((tx) => String(tx.accountId) === accountId && tx.status === "Completed" &&
          recordDay(tx.date) === a && minor(Math.abs(tx.amount)) * (tx.kind === "Income" ? 1 : -1) === minor(amount) &&
          normalize(tx.reference || tx.description) === normalize(d || b))) duplicate = "An existing posted transaction matches this bank entry.";
        if (!error && !duplicate && !excluded) {
          local.add(key);
          createEntries.push({ id: "BANK-" + digest([accountId, key]).slice(0, 20), accountId: accountId!, date: a,
            description: b, amount, reference: d, status: "Unmatched" });
        }
      }
    }
    rows.push({ row, values, error, duplicate, excluded, ready: !error && !duplicate && !excluded });
  }
  return { rows, createCustomers, createInvoices, createEntries };
}

export async function commitImport(db: Database, config: ServerConfig, mail: SendMail, workspace: Organization, member: Member, input: ImportInput) {
  const key = input.type === "bank" ? "reconciliation" : input.type;
  if (!allowsResource(workspace, member, key, resources[key], "write")) throw denied();
  const fingerprint = digest({ ...input, excluded: [...input.excluded].sort((a, b) => a - b) });
  const state = workflow(workspace);
  const previous = state.imports.find((row) => row.fingerprint === fingerprint);
  if (previous) return { count: previous.count, replayed: true };
  const { rows, createCustomers, createInvoices, createEntries } = prepareImport(workspace, member, input);
  if (rows.some(({ excluded, ready }) => !excluded && !ready)) throw conflict("Preview again and exclude rejected or duplicate rows before confirming.");
  const count = createCustomers.length + createInvoices.length + createEntries.length;
  if (!count) throw bad("Select at least one valid row.");
  const record = workspace.state[key];
  const reconciliation = workspace.state.reconciliation?.value ?? { entries: [], history: [], imported: [] };
  const date = new Date().toISOString();
  const imports = workspace.state.imports;
  const dates = createEntries.map((row) => row.date).sort();
  state.imports.push({ fingerprint, at: date, type: input.type, count });
  addActivity(state, member, "Imported " + count + " " + input.type + " rows.");
  await updateState(db, config, mail, workspace, member, [{
    resource: key, version: record?.version ?? 0,
    value: input.type === "customers" ? [...createCustomers, ...(workspace.state.customers?.value ?? [])]
      : input.type === "invoices" ? [...createInvoices.map((invoice) => {
        if (!invoice.historicalPaidDate) delete invoice.historicalPaidDate;
        return invoice;
      }), ...(workspace.state.invoices?.value ?? [])]
      : { ...reconciliation, entries: [...createEntries, ...reconciliation.entries], imported: [...(reconciliation.imported ?? []), ...createEntries.map(({ id }) => id)] },
  }, ...(input.type === "bank" ? [{
    resource: "imports" as const, version: imports?.version ?? 0, value: [{
      id: "CSV-" + fingerprint.slice(0, 22), accountId: input.accountId!, accountName: workspace.state.accounts?.value.accounts.find((row) => String(row.id) === input.accountId)?.name ?? "Bank",
      date, period: dates[0] + " to " + dates.at(-1), fileName: input.fileName ?? "Bank statement CSV", entries: count, status: "Completed",
    }, ...(imports?.value ?? [])],
  }] : [])]);
  return { count, replayed: false };
}
