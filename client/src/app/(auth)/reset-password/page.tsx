"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { AuthFeedback, EmailAddress, EmailCode } from "@/components/auth/email-code-fields";

function BrandMark() {
  return (
    <div className="flex items-center gap-3.5">
      <svg
        aria-hidden="true"
        viewBox="0 0 42 48"
        className="h-12 w-[42px] text-[#22c58b]"
      >
        <path
          fill="currentColor"
          d="M2 4.5 13 1v12H2zM16 1h23v11H16zM2 16h11v11H2zM16 15h23v11H16zM2 28h11v17L2 48zM16 29h11v11H16z"
        />
      </svg>
      <div>
        <div className="text-[24px] font-semibold leading-7 tracking-[-0.04em] text-white">
          Founder OS
        </div>
        <div className="mt-0.5 text-[13px] tracking-[0.01em] text-white/65">
          Build · Track · Grow
        </div>
      </div>
    </div>
  );
}

function PasswordField({
  id,
  label,
  placeholder,
}: {
  id: string;
  label: string;
  placeholder: string;
}) {
  return (
    <label htmlFor={id} className="block text-[12px] font-medium text-white/95">
      {label}
      <span className="relative mt-[6px] block">
        <input
          id={id}
          required
          autoComplete="new-password"
          name={id}
          type="password"
          minLength={10}
          placeholder={placeholder}
          className="h-[32px] w-full rounded-[7px] border border-white/[0.12] bg-white/[0.045] px-[11px] pr-10 text-[12px] font-normal text-white outline-none placeholder:text-white/45 focus:border-[#20b987] focus:ring-2 focus:ring-[#20b987]/15"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="pointer-events-none absolute right-[11px] top-1/2 h-[15px] w-[15px] -translate-y-1/2 text-white/50"
        >
          <path
            d="M3 3l18 18M10.58 10.59a2 2 0 0 0 2.83 2.82"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M9.88 5.09A10.7 10.7 0 0 1 12 4.88c5.5 0 9 7.12 9 7.12a15.7 15.7 0 0 1-2.2 2.92M6.6 6.6C4.3 8.15 3 12 3 12s3.5 7.12 9 7.12c1.23 0 2.34-.37 3.32-.95"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </label>
  );
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get("new-password"));
    if (password !== fields.get("confirm-password")) {
      setError("Passwords must match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/auth/reset-password", "POST", {
        email: String(fields.get("email")).trim(), code: String(fields.get("code")).trim(), password,
      });
      sessionStorage.removeItem("founder-os-reset-email");
      router.replace("/login");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#101111] text-white lg:grid lg:grid-cols-[58.5%_41.5%]">
      <section className="relative hidden overflow-hidden border-r border-white/[0.08] bg-[#080a09] px-[30px] py-[30px] lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-[25%] -top-[15%] h-[120%] w-[115%] bg-[linear-gradient(rgba(180,195,188,0.13)_1px,transparent_1px),linear-gradient(90deg,rgba(180,195,188,0.13)_1px,transparent_1px)] bg-[size:40px_40px] opacity-[0.62] [mask-image:linear-gradient(to_bottom,transparent_0%,black_13%,black_78%,transparent_100%)] [transform:perspective(700px)_rotateY(-19deg)_rotateX(2deg)_scale(1.17)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_48%,transparent_12%,rgba(8,10,9,0.18)_58%,#080a09_100%)]" />
        </div>
        <div className="relative z-10">
          <BrandMark />
        </div>
        <div className="relative z-10 max-w-[730px] pb-1">
          <blockquote className="text-[17px] leading-[1.5] tracking-[-0.015em] text-white/95">
            “Founder OS gives us complete clarity on our monthly burn, runway,
            and overdue invoices in one place.”
          </blockquote>
          <p className="mt-2 text-[13px] text-white/65">
            Aarav Sharma, Founder at TechNova Solutions
          </p>
        </div>
      </section>

      <section className="relative flex min-h-dvh items-center justify-center px-5 py-10 sm:px-10 lg:min-h-0 lg:px-12">
        <div className="w-full max-w-[356px]">
          <div className="overflow-hidden rounded-[15px] border border-white/[0.12] bg-[linear-gradient(145deg,rgba(30,31,31,0.96),rgba(22,23,23,0.98))] shadow-[0_18px_60px_rgba(0,0,0,0.38)]">
            <div className="px-[33px] pb-[25px] pt-[29px]">
              <header className="text-center">
                <h1 className="text-[16px] font-semibold leading-6">
                  Reset your password
                </h1>
                <p className="mx-auto mt-[7px] max-w-[270px] text-[12px] leading-[1.7] text-white/70">
                  Enter a new password for your Founder OS account.
                </p>
              </header>

              <form onSubmit={submit} className="mt-[25px] space-y-[15px]">
                <EmailAddress storageKey="founder-os-reset-email" />
                <EmailCode />
                <PasswordField
                  id="new-password"
                  label="New password"
                  placeholder="Enter new password"
                />
                <PasswordField
                  id="confirm-password"
                  label="Confirm new password"
                  placeholder="Confirm new password"
                />
                <AuthFeedback error={error} />
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-[5px] flex h-[34px] w-full items-center justify-center gap-2 rounded-[7px] bg-gradient-to-r from-[#20b987] to-[#19aa7c] text-[12px] font-medium text-white shadow-[0_3px_12px_rgba(20,185,132,0.2)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
                >
                  Reset password{" "}
                  <span aria-hidden="true" className="text-[10px]">
                    ▶
                  </span>
                </button>
              </form>
            </div>
            <div className="border-t border-white/[0.035] bg-white/[0.035] px-4 py-[14px] text-center text-[12px]">
              <Link
                href="/login"
                className="font-medium text-[#38c995] hover:text-[#63ddb0]"
              >
                ← Back to Sign in
              </Link>
            </div>
          </div>

          <p className="mx-auto mt-[21px] max-w-[330px] text-center text-[12px] leading-[1.55] text-white/65">
            By signing in, you agree to our{" "}
            <a
              href="#terms"
              className="underline underline-offset-2 hover:text-white"
            >
              Terms of Service
            </a>{" "}
            and{" "}
            <a
              href="#privacy"
              className="underline underline-offset-2 hover:text-white"
            >
              Privacy Policy
            </a>
            .
          </p>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 48 48"
          className="absolute bottom-7 right-8 hidden h-12 w-12 text-white/60 lg:block"
        >
          <path
            d="M24 1c4.6 11.4 9.6 16.4 23 23-13.4 6.6-18.4 11.6-23 23C19.4 35.6 14.4 30.6 1 24 14.4 17.4 19.4 12.4 24 1Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>
      </section>
    </main>
  );
}
