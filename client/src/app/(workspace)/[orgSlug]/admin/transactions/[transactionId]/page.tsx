"use client";

import { useParams } from "next/navigation";
import TransactionDetailsPage from "@/components/transactions/transaction-details-page";

export default function AdminTransactionDetailsRoute() {
  const { transactionId } = useParams<{ transactionId: string }>();
  return <TransactionDetailsPage transactionId={transactionId} />;
}
