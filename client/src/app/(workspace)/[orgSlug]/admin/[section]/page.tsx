import type { ComponentType } from "react";
import { notFound } from "next/navigation";
import OwnerCustomersPage from "../../owner/customers/page";
import OwnerExpensesPage from "../../owner/expenses/page";
import OwnerInvoicesPage from "../../owner/invoices/page";
import OwnerReportsPage from "../../owner/reports/page";
import OwnerTeamPage from "../../owner/team/page";
import OwnerTransactionsPage from "../../owner/transactions/page";
import FinanceNotificationsPage from "@/components/finance/finance-notifications-page";

function UtilityPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="w-full min-w-0 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-white/60">{description}</p>
    </section>
  );
}

function NotificationsPage() {
  return <FinanceNotificationsPage />;
}

function ProfilePage() {
  return (
    <UtilityPage
      title="My Profile"
      description="Signed in as Organization Admin."
    />
  );
}

const sectionPages: Record<string, ComponentType> = {
  customers: OwnerCustomersPage,
  invoices: OwnerInvoicesPage,
  expenses: OwnerExpensesPage,
  transactions: OwnerTransactionsPage,
  team: OwnerTeamPage,
  reports: OwnerReportsPage,
  notifications: NotificationsPage,
  profile: ProfilePage,
};

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const Page = sectionPages[section];
  if (!Page) notFound();
  return <Page />;
}
