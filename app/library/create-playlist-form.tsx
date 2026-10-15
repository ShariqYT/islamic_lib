"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SelectField } from "@/app/ui/select";
import { showToast } from "@/app/ui/toast-viewport";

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
      showToast("Playlist created", "success", { description: String(form.get("title") ?? "") });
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
        <SelectField name="visibility" aria-label="Playlist visibility" defaultValue="PRIVATE" options={[
          { value: "PRIVATE", label: "Private", description: "Only you can see it" },
          { value: "UNLISTED", label: "Unlisted", description: "Anyone with the link" },
          { value: "PUBLIC", label: "Public", description: "Listed in public playlists" },
        ]} />
        <button className="button button-dark" type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create playlist"}
        </button>
      </div>
      <p className="form-message" aria-live="polite">{message}</p>
    </form>
  );
}
