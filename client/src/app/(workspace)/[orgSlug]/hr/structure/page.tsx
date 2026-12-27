"use client";

import { useSearchParams } from "next/navigation";
import OrganizationChart from "./organization-chart";
import Departments from "./departments/page";
import AddDepartment from "./departments/add/page";
import Designations from "./designations/page";
import AddDesignation from "./designations/add/page";
import Teams from "./teams/page";
import AddTeam from "./teams/add/page";

export default function Structure() {
  const query = useSearchParams();
  const view = query.get("view");
  const add = query.has("add");
  if (view === "departments") return add ? <AddDepartment /> : <Departments />;
  if (view === "designation") return add ? <AddDesignation /> : <Designations />;
  if (view === "reporting") return add ? <AddTeam /> : <Teams />;
  return <OrganizationChart key={view} initialTab={view === "positions" ? 1 : view === "lines" ? 3 : 0} />;
}
