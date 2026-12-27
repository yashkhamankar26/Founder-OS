"use client";

import { useEffect, useState } from "react";
import { reportingDate } from "@/lib/reporting-dates";

export function useReportingDate() {
  const [today, setToday] = useState(reportingDate);
  useEffect(() => {
    const refresh = () => setToday(reportingDate());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return today;
}
