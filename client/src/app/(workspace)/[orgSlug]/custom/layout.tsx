"use client";

import PunchClock from "@/components/layouts/punch-clock";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { workspaceHome } from "@/lib/api";
import {
  getWorkspace,
  logoutWorkspace,
  subscribe,
} from "@/lib/workspace-state";

export default function CustomWorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useSyncExternalStore(
    subscribe,
    getWorkspace,
    () => undefined,
  );
  return (
    <main className="workspace-buttons min-h-dvh bg-[#0e0f0f] text-white has-[>[data-founder-ai]]:flex has-[>[data-founder-ai]]:h-dvh has-[>[data-founder-ai]]:flex-col has-[>[data-founder-ai]]:overflow-hidden [&>[data-founder-ai]]:flex-1">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        {workspace && (
          <Link
            href={workspaceHome(workspace)}
            className="text-sm font-semibold"
          >
            {workspace.name}
          </Link>
        )}
        {workspace && <Link href={`/${encodeURIComponent(workspace.slug)}/custom/ai`} className="text-sm text-emerald-200">Founder AI</Link>}
        <PunchClock />
        <button
          type="button"
          data-workspace-button="secondary"
          onClick={logoutWorkspace}
          className="rounded-lg px-3 py-2"
        >
          Logout
        </button>
      </header>
      {children}
    </main>
  );
}
