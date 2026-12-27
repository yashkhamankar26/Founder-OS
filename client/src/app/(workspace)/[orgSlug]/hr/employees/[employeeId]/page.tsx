"use client";

import { useParams, useSearchParams } from "next/navigation";
import EmployeeProfile from "../employee-profile";

export default function Profile() {
  const { employeeId } = useParams<{ employeeId: string }>();
  const query = useSearchParams();
  return <EmployeeProfile key={employeeId} id={employeeId} edit={query.has("edit")} />;
}
