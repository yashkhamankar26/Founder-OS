"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { getWorkspace, subscribe } from "@/lib/workspace-state";

export function WorkspaceBrand({ href, className = "", showTagline = false }: { href?: string; className?: string; showTagline?: boolean }) {
  const workspace = useSyncExternalStore(subscribe, getWorkspace, () => undefined);
  const [failedLogo, setFailedLogo] = useState("");
  const logo = workspace?.logoVersion != null
    ? `/api/founder/workspaces/${encodeURIComponent(workspace.slug)}/logo?v=${workspace.logoVersion}`
    : "";
  const name = workspace?.name || "Founder OS";
  const classes = `flex min-w-0 items-center gap-2.5 ${className}`;
  const content = (
    <>
      {logo && logo !== failedLogo ? (
        <Image
          src={logo}
          alt=""
          width={32}
          height={32}
          unoptimized
          className="h-8 w-8 shrink-0 rounded object-contain"
          onError={() => setFailedLogo(logo)}
        />
      ) : (
        <svg aria-hidden="true" viewBox="0 0 32 36" className="h-8 w-7 shrink-0 text-white" fill="currentColor">
          <path d="M2 3.5 10 1v9H2zM13 1h17v8H13zM2 12h8v8H2zM13 11h17v8H13zM2 21h8v13l-8 2zM13 21h8v8h-8z" />
        </svg>
      )}
      <span className="min-w-0">
        <span title={name} className="line-clamp-2 break-words text-sm font-semibold leading-tight">{name}</span>
        {showTagline && <span className="block text-[11px] leading-tight text-white/70">Build · Track · Grow</span>}
      </span>
    </>
  );

  return href ? <Link href={href} className={classes}>{content}</Link> : <div className={classes}>{content}</div>;
}
