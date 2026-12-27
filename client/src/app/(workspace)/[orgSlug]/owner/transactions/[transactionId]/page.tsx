"use client";

import { useParams } from "next/navigation";
import TransactionDetailsPage from "@/components/transactions/transaction-details-page";

export default function OwnerTransactionDetailsRoute() {
  const { orgSlug, transactionId } = useParams<{
    orgSlug: string;
    transactionId: string;
  }>();
  return (
    <TransactionDetailsPage
      transactionId={transactionId}
      backHref={"/" + encodeURIComponent(orgSlug) + "/owner/transactions"}
    />
  );
}
