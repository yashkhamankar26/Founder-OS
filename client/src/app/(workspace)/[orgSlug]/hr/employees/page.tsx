"use client";

import { useSearchParams } from "next/navigation";
import EmployeeDirectory from "./employee-directory";
import EmployeeProfile from "./employee-profile";
import AddEmployee from "./add/page";
import BulkImport from "./bulk-import/page";
import { useHr } from "../hr-shell";

export default function Employees() {
  const query = useSearchParams();
  const { data } = useHr();
  const id = query.get("employee") || (query.has("documents") ? data.members[0]?.id : undefined);
  if (id) return <EmployeeProfile key={id} id={id} edit={query.has("edit")} />;
  if (query.has("add")) return <AddEmployee />;
  if (query.has("bulk")) return <BulkImport />;
  return <EmployeeDirectory key={query.toString()} initialTab={query.has("documents") ? 3 : query.has("history") ? 4 : 0} />;
}
