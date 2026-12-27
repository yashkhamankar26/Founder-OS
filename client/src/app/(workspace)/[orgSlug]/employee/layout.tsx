import type { ReactNode } from "react";
import EmployeeWorkspaceShell from "@/components/employee/employee-workspace-shell";

export default async function EmployeeLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <EmployeeWorkspaceShell orgSlug={orgSlug}>{children}</EmployeeWorkspaceShell>;
}
