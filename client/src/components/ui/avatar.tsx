"use client";

import Image from "next/image";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { getSavedProfilePhoto, subscribe } from "@/lib/workspace-state";

type AvatarProps = {
  src?: string;
  size: number;
  className?: string;
  label?: string;
  children: ReactNode;
};

export function Avatar({ src, size, className = "", label, children }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState("");

  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full ${className}`}
      style={{ width: size, height: size }}
    >
      {src && src !== failedSrc ? (
        <Image
          src={src}
          alt=""
          width={size}
          height={size}
          unoptimized
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : children}
    </span>
  );
}

export function useSavedProfilePhoto() {
  return useSyncExternalStore(subscribe, getSavedProfilePhoto, () => "");
}

export function WorkspaceAvatar(props: Omit<AvatarProps, "src">) {
  const photo = useSavedProfilePhoto();
  return <Avatar {...props} src={photo} />;
}
