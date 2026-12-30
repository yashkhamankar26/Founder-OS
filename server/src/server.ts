import { z } from "zod";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { readConfig } from "./config/env.js";
import { createMailer } from "./infrastructure/email/mailer.js";
import { startWorker } from "./jobs/worker.js";

async function main() {
  const config = readConfig();
  const db = await connectDatabase(config);
  const sendMail = createMailer(config);
  let stopWorker: (() => void) | undefined;
  const listener = createApp(db, config, sendMail).listen(
    config.PORT,
    config.HOST,
    () => {
      console.log(
        `Founder OS API listening on http://${config.HOST}:${config.PORT}`,
      );
      stopWorker = startWorker(db, sendMail);
    },
  );
  listener.on("error", async (error) => {
    const code = "code" in error ? error.code : error.name;
    if (code === "EADDRINUSE") {
      console.error(`API startup failed because ${config.HOST}:${config.PORT} is already in use. For local development, run npm run dev.`);
    } else {
      console.error("API startup failed", code);
    }
    await db.close();
    process.exitCode = 1;
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
      stopWorker?.();
      listener.close(() => db.close());
    });
}

try {
  await main();
} catch (error) {
  const detail =
    error instanceof z.ZodError
      ? error.issues
          .map((issue) => issue.path.join("."))
          .filter(Boolean)
          .join(", ")
      : error instanceof Error && "code" in error
        ? error.code
        : error instanceof Error
          ? error.name
          : "Unknown error";
  console.error(
    "Check the MongoDB connection and environment settings.",
    detail,
  );
  process.exitCode = 1;
}
