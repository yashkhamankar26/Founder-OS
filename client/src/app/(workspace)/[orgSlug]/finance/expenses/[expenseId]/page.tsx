"use client";

import { useParams } from "next/navigation";
import ExpenseDetailsPage from "@/components/expenses/expense-details-page";

export default function FinanceExpenseDetailsRoute() {
  const { expenseId } = useParams<{ expenseId: string }>();
  return <ExpenseDetailsPage expenseId={expenseId} workspace="finance" />;
}
