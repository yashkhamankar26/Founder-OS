"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Session } from "@/lib/api";
import { activateWorkspace, getWorkspace, getWorkspaceError, refreshWorkspace, subscribe, type WorkspaceData } from "@/lib/workspace-state";
import { canOpenWorkspacePage } from "@/lib/workspace-permissions";

export default function WorkspaceAccess({ data, session, children }: {
  data: WorkspaceData; session: Session; children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState<WorkspaceData>();
  const error = useSyncExternalStore(subscribe, getWorkspaceError, () => "");
  const activeWorkspace = useSyncExternalStore(subscribe, getWorkspace, () => undefined);
  const workspace = ready === data && activeWorkspace?.slug === data.workspace.slug ? activeWorkspace : data.workspace;
  const allowed = canOpenWorkspacePage(workspace, pathname.split("/").filter(Boolean).slice(1));

  useEffect(() => {
    let open = true;
    queueMicrotask(() => {
      if (!open) return;
      activateWorkspace(data, session);
      setReady(data);
    });
    window.addEventListener("focus", refreshWorkspace);
    return () => {
      open = false;
      window.removeEventListener("focus", refreshWorkspace);
    };
  }, [data, session]);

  useEffect(() => {
    if (!allowed) router.replace("/login");
  }, [allowed, router]);

  if (!allowed || ready !== data) return <p className="min-h-dvh bg-[#101111] p-6 text-white" role="status">Loading workspace…</p>;
  return <>
    {error && <p role="alert" className="fixed bottom-4 right-4 z-[100] max-w-sm rounded-lg border border-red-400/35 bg-[#291919] p-4 text-sm text-red-100 shadow-xl">{error}</p>}
    {children}
  </>;
}
