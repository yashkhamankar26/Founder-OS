import { Suspense } from "react";
import WorkspaceView from "@/components/workflows/collections-page";

export default function Page() {
  return <Suspense fallback={<p className="p-4">Loading collections?</p>}><WorkspaceView shell="finance" /></Suspense>;
}
