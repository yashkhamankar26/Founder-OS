import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import nodemailer, { type SendMailOptions } from "nodemailer";
import type { ServerConfig } from "../../config/env.ts";
import { HttpError } from "../../common/errors/app-error.ts";

export type SendMail = (to: string, subject: string, text: string, attachments?: SendMailOptions["attachments"]) => Promise<void>;

export function createMailer(config: ServerConfig): SendMail {
  const transport =
    config.MAIL_MODE === "smtp"
      ? nodemailer.createTransport(config.SMTP_URL, {
          connectionTimeout: 10000,
          socketTimeout: 15000,
        })
      : nodemailer.createTransport({
          streamTransport: true,
          buffer: true,
          newline: "unix",
        });

  return async (to, subject, text, attachments) => {
    try {
      const message = await transport.sendMail({
        from: config.MAIL_FROM,
        to,
        subject,
        text,
        attachments,
      });
      if (config.MAIL_MODE === "file") {
        if (!("message" in message) || !Buffer.isBuffer(message.message)) {
          throw new Error("The file mail transport did not return a message buffer.");
        }
        await mkdir(config.MAIL_DIR, { recursive: true });
        await writeFile(
          join(config.MAIL_DIR, `${Date.now()}-${randomUUID()}.eml`),
          message.message,
          { flag: "wx" },
        );
      }
    } catch (error) {
      console.error("Email delivery failed", error instanceof Error && "code" in error ? error.code : error instanceof Error ? error.name : "Unknown error");
      const failure = new HttpError(
        503,
        "MAIL_UNAVAILABLE",
        "Email delivery is unavailable. Try again shortly.",
      );
      const code = error instanceof Error && "code" in error ? error.code : null;
      throw Object.assign(failure, { deliveryUncertain: config.MAIL_MODE === "smtp" && !["EAUTH", "EENVELOPE", "EDNS", "ECONNECTION"].includes(String(code)) });
    }
  };
}
