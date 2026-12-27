"use client";

import { useSyncExternalStore } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { OwnerProfilePhoto } from "@/components/settings/owner-profile-photo";
import { getAccount, subscribe } from "@/lib/workspace-state";

export default function OwnerProfilePage() {
  const user = useSyncExternalStore(subscribe, getAccount, () => undefined)?.user;

  return (
    <OwnerWorkspacePage activePage="Profile" title="My Profile">
      <div className="grid max-w-4xl gap-3 sm:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#191a1a] p-4">
          <h2 className="text-lg font-semibold">Account details</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <div><dt className="text-white/65">Name</dt><dd>{user?.name ?? "Unavailable"}</dd></div>
            <div><dt className="text-white/65">Email</dt><dd className="break-all">{user?.email ?? "Unavailable"}</dd></div>
            <div><dt className="text-white/65">Workspace role</dt><dd>Owner</dd></div>
          </dl>
        </section>
        <OwnerProfilePhoto />
      </div>
    </OwnerWorkspacePage>
  );
}
