"use client";

import EmployeeProfile from "../employee-profile";
import { useHr } from "../../hr-shell";

export default function Documents() {
  const { data } = useHr();
  const id = data.members[0]?.id;
  return id ? <EmployeeProfile id={id} initialTab={6} /> : <p>No employees found.</p>;
}
