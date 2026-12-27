import { invoiceBalance } from "@/lib/workspace-finance";
import { calendarDate, monthIndex, recentMonths } from "@/lib/reporting-dates";
import type { StoredCustomer } from "./customer-store";

export function customerJoinDate(customer: StoredCustomer) {
  const recorded =
    calendarDate(customer.createdAt) ?? calendarDate(customer.clientSince);
  if (recorded) return recorded;
  // The original Add Customer form used the creation timestamp as its ID.
  return /^CUS-\d{13}$/.test(customer.id)
    ? calendarDate(new Date(Number(customer.id.slice(4))).toISOString())
    : undefined;
}

export function getCustomerMetrics(
  customers: readonly StoredCustomer[],
  today: string,
) {
  const lastMonth = monthIndex(today);
  const monthly = recentMonths(today).map(({ label }) => ({
    label,
    totalCustomers: 0,
    activeClients: 0,
    topClientBilled: 0,
    overdueAccounts: 0,
  }));
  const bucket = (date: string) =>
    monthly[
      Math.max(
        0,
        monthly.length - 1 - Math.max(0, lastMonth - monthIndex(date)),
      )
    ];
  let activeClients = 0;
  let newCustomers = 0;
  let portfolioBilled = 0;
  let overdueAmount = 0;
  let overdueAccounts = 0;
  let topClient: StoredCustomer | undefined;
  const rows: StoredCustomer[] = [];

  for (const customer of customers) {
    const joined = customerJoinDate(customer);
    // Undated records contribute to the existing customer base, without implying recent growth.
    const joinedBucket = joined ? bucket(joined) : monthly[0];
    joinedBucket.totalCustomers += 1;
    if (joined && joined <= today && monthIndex(joined) === lastMonth)
      newCustomers += 1;
    if (customer.status === "Active") {
      activeClients += 1;
      joinedBucket.activeClients += 1;
    }

    portfolioBilled += customer.totalBilled;
    if (customer.totalBilled > (topClient?.totalBilled ?? 0))
      topClient = customer;

    let overdueInvoices = 0;
    let earliestDue: string | undefined;
    for (const invoice of customer.invoiceHistory ?? []) {
      const balance = invoiceBalance(invoice);
      const due = calendarDate(invoice.dueDate);
      const pastDue = due !== undefined && due < today;
      if (balance <= 0 || (!pastDue && invoice.status !== "Overdue")) continue;
      overdueInvoices += 1;
      overdueAmount += balance;
      if (pastDue && (!earliestDue || due < earliestDue)) earliestDue = due;
    }
    if (overdueInvoices) {
      overdueAccounts += 1;
      bucket(earliestDue ?? today).overdueAccounts += 1;
    }
    rows.push(
      overdueInvoices === customer.overdueInvoices
        ? customer
        : { ...customer, overdueInvoices },
    );
  }

  for (const invoice of topClient?.invoiceHistory ?? []) {
    const issueDate = calendarDate(invoice.issueDate);
    if (invoice.status !== "Draft" && issueDate && issueDate <= today) {
      bucket(issueDate).topClientBilled += invoice.amount;
    }
  }

  for (let index = 1; index < monthly.length; index += 1) {
    const current = monthly[index];
    const previous = monthly[index - 1];
    current.totalCustomers += previous.totalCustomers;
    current.activeClients += previous.activeClients;
    current.topClientBilled += previous.topClientBilled;
    current.overdueAccounts += previous.overdueAccounts;
  }

  return {
    rows,
    monthly,
    newCustomers,
    activeClients,
    overdueAccounts,
    overdueAmount,
    topClient,
    portfolioBilled,
  };
}
