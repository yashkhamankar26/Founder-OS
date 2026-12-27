"use client";

import { useParams } from "next/navigation";
import TransactionDetailsPage from "@/components/transactions/transaction-details-page";

export default function FinanceTransactionDetailsRoute() {
  const { orgSlug, transactionId } = useParams<{
    orgSlug: string;
    transactionId: string;
  }>();
  return (
    <TransactionDetailsPage
      transactionId={transactionId}
      backHref={"/" + encodeURIComponent(orgSlug) + "/finance/transactions"}
    />
  );
}
