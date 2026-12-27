import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import OrganizationDetails from "@/components/auth/organization-details";

export default async function OrganizationDetailsPage() {
  if (!(await cookies()).has("founder_os_organization_setup")) redirect("/login");
  return <OrganizationDetails />;
}
