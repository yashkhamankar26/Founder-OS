"use client";

import { useSyncExternalStore } from "react";
import { accessLabels, roleModules } from "@/config/roles";
import { getEmptyRoleCatalog, getRoleCatalog, subscribe } from "@/lib/workspace-state";

export function TeamRolePermissions({ roleId }: { roleId?: string }) {
  const catalog = useSyncExternalStore(subscribe, getRoleCatalog, getEmptyRoleCatalog);
  const role = catalog.find(({ id }) => id === roleId);
  if (!role) return <p className="text-sm text-white/65">No role permissions are available for this member.</p>;

  return (
    <dl className="divide-y divide-white/10 rounded-lg border border-white/10 text-sm">
      {roleModules.map(({ id, title }) => (
        <div key={id} className="flex justify-between gap-2 px-3 py-2">
          <dt>{title}</dt>
          <dd className="text-white/65">{accessLabels[role.access[id] ?? "none"]}</dd>
        </div>
      ))}
    </dl>
  );
}
