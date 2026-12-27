import { z } from "zod";

const smtpUrl = z.url({ protocol: /^smtps?$/ });

export function readConfig(env = process.env) {
  return z.object({
    HOST: z.string().default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//).default("mongodb://127.0.0.1:27017"),
    MONGODB_DATABASE: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,59}$/).default("founder_os"),
    CLIENT_ORIGIN: z.url({ protocol: /^https?$/ }).default("http://localhost:3000")
      .transform((value) => new URL(value).origin)
      .refine((origin) => new URL(origin).hostname !== "your-public-founder-os-url", "Set CLIENT_ORIGIN to the address where Founder OS is running."),
    OTP_SECRET: z.string().regex(/^[a-fA-F0-9]{64}$/),
    MAIL_MODE: z.enum(["smtp", "file"]).default("file"),
    MAIL_DIR: z.string().default(".local/mail"),
    MAIL_FROM: z.string().min(1).default("Founder OS <noreply@example.test>"),
    SMTP_URL: z.string().optional(),
    GOOGLE_API_KEY: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().trim().regex(/^gemini-[a-z0-9.-]+$/).optional(),
    NODE_ENV: z.string().optional(),
  }).superRefine((config, ctx) => {
    if (config.MAIL_MODE === "smtp" && !smtpUrl.safeParse(config.SMTP_URL).success) {
      ctx.addIssue({ code: "custom", path: ["SMTP_URL"], message: "Set a valid smtp:// or smtps:// connection URL." });
    }
    if (config.NODE_ENV === "production" && (config.MAIL_MODE !== "smtp" || !config.CLIENT_ORIGIN.startsWith("https:"))) {
      ctx.addIssue({ code: "custom", message: "Production requires SMTP and an HTTPS client origin." });
    }
  }).parse(env);
}

export type ServerConfig = ReturnType<typeof readConfig>;
