import { EditCustomerPage } from "@/components/customers/edit-customer-page";

export default async function AdminEditCustomerRoute({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  return <EditCustomerPage customerId={customerId} workspace="admin" />;
}
