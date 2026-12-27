import { CustomerDetailsPage } from "@/components/customers/customer-details-page";

export default async function AdminCustomerDetailsRoute({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  return <CustomerDetailsPage customerId={customerId} workspace="admin" />;
}
