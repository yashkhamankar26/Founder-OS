import type { RoleGrants } from "@/config/roles";

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export type WorkspaceRole = "owner" | "admin" | "finance" | "employee" | "custom";
export type WorkspaceInfo = { slug: string; name: string; role: WorkspaceRole; roleName?: string; permissions?: RoleGrants; readOnly?: boolean };
export type Session = {
  user: { id: string; name: string; email: string };
  workspaces: WorkspaceInfo[];
};

export function workspaceHome(workspace: WorkspaceInfo) {
  const area = workspace.role === "employee" && workspace.roleName === "HR Manager" ? "hr" : workspace.role;
  return `/${encodeURIComponent(workspace.slug)}/${area}/dashboard`;
}

export function authWorkspace(query: string | string[] | undefined) {
  return typeof query === "string" && /^[a-z][a-z0-9-]{1,79}$/.test(query) ? query : undefined;
}

export function workspaceAuthPath(path: "/login" | "/register" | "/verify-email", workspace?: string) {
  return workspace ? `${path}?${new URLSearchParams({ workspace })}` : path;
}

export async function api<T = unknown>(pathname: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/founder${pathname}`, {
      method,
      cache: "no-store",
      headers: { "X-Founder-Client": "1", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(503, "API_UNAVAILABLE", "Founder OS could not reach the API. Try again.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) throw new ApiError(response.status, payload?.error?.code || "", payload?.error?.message || "The request could not be completed.");
  return payload.data;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

export async function signOut() {
  await api("/auth/logout", "POST");
  window.location.assign("/login");
}
