import { connectDatabase } from "./config/database.js";
import { readConfig } from "./config/env.js";
import { runAutomations } from "./modules/workflows/automation.service.js";

const db = await connectDatabase(readConfig());
let stopping = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let wake: (() => void) | undefined;
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => {
  stopping = true;
  clearTimeout(timer);
  wake?.();
});
console.log("Founder OS automation worker running.");
try {
  while (!stopping) {
    try {
      await runAutomations(db);
    } catch (error) {
      console.error("Automation tick failed", error instanceof Error ? error.name : "Unknown error");
    }
    if (!stopping) await new Promise<void>((resolve) => { wake = resolve; timer = setTimeout(resolve, 15_000); });
  }
} finally {
  await db.close();
}
