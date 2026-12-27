"use client";

import { getWorkspace } from "@/lib/workspace-state";
import { panel } from "../hr-shell";

export default function Page() {
  return <div className="space-y-5"><h1 className="text-3xl font-bold">HR Settings</h1>
    <div className={panel + " p-5"}>{getWorkspace()?.name} · Asia/Kolkata · Monday–Friday attendance chart</div>
  </div>;
}
