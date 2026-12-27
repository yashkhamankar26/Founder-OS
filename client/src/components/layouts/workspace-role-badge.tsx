"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { getWorkspace, subscribe } from "@/lib/workspace-state";

const fallbackLabels = {
  owner: "Owner",
  admin: "Admin",
  finance: "Finance Manager",
  employee: "Employee",
  custom: "Workspace member",
};

export function WorkspaceRoleBadge() {
  const workspace = useSyncExternalStore(subscribe, getWorkspace, () => undefined);
  if (!workspace) return null;

  const label = workspace.roleName || (workspace.role === "finance" && workspace.readOnly
    ? "Finance Viewer"
    : fallbackLabels[workspace.role]);

  return (
    <>
      <span className="inline-flex max-w-full items-center rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium leading-normal tracking-normal text-emerald-200">
        <span className="sr-only">Workspace role: </span>{label}
      </span>
      <Link href={`/${encodeURIComponent(workspace.slug)}/${workspace.role}/ai`} className="text-xs font-medium tracking-normal text-white/75 underline-offset-4 hover:text-emerald-200 hover:underline">
        Founder AI
      </Link>
    </>
  );
}
