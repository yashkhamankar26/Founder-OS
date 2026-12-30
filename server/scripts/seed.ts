import { pathToFileURL } from "node:url";
import { conflict, missing } from "../src/common/errors/app-error.js";
import { parse } from "../src/common/middleware/validate-request.js";
import { connectDatabase, type Database } from "../src/config/database.js";
import { readConfig } from "../src/config/env.js";
import { customersSchema } from "../src/modules/customers/customers.validation.js";
import { organizationId } from "../src/modules/organizations/organization.validation.js";

const sampleCustomers = customersSchema.parse([{
  id: "SEED-CUSTOMER-1", company: "Sample Customer", contact: "Demo Contact", email: "",
  status: "Pending", totalBilled: 0, outstanding: 0, paidInvoices: 0, overdueInvoices: 0,
}]);

export async function seedOrganization(db: Database, slug: string) {
  const workspace = await db.workspaces.findOne({ _id: slug });
  if (!workspace) throw missing();
  const customers = workspace.state.customers;
  const previous = customers?.value ?? [];
  const additions = sampleCustomers.filter((sample) => !previous.some((row) => row.id === sample.id));
  if (!additions.length) return 0;

  const value = customersSchema.parse([...previous, ...additions]);
  const updated = await db.workspaces.updateOne({ _id: slug, version: workspace.version }, {
    $set: { "state.customers": { version: (customers?.version ?? 0) + 1, value } },
    $inc: { version: 1 },
  });
  if (!updated.modifiedCount) throw conflict("This workspace changed. Run the seed command again.");
  return additions.length;
}

async function main() {
  const slug = parse(organizationId, process.argv[2]);
  const config = readConfig();
  if (config.NODE_ENV === "production") throw new Error("Use a development environment for sample data.");
  const db = await connectDatabase(config);
  try {
    console.log(`Added ${await seedOrganization(db, slug)} sample customer records.`);
  } finally {
    await db.close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { await main(); }
  catch (error) {
    console.error(error instanceof Error ? error.message : "Could not seed the workspace.");
    process.exitCode = 1;
  }
}
