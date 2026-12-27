import Link from "next/link";
import { useSyncExternalStore } from "react";
import { cashData } from "@/lib/workspace-finance";
import { getWorkspace, readResource, subscribe } from "@/lib/workspace-state";
import { hasWorkspacePermission } from "@/lib/workspace-permissions";

const emptyImports: { status?: string }[] = [];
const readImports = () => readResource("imports", emptyImports);
const hasBankAccount = () => cashData().accounts.some(({ kind, status }) => kind === "Bank" && status !== "Locked");
const hasCompletedImport = () => readImports().some(({ status }) => status === "Completed");

export function StatementImportSetup({ orgSlug }: { orgSlug: string }) {
  const workspace = useSyncExternalStore(subscribe, getWorkspace, () => undefined);
  const bankReady = useSyncExternalStore(subscribe, hasBankAccount, () => false);
  const imported = useSyncExternalStore(subscribe, hasCompletedImport, () => false);
  const owner = workspace?.role === "owner";
  const canImport = workspace && (owner || hasWorkspacePermission(workspace, "finances", true));
  const base = "/" + encodeURIComponent(orgSlug);
  const status = !canImport ? "Finance access required" : !bankReady ? "Bank account required" : imported ? "Import history available" : "Ready for first import";
  const description = !canImport ? "A workspace owner or member with full Finances access can import statements."
    : !bankReady ? "Add an unlocked bank account before uploading a statement."
    : imported ? "A statement has been imported. You can upload another CSV."
    : "Upload a bank statement CSV to add entries for reconciliation.";

  return (
    <div className="rounded-lg border border-white/10 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Bank statement import</h3>
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs">{status}</span>
      </div>
      <p className="mt-2 text-sm text-white/65">{description}</p>
      {canImport && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link data-workspace-button="primary" className="rounded-lg px-3 py-2" href={base + (owner ? "/owner/import-data?type=bank" : "/finance/reconciliation/csv")}>Import CSV</Link>
          {!bankReady && <Link data-workspace-button="secondary" className="rounded-lg px-3 py-2" href={base + (owner ? "/owner/settings/bank-account" : "/finance/accounts/add")}>Add bank account</Link>}
        </div>
      )}
    </div>
  );
}
