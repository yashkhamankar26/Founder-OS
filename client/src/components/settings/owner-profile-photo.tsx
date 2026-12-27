"use client";

import { useState } from "react";
import { Avatar, useSavedProfilePhoto } from "@/components/ui/avatar";
import { useImageUpload } from "@/hooks/use-image-upload";
import { getAccount, readResource, saveResource } from "@/lib/workspace-state";

const box =
  "rounded-xl border border-white/[0.12] bg-[linear-gradient(145deg,#1b1d1f,#151718)] p-4 sm:p-5";

export function OwnerProfilePhoto() {
  const savedPhoto = useSavedProfilePhoto();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const { uploadImage: uploadPhoto, isReading } = useImageUpload((photo) => {
    setDraft(photo);
    setError("");
    setSaved(false);
  }, setError);
  const name = getAccount()?.user.name;

  async function savePhoto() {
    setSaving(true);
    const profile = readResource<Record<string, unknown>>("profile", {});
    const success = await saveResource("profile", { ...profile, avatar: draft });
    setSaving(false);
    if (success) {
      setDraft("");
      setError("");
      setSaved(true);
    }
  }

  return (
    <section className={box}>
      <h2 className="mb-3 text-lg font-semibold">Profile Photo</h2>
      <div className="flex flex-wrap items-center gap-3">
        <Avatar src={draft || savedPhoto} size={56} label="Profile photo" className="bg-[#a68be8] text-lg font-medium">
          {name?.charAt(0).toUpperCase() || "O"}
        </Avatar>
        <label data-workspace-button="secondary" className="cursor-pointer rounded-lg border border-white/[.14] px-3 py-2 focus-within:ring-2 focus-within:ring-emerald-400">
          Upload New Photo
          <input type="file" accept="image/*" disabled={saving} onChange={uploadPhoto} className="sr-only" />
        </label>
        <button
          type="button"
          data-workspace-button="primary"
          disabled={!draft || draft === savedPhoto || isReading || saving}
          onClick={savePhoto}
          className="rounded-lg px-3 py-2"
        >
          {saving ? "Saving…" : "Save Photo"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-200">{error}</p>}
      {saved && !error && <p role="status" className="mt-2 text-xs text-emerald-300">Profile photo saved.</p>}
    </section>
  );
}
