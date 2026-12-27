"use client";

import Link from "next/link";
import { WorkspaceRoleBadge } from "@/components/layouts/workspace-role-badge";
import { useSyncExternalStore } from "react";
import { getWorkspace, subscribe } from "@/lib/workspace-state";
import {
  customWorkspaceAreas,
  hasWorkspacePermission,
} from "@/lib/workspace-permissions";

export default function CustomWorkspaceDashboard() {
  const workspace = useSyncExternalStore(
    subscribe,
    getWorkspace,
    () => undefined,
  );
  if (!workspace) return null;
  const base = "/" + encodeURIComponent(workspace.slug);
  const areas = customWorkspaceAreas.filter(({ module }) =>
    hasWorkspacePermission(workspace, module),
  );

  return (
    <section className="mx-auto max-w-4xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-2xl font-semibold">Workspace dashboard</h1>
        <WorkspaceRoleBadge />
      </div>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {areas.map(({ label, path, module }) => (
          <li key={path}>
            <Link
              href={`${base}/${path}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/5 p-4 hover:bg-white/10"
            >
              <span className="font-medium">{label}</span>
              <span className="text-xs text-white/65">
                {hasWorkspacePermission(workspace, module, true)
                  ? "Full access"
                  : "View only"}
              </span>
            </Link>
          </li>
        ))}
        <li>
          <Link
            href={`${base}/finance/profile`}
            className="block rounded-lg border border-white/10 bg-white/5 p-4 font-medium hover:bg-white/10"
          >
            My profile
          </Link>
        </li>
      </ul>
      {areas.length === 0 && (
        <p className="mt-4 text-sm text-white/65">
          Your role currently has no module access.
        </p>
      )}
    </section>
  );
}
