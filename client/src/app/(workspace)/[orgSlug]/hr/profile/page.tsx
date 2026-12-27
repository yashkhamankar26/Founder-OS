"use client";

import { getAccount, getWorkspace } from "@/lib/workspace-state";
import { panel } from "../hr-shell";

export default function Page() {
  const user = getAccount()?.user;
  return <div className="space-y-5"><h1 className="text-3xl font-bold">My Profile</h1>
    <div className={panel + " p-5"}>{user?.name} · {user?.email} · {getWorkspace()?.roleName}</div>
  </div>;
}
