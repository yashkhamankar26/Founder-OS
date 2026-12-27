"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, errorMessage } from "@/lib/api";

export type OwnerNotification = {
  id: string;
  title: string;
  description: string;
  message?: string;
  occurredAt: string;
  kind: "approval" | "invoice" | "team" | "report" | "payment" | "system";
  actionNeeded: boolean;
  read: boolean;
  link?: string;
  fields?: { label: string; value: string }[];
  receipt?: { name: string; size: number };
  decision?: "Approved" | "Rejected";
};

type Inbox = { items: OwnerNotification[]; unreadCount: number };
type Review = { status: "Approved" } | { status: "Rejected"; reason: string };
type InboxContext = Inbox & {
  loading: boolean;
  saving: boolean;
  error: string;
  refresh: () => Promise<void>;
  markRead: (ids?: string[]) => Promise<boolean>;
  review: (id: string, decision: Review) => Promise<boolean>;
};

const OwnerInbox = createContext<InboxContext | null>(null);
const emptyInbox: Inbox = { items: [], unreadCount: 0 };

export function ownerInboxPath(orgSlug: string) {
  return `/workspaces/${encodeURIComponent(orgSlug)}/notifications`;
}

export function OwnerInboxProvider({ orgSlug, children }: { orgSlug: string; children: ReactNode }) {
  const path = ownerInboxPath(orgSlug);
  const [inbox, setInbox] = useState(emptyInbox);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const requestNumber = useRef(0);
  const writing = useRef(false);

  const refresh = useCallback(async () => {
    if (writing.current) return;
    const id = ++requestNumber.current;
    try {
      const data = await api<Inbox>(path);
      if (id === requestNumber.current) {
        setInbox(data);
        setError("");
      }
    } catch (failure) {
      if (id === requestNumber.current) setError(errorMessage(failure));
    } finally {
      if (id === requestNumber.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30_000);
    window.addEventListener("focus", refresh);
    return () => {
      requestNumber.current++;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  async function mutate(suffix: string, method: "PATCH" | "POST", body: object) {
    if (writing.current) return false;
    writing.current = true;
    const id = ++requestNumber.current;
    setSaving(true);
    setError("");
    try {
      const data = await api<Inbox>(path + suffix, method, body);
      if (id === requestNumber.current) setInbox(data);
      return true;
    } catch (failure) {
      if (id === requestNumber.current) setError(errorMessage(failure));
      return false;
    } finally {
      writing.current = false;
      if (id === requestNumber.current) {
        setSaving(false);
        setLoading(false);
      }
    }
  }

  return (
    <OwnerInbox.Provider value={{
      ...inbox, loading, saving, error, refresh,
      markRead: (ids) => mutate("/read", "PATCH", ids ? { ids } : {}),
      review: (id, decision) => mutate(`/${encodeURIComponent(id)}/review`, "POST", decision),
    }}>
      {children}
    </OwnerInbox.Provider>
  );
}

export function useOwnerInbox() {
  const inbox = useContext(OwnerInbox);
  if (!inbox) throw new Error("Owner notifications require the workspace inbox.");
  return inbox;
}
