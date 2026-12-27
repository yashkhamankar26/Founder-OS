import { Suspense } from "react";
import WorkspaceView from "@/components/workflows/collections-page";

export default function Page() {
  return <Suspense fallback={<p className="p-4" role="status">Loading collections…</p>}><WorkspaceView /></Suspense>;
}
