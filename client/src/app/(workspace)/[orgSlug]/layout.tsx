import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import WorkspaceAccess from "@/components/layouts/workspace-access";
import type { Session } from "@/lib/api";
import { canOpenWorkspacePage } from "@/lib/workspace-permissions";
import { backendUrl } from "@/lib/backend-url";
import type { WorkspaceData } from "@/lib/workspace-state";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const token = (await cookies()).get("founder_os_session")?.value;
  if (!token) redirect("/login");
  const request = {
    headers: { Cookie: `founder_os_session=${token}` },
    cache: "no-store" as const,
    signal: AbortSignal.timeout(10000),
  };
  const responses = await Promise.all([
    fetch(backendUrl("/auth/me"), request),
    fetch(
      backendUrl(`/workspaces/${encodeURIComponent(orgSlug)}/state`),
      request,
    ),
  ]).catch(() => null);
  if (!responses)
    return (
      <p role="alert" className="min-h-dvh bg-[#101111] p-6 text-white">
        Unable to connect to the Founder OS API. Refresh the page to retry.
      </p>
    );
  const [account, workspace] = responses;
  if (account.status === 401 || workspace.status === 401) redirect("/login");
  if (!account.ok)
    return (
      <p role="alert" className="min-h-dvh bg-[#101111] p-6 text-white">
        Could not load your account.
      </p>
    );
  const { data: session }: { data: Session } = await account.json();
  if (workspace.status === 403 || workspace.status === 404) redirect("/login");
  if (!workspace.ok)
    return (
      <p role="alert" className="min-h-dvh bg-[#101111] p-6 text-white">
        Could not load the workspace.
      </p>
    );
  const { data }: { data: WorkspaceData } = await workspace.json();
  const pathname = (await headers()).get("x-founder-workspace-path");
  if (
    pathname &&
    !canOpenWorkspacePage(
      data.workspace,
      pathname.split("/").filter(Boolean).slice(1),
    )
  ) {
    redirect("/login");
  }
  return (
    <WorkspaceAccess data={data} session={session}>
      {children}
    </WorkspaceAccess>
  );
}
