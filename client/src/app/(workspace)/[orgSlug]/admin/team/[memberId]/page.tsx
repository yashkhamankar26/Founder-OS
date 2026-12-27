"use client";

import { useParams } from "next/navigation";
import AdminTeamMemberDetailsPage from "@/components/team/admin-team-member-details-page";

export default function AdminTeamMemberRoute() {
  const { memberId } = useParams<{ memberId: string }>();
  return <AdminTeamMemberDetailsPage memberId={memberId} />;
}
