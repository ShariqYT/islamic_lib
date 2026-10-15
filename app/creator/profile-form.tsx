"use client";

import { useState, type FormEvent } from "react";

type CreatorProfile = { displayName: string; biography: string; websiteUrl: string; socialLinks: string[]; status: "PENDING" | "VERIFIED" | "SUSPENDED" };

export function CreatorProfileForm({ initialProfile }: { initialProfile: CreatorProfile | null }) {
  const [profile, setProfile] = useState(initialProfile);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/creator/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: form.get("displayName"),
          biography: form.get("biography"),
          websiteUrl: form.get("websiteUrl"),
          socialLinks: String(form.get("socialLinks") ?? "").split(/\r?\n/).map((link) => link.trim()).filter(Boolean),
        }),
      });
      const result = await response.json() as { profile?: CreatorProfile; error?: string };
      if (!response.ok || !result.profile) throw new Error(result.error ?? "Could not save creator profile.");
      setProfile(result.profile);
      setMessage(profile?.status === "VERIFIED" && result.profile.status === "PENDING"
        ? "Profile updated and sent for review. It is hidden from the public directory until it is verified again."
        : "Creator profile saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save creator profile.");
    } finally {
      setPending(false);
    }
  }

  const disabled = pending || profile?.status === "SUSPENDED";
  return (
    <section className="creator-profile-panel">
      <div className="search-result-heading"><h2>Creator profile</h2><span className={`status-pill status-${profile?.status.toLocaleLowerCase() ?? "pending"}`}>{profile?.status ?? "NOT SUBMITTED"}</span></div>
      <p className="subpage-lede">Profiles stay private while pending. Once verified, your display name, biography, HTTPS links, and approved recordings attributed to your account appear publicly in the creator directory. Editing a verified profile sends it back for review.</p>
      <form className="auth-form" onSubmit={save}>
        <label htmlFor="creator-display-name">Display name</label>
        <input id="creator-display-name" name="displayName" required maxLength={120} defaultValue={profile?.displayName ?? ""} disabled={disabled} />
        <label htmlFor="creator-biography">Biography</label>
        <textarea id="creator-biography" name="biography" maxLength={4_000} rows={5} defaultValue={profile?.biography ?? ""} disabled={disabled} />
        <label htmlFor="creator-website">Website <span className="field-hint">optional, HTTPS only</span></label>
        <input id="creator-website" name="websiteUrl" type="url" maxLength={500} defaultValue={profile?.websiteUrl ?? ""} disabled={disabled} />
        <label htmlFor="creator-social">Social and artist links <span className="field-hint">one HTTPS URL per line, up to 10</span></label>
        <textarea id="creator-social" name="socialLinks" rows={4} defaultValue={profile?.socialLinks.join("\n") ?? ""} disabled={disabled} />
        {message && <p className="form-message form-success" role="status">{message}</p>}
        {error && <p className="form-message form-error" role="alert">{error}</p>}
        {profile?.status === "SUSPENDED" ? <p className="form-message form-error">This profile is suspended and cannot be edited from this page.</p> : <button className="button button-dark auth-submit" type="submit" disabled={disabled}>{pending ? "Saving…" : "Save creator profile"}</button>}
      </form>
    </section>
  );
}
