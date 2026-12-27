"use client";

import { useParams } from "next/navigation";
import CreateInvoicePage from "@/components/invoices/create-invoice-page";

export default function EditInvoiceRoute() {
  const { invoiceId } = useParams<{ invoiceId: string }>();
  return <CreateInvoicePage invoiceId={invoiceId} />;
}
