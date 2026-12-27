"use client";

import { useParams } from "next/navigation";
import ReportDetailsPage from "@/components/reports/report-details-page";

export default function AdminReportDetailsRoute() {
  const { reportId } = useParams<{ reportId: string }>();
  return <ReportDetailsPage reportId={reportId} />;
}
