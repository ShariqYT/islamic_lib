"use client";

import { useState, type FormEvent } from "react";

export function ProfileForm({ initialName }: { initialName: string }) {
  const [name, setName] = useState(initialName);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const result: { name?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update your profile.");
      setName(result.name ?? name.trim());
      setMessage("Your display name has been updated.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not update your profile.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={(event) => void submit(event)}>
      <label htmlFor="account-name">Display name</label>
      <input id="account-name" name="name" type="text" autoComplete="name" minLength={2} maxLength={100} required value={name} onChange={(event) => setName(event.currentTarget.value)} />
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <button className="button button-dark auth-submit" type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}<span aria-hidden="true">→</span></button>
    </form>
  );
}
