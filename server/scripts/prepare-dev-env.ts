import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const file = new URL("../.env", import.meta.url);
let source;
try {
  source = readFileSync(file, "utf8");
} catch (error) {
  if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
  source = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
}

const settings = parseEnv(source);
const mode = process.env.NODE_ENV ?? settings.NODE_ENV;
if (mode !== "production" && !(process.env.OTP_SECRET ?? settings.OTP_SECRET)?.trim()) {
  const entry = "OTP_SECRET=" + randomBytes(32).toString("hex");
  const definition = /^[ \t]*(?:export[ \t]+)?OTP_SECRET[ \t]*=[^\r\n]*/gm;
  const last = Array.from(source.matchAll(definition)).at(-1);
  if (last) {
    source = source.slice(0, last.index) + entry + source.slice(last.index + last[0].length);
  } else {
    const newline = source.includes("\r\n") ? "\r\n" : "\n";
    source += (source.endsWith("\n") ? "" : newline) + entry + newline;
  }
  writeFileSync(file, source, { mode: 0o600 });
  console.log("Created a local OTP secret in .env.");
}
