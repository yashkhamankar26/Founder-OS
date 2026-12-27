"use client";

import { api, ApiError, errorMessage, signOut, type Session, type WorkspaceInfo } from "./api";
import type { WorkspaceRoleDefinition } from "@/config/roles";

type Entry = { version: number; value: unknown };
type WeeklyBriefing = { from: string; to: string; revenue: number; expenses: number; recommendation: string | null };
export type WorkspaceData = {
  workspace: WorkspaceInfo & { logoVersion: number | null };
  state: Record<string, Entry>;
  weeklyBriefing?: WeeklyBriefing;
  roleCatalog?: WorkspaceRoleDefinition[];
  warning?: string;
};

const resources: Record<string, string> = {
  "founder-os-owner-customers": "customers",
  "founder-os-owner-invoices": "invoices",
  "founder-os-owner-expenses": "expenses",
  "founder-os-owner-transactions": "transactions",
  "founder-os-owner-team": "team",
  "founder-os-admin-reports": "reports",
  "founder-os-finance-cash-accounts": "accounts",
  "founder-os-finance-scheduled-transfers": "scheduledTransfers",
  "founder-os-finance-category-state": "categories",
  "founder-os-finance-reconciliation": "reconciliation",
  "founder-os-finance-statement-imports": "imports",
  "founder-os-admin-profile": "profile",
  "founder-os-finance-user-profile": "profile",
  "founder-os-finance-notifications": "notifications",
  "founder-os-finance-payment-drafts": "paymentDrafts",
};

type Change = { value: unknown; complete: ((success: boolean) => void)[] };
type State = {
  data: WorkspaceData;
  session: Session;
  queued: Map<string, Change>;
  saving: Map<string, Change>;
  scheduled: boolean;
  error: string;
};
let current: State | undefined;
const listeners = new Set<() => void>();
const emptyRoleCatalog: WorkspaceRoleDefinition[] = [];

export function getRoleCatalog() { return current?.data.roleCatalog ?? emptyRoleCatalog; }
export function getEmptyRoleCatalog() { return emptyRoleCatalog; }

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function activateWorkspace(data: WorkspaceData, session: Session) {
  if (current?.data.workspace.slug === data.workspace.slug && current.session.user.id === session.user.id) {
    if (!current.queued.size && !current.saving.size) current.data = data;
  } else {
    current = { data, session, queued: new Map(), saving: new Map(), scheduled: false, error: "" };
  }
  emit();
}

export function getWorkspace() { return current?.data.workspace; }
export function getAccount() { return current?.session; }
export function getWeeklyBriefing() { return current?.data.weeklyBriefing; }
export function getWorkspaceError() { return current?.error || ""; }
export function getSavedProfilePhoto() {
  const profile = current?.data.state.profile?.value as { avatar?: unknown } | null | undefined;
  return typeof profile?.avatar === "string" && profile.avatar.startsWith("data:image/") ? profile.avatar : "";
}

export async function workspaceAction<T>(operation: () => Promise<T>) {
  try { return await operation(); }
  catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) window.location.assign("/login");
    else if (current) {
      current.error = errorMessage(failure);
      emit();
    }
    return undefined;
  }
}

export function logoutWorkspace() {
  return workspaceAction(signOut);
}

export async function transferFunds(input: {
  id: string; fromId: string; toId: string; amount: number; date: string; purpose: string; rail?: string; notes?: string; schedule?: boolean;
}) {
  const state = current;
  if (!state) return false;
  const result = await workspaceAction(() => api(`${root(state)}/transfers`, "POST", input));
  if (result) await refreshWorkspace();
  return Boolean(result);
}

const root = (state: State) => `/workspaces/${encodeURIComponent(state.data.workspace.slug)}`;
function selected(state: State, resource: string) {
  return state.queued.get(resource)?.value ?? state.saving.get(resource)?.value ?? state.data.state[resource]?.value;
}

export function readResource<T>(key: string, fallback: T): T {
  if (!current) return fallback;
  const resource = resources[key] || key;
  const value = selected(current, resource);
  return value === undefined || value === null ? fallback : value as T;
}

export function readWorkspaceStorage(key: string) {
  const detail = key.startsWith("founder-os-invoice-detail:") ? key.slice("founder-os-invoice-detail:".length) : null;
  const value = detail !== null
    ? readResource<Record<string, unknown>>("invoiceDetails", {})[detail]
    : readResource(key.startsWith("founder-os-owner-settings:") ? "settings" : key, null);
  return value == null ? null : JSON.stringify(value);
}

function finish(changes: Map<string, Change>, success: boolean) {
  for (const change of changes.values()) for (const complete of change.complete) complete(success);
}

async function commit(state: State) {
  state.scheduled = false;
  if (state.saving.size || !state.queued.size) return;
  state.saving = state.queued;
  state.queued = new Map();
  const changes = Array.from(state.saving, ([resource, change]) => ({
    resource, value: change.value, version: state.data.state[resource]?.version ?? 0,
  }));
  try {
    state.data = await api<WorkspaceData>(`${root(state)}/state`, "PATCH", { changes });
    state.error = state.data.warning || "";
    finish(state.saving, true);
  } catch (failure) {
    state.error = errorMessage(failure);
    finish(state.saving, false);
    finish(state.queued, false);
    state.queued = new Map();
    if (failure instanceof ApiError && failure.status === 401) window.location.assign("/login");
    if (failure instanceof ApiError && failure.status === 409) {
      try { state.data = await api<WorkspaceData>(`${root(state)}/state`); } catch { /* Keep the last confirmed state. */ }
    }
  } finally {
    state.saving = new Map();
    emit();
    if (state.queued.size) void commit(state);
  }
}

export function saveResource(key: string, value: unknown): Promise<boolean> {
  const state = current;
  if (!state) return Promise.resolve(false);
  const resource = resources[key] || key;
  if (JSON.stringify(selected(state, resource)) === JSON.stringify(value)) return Promise.resolve(true);
  const change: Change = { value, complete: state.queued.get(resource)?.complete || [] };
  state.queued.set(resource, change);
  state.error = "";
  emit();
  if (!state.scheduled) {
    state.scheduled = true;
    queueMicrotask(() => void commit(state));
  }
  return new Promise((resolve) => change.complete.push(resolve));
}

export function saveWorkspaceStorage(key: string, value: string) {
  const content: unknown = JSON.parse(value);
  if (key.startsWith("founder-os-invoice-detail:")) {
    const id = key.slice("founder-os-invoice-detail:".length);
    return saveResource("invoiceDetails", { ...readResource("invoiceDetails", {}), [id]: content });
  }
  return saveResource(key.startsWith("founder-os-owner-settings:") ? "settings" : key, content);
}

export function removeWorkspaceStorage(key: string) {
  if (!key.startsWith("founder-os-invoice-detail:")) return Promise.resolve(false);
  const id = key.slice("founder-os-invoice-detail:".length);
  const details = { ...readResource<Record<string, unknown>>("invoiceDetails", {}) };
  delete details[id];
  return saveResource("invoiceDetails", details);
}

export async function refreshWorkspace() {
  const state = current;
  if (!state || state.saving.size || state.queued.size) return;
  try {
    const latest = await api<WorkspaceData>(`${root(state)}/state`);
    if (state === current && !state.saving.size && !state.queued.size) {
      state.data = latest;
      emit();
    }
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) window.location.assign("/login");
    else if (failure instanceof ApiError && failure.status === 404 && state.session.workspaces[0]?.slug !== state.data.workspace.slug) window.location.assign("/");
  }
}
