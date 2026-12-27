"use client";

import { useSyncExternalStore } from "react";
import OwnerSettingsPage from "@/components/settings/owner-settings-page";
import { getWorkspace, subscribe } from "@/lib/workspace-state";
import { hasWorkspacePermission } from "@/lib/workspace-permissions";

export default function CustomWorkspaceSettings() {
  const workspace = useSyncExternalStore(
    subscribe,
    getWorkspace,
    () => undefined,
  );
  if (!workspace) return null;
  return (
    <OwnerSettingsPage
      standalone
      readOnly={!hasWorkspacePermission(workspace, "settings", true)}
    />
  );
}
