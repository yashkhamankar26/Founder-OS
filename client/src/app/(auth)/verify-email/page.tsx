"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState, type FormEvent } from "react";
import { api, authWorkspace, errorMessage, workspaceAuthPath } from "@/lib/api";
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

function MailIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-6 w-6 text-[#38c995]"
    >
      <path
        d="M3.75 6.75A1.75 1.75 0 0 1 5.5 5h13A1.75 1.75 0 0 1 20.25 6.75v10.5A1.75 1.75 0 0 1 18.5 19h-13a1.75 1.75 0 0 1-1.75-1.75V6.75Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="m4.5 6.5 7.5 6 7.5-6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const router = useRouter();
  const query = use(searchParams);
  const workspace = authWorkspace(query.workspace);
  const returningFromSetup = query.setup === "1";
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [setupAvailable, setSetupAvailable] = useState<boolean>();

  useEffect(() => {
    if (!returningFromSetup) return;
    let active = true;
    void api<{ available: boolean }>("/auth/organization-setup")
      .then(({ available }) => { if (active) setSetupAvailable(available); })
      .catch(() => { if (active) setSetupAvailable(false); });
    return () => { active = false; };
  }, [returningFromSetup]);

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!form.current || busy) return;
    const data = new FormData(form.current);
    const email = String(data.get("email")).trim();
    if (!email) {
      setError("Enter your email address.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (event) {
        const result = await api<{ organizationSetupRequired: boolean }>("/auth/verify-email", "POST", { email, code: String(data.get("code")).trim() });
        sessionStorage.removeItem("founder-os-verification-email");
        router.replace(result.organizationSetupRequired ? "/organization-details" : workspaceAuthPath("/login", workspace));
      } else {
        await api("/auth/resend-verification", "POST", { email, workspace });
        setNotice("If your registration is pending, check your email for the code. Allow one minute between requests.");
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (returningFromSetup && setupAvailable !== false) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#101111] px-5 text-white">
        <section className="w-full max-w-[390px] rounded-[15px] border border-white/10 bg-[#171818] p-7 text-center">
          {setupAvailable ? (
            <>
              <h1 className="text-xl font-semibold">Email verified</h1>
              <p className="mt-2 text-sm text-white/70">Continue to set up your Founder OS workspace.</p>
              <Link href="/organization-details" className="mt-5 inline-flex rounded-lg bg-[#20b987] px-4 py-2 text-sm font-medium">Continue</Link>
            </>
          ) : <p role="status" className="text-sm text-white/70">Checking your email verification…</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#101111] text-white lg:grid lg:grid-cols-[55.5%_44.5%]">
      <section className="relative hidden overflow-hidden border-r border-white/[0.08] bg-[#080a09] px-[32px] py-[30px] lg:flex lg:flex-col lg:justify-between">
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
        <div className="w-full max-w-[340px]">
          <div className="overflow-hidden rounded-[15px] border border-white/[0.12] bg-[linear-gradient(145deg,rgba(30,31,31,0.96),rgba(22,23,23,0.98))] shadow-[0_18px_60px_rgba(0,0,0,0.38)]">
            <div className="px-[33px] pb-[27px] pt-[29px]">
              <header className="text-center">
                <div className="mx-auto mb-[15px] flex h-[46px] w-[46px] items-center justify-center rounded-full border border-[#38c995]/20 bg-[#38c995]/[0.08]">
                  <MailIcon />
                </div>
                <h1 className="text-[16px] font-semibold leading-6">
                  Check your email
                </h1>
                <p className="mx-auto mt-[7px] max-w-[270px] text-[12px] leading-[1.7] text-white/70">
                  Enter the six-digit verification code sent to your email.
                </p>
              </header>

              <form ref={form} onSubmit={send} className="mt-[25px] space-y-[15px]">
                <EmailAddress storageKey="founder-os-verification-email" />
                <EmailCode />
                <AuthFeedback error={error} notice={notice} />
                <button
                  type="submit"
                  disabled={busy}
                  className="flex h-[34px] w-full items-center justify-center gap-2 rounded-[7px] bg-gradient-to-r from-[#20b987] to-[#19aa7c] text-[12px] font-medium text-white shadow-[0_3px_12px_rgba(20,185,132,0.2)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
                >
                  Verify email{" "}
                  <span aria-hidden="true" className="text-[10px]">
                    ▶
                  </span>
                </button>
              </form>

              <p className="mt-[19px] text-center text-[12px] text-white/60">
                Didn’t receive the email?{" "}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void send()}
                  className="font-medium text-[#38c995] hover:text-[#63ddb0]"
                >
                  Resend
                </button>
              </p>
            </div>
            <div className="border-t border-white/[0.035] bg-white/[0.035] px-4 py-[14px] text-center text-[12px] text-white/90">
              Already verified?{" "}
              <Link
                href={workspaceAuthPath("/login", workspace)}
                className="font-medium text-[#38c995] hover:text-[#63ddb0]"
              >
                Sign in
              </Link>
            </div>
          </div>

          <p className="mx-auto mt-[22px] max-w-[330px] text-center text-[12px] leading-[1.55] text-white/65">
            Having trouble?{" "}
            <a
              href="mailto:support@founderos.app"
              className="text-[#38c995] hover:text-[#63ddb0]"
            >
              Contact support
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
