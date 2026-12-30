import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { z } from "zod";
import { readConfig } from "../src/config/env.js";

async function portAvailable(host: string, port: number) {
  const probe = createServer();
  try {
    await new Promise<void>((resolve, reject) => {
      probe.once("error", reject);
      probe.listen(port, host, resolve);
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EADDRINUSE") return false;
    throw error;
  }
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => error ? reject(error) : resolve());
  });
  return true;
}

async function founderApiIsRunning(origin: string) {
  try {
    const response = await fetch(new URL("/api/v1/auth/me", origin), {
      redirect: "error",
      signal: AbortSignal.timeout(1500),
    });
    if (response.status !== 401) return false;
    const body = await response.json() as { error?: { code?: string; message?: string } };
    return body.error?.code === "UNAUTHENTICATED" && body.error.message === "Sign in to continue.";
  } catch {
    return false;
  }
}

async function dev() {
  const { HOST: host, PORT: port } = readConfig();
  const localHost = host === "0.0.0.0" ? "127.0.0.1" : host === "::" ? "::1" : host;
  const origin = `http://${localHost.includes(":") ? `[${localHost}]` : localHost}:${port}`;

  if (!(await portAvailable(host, port))) {
    if (await founderApiIsRunning(origin)) {
      console.log(`Founder OS API is already running on ${origin}. Use the existing server.`);
      return;
    }
    console.error(`Port ${port} at ${host} is in use. Free that port or set PORT in server/.env and update FOUNDER_API_URL in client/.env.local to match.`);
    process.exitCode = 1;
    return;
  }

  const watcher = spawn(process.execPath, [
    "--experimental-strip-types", "--env-file-if-exists=.env", "--watch", "src/server.js",
  ], { stdio: "inherit" });
  const stop = (signal: NodeJS.Signals) => watcher.kill(signal);
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  watcher.once("error", (error) => {
    console.error("Could not start the API watcher.", "code" in error ? error.code : error.name);
    process.exitCode = 1;
  });
  watcher.once("close", (code, signal) => {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
    if (code !== null) process.exitCode = code;
    else if (signal) process.exitCode = signal === "SIGINT" ? 130 : 143;
  });
}

try {
  await dev();
} catch (error) {
  const detail = error instanceof z.ZodError
    ? error.issues.map((issue) => issue.path.join(".")).join(", ")
    : (error as NodeJS.ErrnoException)?.code ?? (error instanceof Error ? error.name : "Unknown error");
  console.error("Could not start the API. Check the server environment settings.", detail);
  process.exitCode = 1;
}
