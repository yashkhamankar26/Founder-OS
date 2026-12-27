import { Suspense } from "react";
import WorkspaceView from "@/components/workflows/csv-import-page";

export default function Page() {
  return <Suspense fallback={<p className="p-4" role="status">Loading import…</p>}><WorkspaceView /></Suspense>;
}
