import EditTeamMemberPage from "@/components/team/edit-team-member-page";

export default async function EditTeamMemberRoute({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <EditTeamMemberPage memberId={memberId} />;
}
