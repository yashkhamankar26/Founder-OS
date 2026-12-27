"use client";

import { use, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError, authWorkspace, errorMessage, workspaceAuthPath, workspaceHome, type Session } from "@/lib/api";

const GithubMark = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="h-[17px] w-[17px] fill-current"
  >
    <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.08c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.24-1.62-1.24-1.62-1.02-.7.08-.69.08-.69 1.12.08 1.71 1.15 1.71 1.15 1 1.7 2.62 1.21 3.26.92.1-.72.39-1.21.71-1.49-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.15a10.6 10.6 0 0 1 5.55 0c2.12-1.44 3.05-1.15 3.05-1.15.61 1.54.23 2.68.12 2.96.71.78 1.14 1.78 1.14 3.01 0 4.29-2.61 5.23-5.1 5.5.4.35.75 1.03.75 2.08v3.06c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
  </svg>
);

const GoogleMark = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[17px] w-[17px]">
    <path
      fill="#4285F4"
      d="M21.6 12.23c0-.72-.06-1.25-.19-1.8H12v3.38h5.51a4.7 4.7 0 0 1-2.05 3.08v2.2h3.32c1.94-1.8 2.82-4.45 2.82-6.86Z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.7 0 4.97-.9 6.63-2.43l-3.32-2.2c-.92.62-2.1.99-3.31.99-2.55 0-4.7-1.72-5.47-4.05H3.1v2.27A10 10 0 0 0 12 22Z"
    />
    <path
      fill="#FBBC05"
      d="M6.53 14.31a6.02 6.02 0 0 1 0-3.83V8.21H3.1a10 10 0 0 0 0 8.37l3.43-2.27Z"
    />
    <path
      fill="#EA4335"
      d="M12 6.43c1.47 0 2.79.51 3.83 1.52l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.9 5.53l3.43 2.27C7.3 8.15 9.45 6.43 12 6.43Z"
    />
  </svg>
);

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

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  const router = useRouter();
  const workspace = authWorkspace(use(searchParams).workspace);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submittedEmail = String(form.get("email") || "").trim();
    const submittedPassword = String(form.get("password") || "");
    setError("");

    if (!submittedEmail) {
      setError("Enter your email address.");
      return;
    }

    if (!submittedPassword) {
      setError("Enter your password.");
      return;
    }

    setIsLoading(true);
    try {
      const session = await api<Session>("/auth/login", "POST", { email: submittedEmail, password: submittedPassword, workspace });
      if (!session.workspaces[0]) throw new Error("No active workspace was found for this account.");
      window.location.assign(workspaceHome(session.workspaces[0]));
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "EMAIL_UNVERIFIED") {
        sessionStorage.setItem("founder-os-verification-email", submittedEmail);
        router.push(workspaceAuthPath("/verify-email", workspace));
      } else if (failure instanceof ApiError && failure.code === "ORGANIZATION_SETUP_REQUIRED") {
        router.push("/organization-details");
      } else setError(errorMessage(failure));
    } finally {
      setIsLoading(false);
    }
  }

  function handleProvider(provider: "GitHub" | "Google") {
    setError(`${provider} sign-in is unavailable. Use your email and password.`);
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
            <div className="px-[33px] pb-[27px] pt-[27px]">
              <header className="text-center">
                <h1 className="text-[16px] font-semibold leading-6">
                  Sign in to Founder OS
                </h1>
                <p className="mt-1 text-[12px] text-white/70">
                  Welcome back! Please enter your details.
                </p>
              </header>

              <div className="mt-[26px] grid grid-cols-2 gap-[7px]">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleProvider("GitHub")}
                  className="flex h-[32px] items-center justify-center gap-2 rounded-[7px] border border-white/[0.12] bg-black/[0.08] text-[12px] text-white/90 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <GithubMark /> GitHub
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleProvider("Google")}
                  className="flex h-[32px] items-center justify-center gap-2 rounded-[7px] border border-white/[0.12] bg-black/[0.08] text-[12px] text-white/90 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <GoogleMark /> Google
                </button>
              </div>

              <div className="my-[20px] flex items-center gap-[11px] text-[12px] text-white/65">
                <span className="h-px flex-1 bg-white/[0.12]" />
                <span>or</span>
                <span className="h-px flex-1 bg-white/[0.12]" />
              </div>

              <form
                onSubmit={handleSignIn}
                className="space-y-[17px]"
              >
                <label className="block text-[12px] font-medium text-white/95">
                  Email address
                  <input
                    required
                    autoComplete="email"
                    name="email"
                    type="email"
                    disabled={isLoading}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter your email address"
                    className="mt-[6px] h-[32px] w-full rounded-[7px] border border-white/[0.12] bg-white/[0.045] px-[11px] text-[12px] font-normal text-white outline-none placeholder:text-white/45 focus:border-[#20b987] focus:ring-2 focus:ring-[#20b987]/15"
                  />
                </label>
                <label className="block text-[12px] font-medium text-white/95">
                  <span className="flex items-center justify-between">
                    Password
                    <Link
                      href="/forgot-password"
                      className="font-normal text-white/65 hover:text-white"
                    >
                      Forgot password?
                    </Link>
                  </span>
                  <input
                    required
                    autoComplete="current-password"
                    name="password"
                    type="password"
                    disabled={isLoading}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="mt-[6px] h-[32px] w-full rounded-[7px] border border-white/[0.12] bg-white/[0.045] px-[11px] text-[12px] font-normal text-white outline-none placeholder:text-white/45 focus:border-[#20b987] focus:ring-2 focus:ring-[#20b987]/15"
                  />
                </label>
                {error && (
                  <p
                    role="alert"
                    className="rounded-[7px] border border-red-400/20 bg-red-400/[0.08] px-[10px] py-2 text-[12px] text-red-200"
                  >
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="mt-[9px] flex h-[33px] w-full items-center justify-center gap-2 rounded-[7px] bg-gradient-to-r from-[#20b987] to-[#19aa7c] text-[12px] font-medium text-white shadow-[0_3px_12px_rgba(20,185,132,0.2)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? "Signing in..." : "Sign in"}{" "}
                  <span aria-hidden="true" className="text-[10px]">
                    {isLoading ? "" : "▶"}
                  </span>
                </button>
              </form>
            </div>
            <div className="border-t border-white/[0.035] bg-white/[0.035] px-4 py-[14px] text-center text-[12px] text-white/90">
              Don’t have an account?{" "}
              <Link
                href={workspaceAuthPath("/register", workspace)}
                className="font-medium text-[#38c995] hover:text-[#63ddb0]"
              >
                Sign up
              </Link>
            </div>
          </div>
          <p className="mx-auto mt-[22px] max-w-[330px] text-center text-[12px] leading-[1.55] text-white/65">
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
        <p className="absolute bottom-[88px] hidden max-w-[340px] text-center text-[10px] text-white/50 lg:block">
          Use your verified email address to sign in.
        </p>
      </section>
    </main>
  );
}

