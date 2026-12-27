"use client";

import type { ReactNode } from "react";
import { useParams, usePathname } from "next/navigation";
import { OwnerSidebar } from "@/components/layouts/owner-workspace-navigation";
import { OwnerInboxProvider } from "@/components/notifications/owner-inbox";

function getActivePage(pathname: string) {
  if (pathname.includes("/transactions/")) return "Transactions";
  if (pathname.includes("/customers/")) return "Customers";
  if (pathname.includes("/team/")) return "Team";
  if (pathname.includes("/invoices/")) return "Invoices";
  if (pathname.includes("/expenses/")) return "Expenses";
  if (pathname.includes("/settings/")) return "Settings";
  const page = pathname.split("/").filter(Boolean).at(-1);
  switch (page) {
    case "financial-overview":
      return "Financial Overview";
    case "transactions":
    case "add":
      return "Transactions";
    case "invoices":
      return "Invoices";
    case "expenses":
      return "Expenses";
    case "customers":
      return "Customers";
    case "reports":
      return "Reports";
    case "team":
      return "Team";
    case "collections":
      return "Collections";
    case "cash-planning":
      return "Cash Planning";
    case "setup":
    case "import-data":
      return "Workspace Setup";
    case "notifications":
      return "Notifications";
    case "automations":
      return "Automation Centre";
    case "ai":
      return "AI Assistant";
    case "ai-settings":
      return "AI Settings";
    case "profile":
      return "Profile";
    case "settings":
      return "Settings";
    default:
      return "Dashboard";
  }
}

export default function OwnerLayout({ children }: { children: ReactNode }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const pathname = usePathname();

  return (
    <OwnerInboxProvider key={orgSlug} orgSlug={orgSlug}>
      <main className="flex h-dvh w-full overflow-hidden bg-[#0e0f0f] text-white">
        <OwnerSidebar activePage={getActivePage(pathname)} />
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</div>
      </main>
    </OwnerInboxProvider>
  );
}
