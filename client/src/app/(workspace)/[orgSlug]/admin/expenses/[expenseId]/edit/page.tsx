"use client";

import { useParams } from "next/navigation";
import EditExpensePage from "@/components/expenses/edit-expense-page";

export default function AdminEditExpenseRoute() {
  const { expenseId } = useParams<{ expenseId: string }>();
  return <EditExpensePage expenseId={expenseId} workspace="admin" />;
}
