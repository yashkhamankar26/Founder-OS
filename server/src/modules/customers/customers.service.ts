import type { CustomerRecord } from "./customers.validation.ts";

export function dateNewCustomers(customers: CustomerRecord[], previous: CustomerRecord[]) {
  const savedDates = new Map(previous.map((customer) => [String(customer.id), customer.createdAt]));
  const now = new Date().toISOString();

  return customers.map(({ createdAt: _submittedDate, ...customer }) => {
    const id = String(customer.id);
    const createdAt = savedDates.has(id) ? savedDates.get(id) : now;
    return typeof createdAt === "string" ? { ...customer, createdAt } : customer;
  });
}
