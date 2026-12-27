import TeamMemberDetailsPage from "@/components/team/team-member-details-page";
export default async function MemberRoute({params}:{params:Promise<{memberId:string}>}){const {memberId}=await params;return <TeamMemberDetailsPage memberId={memberId}/>}
