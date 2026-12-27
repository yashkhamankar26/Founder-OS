"use client";

import { useEffect, useRef } from "react";

const input =
  "mt-[6px] h-[36px] w-full rounded-[7px] border border-white/[0.12] bg-white/[0.045] px-[11px] text-[12px] text-white outline-none placeholder:text-white/45 focus:border-[#20b987] focus:ring-2 focus:ring-[#20b987]/15";

export function EmailAddress({ storageKey }: { storageKey: string }) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (field.current && !field.current.value)
      field.current.value = sessionStorage.getItem(storageKey) || "";
  }, [storageKey]);
  return (
    <label className="block text-[12px] font-medium text-white/95">
      Email address
      <input
        ref={field}
        type="email"
        name="email"
        autoComplete="email"
        required
        placeholder="Enter your email address"
        className={input}
      />
    </label>
  );
}

export function EmailCode() {
  return (
    <label className="block text-[12px] font-medium text-white/95">
      Verification code
      <input
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        placeholder="Enter your six-digit code"
        className={input}
      />
    </label>
  );
}

export function AuthFeedback({
  error,
  notice,
}: {
  error?: string;
  notice?: string;
}) {
  return (
    <>
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-[7px] border border-red-400/20 bg-red-400/[0.08] px-[10px] py-2 text-[12px] text-red-200"
        >
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-[12px] text-emerald-200">
          {notice}
        </p>
      )}
    </>
  );
}
