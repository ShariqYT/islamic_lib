"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";

export function ProfileForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [savedName, setSavedName] = useState(initialName);
  const [name, setName] = useState(initialName);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const unchanged = name.trim() === savedName.trim();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const result: { name?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update your profile.");
      const next = result.name ?? name.trim();
      setName(next);
      setSavedName(next);
      showToast("Display name updated", "success", { description: next });
      window.dispatchEvent(new Event("nasheedlibrary:session-changed"));
      router.refresh();
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Could not update your profile.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={(event) => void submit(event)}>
      <div className="ui-field">
        <label className="ui-label" htmlFor="account-name">Display name <small>{name.length} / 100</small></label>
        <input id="account-name" className="ui-input" name="name" type="text" autoComplete="name" minLength={2} maxLength={100} required value={name} onChange={(event) => setName(event.currentTarget.value)} />
        <p className="ui-hint">Shown on your playlists, submissions, and creator profile.</p>
      </div>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <div className="settings-form-actions">
        <button className="ui-btn" type="submit" disabled={pending || unchanged}>
          {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />} {pending ? "Saving…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
