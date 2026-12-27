import { getWorkspace, readResource, saveResource, subscribe, workspaceAction } from "@/lib/workspace-state";
import { ApiError } from "@/lib/api";

export type ReportStatus = "Ready" | "Processing" | "Failed" | "Draft";
export type Report = {
  id: number;
  name: string;
  category: string;
  generatedOn: string;
  format: "PDF" | "CSV" | "XLSX";
  status: ReportStatus;
  schedule?: string;
  scheduleState?: "Draft" | "Active";
  scope?: string;
  reportingWindow?: string;
  execution?: string;
  recipients?: string[];
  from?: string;
  to?: string;
  nextRunAt?: string;
  accounts?: string[];
  departments?: string[];
};

const reportStorageKey = "founder-os-admin-reports";
export const initialReports: Report[] = [
  { id: 1, name: "Q3 FY27 Client Invoicing Summary", category: "Invoices & Revenue", generatedOn: "12 Oct 2026", format: "PDF", status: "Ready" },
  { id: 2, name: "Monthly Expense & Department Breakdown (Sept)", category: "Expenses & Approval", generatedOn: "18 Oct 2026", format: "CSV", status: "Ready" },
  { id: 3, name: "Pending Follow-ups for Creative Minds Pvt. Ltd.", category: "Customer Management", generatedOn: "02 Nov 2026", format: "XLSX", status: "Ready" },
  { id: 4, name: "TechNova Solutions - Oct FY27 Cash Inflow", category: "Invoices & Revenue", generatedOn: "15 Nov 2026", format: "PDF", status: "Processing" },
  { id: 5, name: "Annual Office Supply Expense Analysis", category: "Operations & Culture", generatedOn: "24 Nov 2026", format: "CSV", status: "Failed" },
  { id: 6, name: "Project-wise Development Hour Allocation", category: "Team & Workspace", generatedOn: "01 Dec 2026", format: "PDF", status: "Ready" },
];

const empty: Report[] = [];
export function readReports() {
  return readResource(reportStorageKey, empty);
}
export const subscribeToReports = subscribe;
export function saveReports(reports: Report[]) {
  return saveResource(reportStorageKey, reports);
}

export function downloadReport(report: Pick<Report, "id" | "name">) {
  const workspace = getWorkspace();
  if (!workspace) return;
  return workspaceAction(async () => {
    const response = await fetch(`/api/founder/workspaces/${workspace.slug}/reports/${report.id}/download`);
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new ApiError(response.status, payload?.error?.code || "", payload?.error?.message || "The report could not be downloaded.");
    }
    const url = URL.createObjectURL(await response.blob());
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = (report.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "report") + ".csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  });
}
