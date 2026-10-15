"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function CreatePlaylistForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true);
    setMessage("");
    const form = new FormData(formElement);

    try {
      const response = await fetch("/api/library/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: form.get("title"), visibility: form.get("visibility") }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Playlist could not be created.");
      formElement.reset();
      setMessage("Playlist created.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Playlist could not be created.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="playlist-create-form" onSubmit={submit}>
      <label htmlFor="playlist-title">New playlist</label>
      <div className="playlist-create-fields">
        <input id="playlist-title" name="title" type="text" required maxLength={120} placeholder="Give it a name" />
        <select name="visibility" aria-label="Playlist visibility" defaultValue="PRIVATE">
          <option value="PRIVATE">Private</option>
          <option value="UNLISTED">Unlisted</option>
          <option value="PUBLIC">Public</option>
        </select>
        <button className="button button-dark" type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create playlist"}
        </button>
      </div>
      <p className="form-message" aria-live="polite">{message}</p>
    </form>
  );
}
