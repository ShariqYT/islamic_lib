"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ListPlus, LoaderCircle, Plus } from "lucide-react";
import { SelectField } from "@/app/ui/select";
import { showToast } from "@/app/ui/toast-viewport";

export function CreatePlaylistForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [formKey, setFormKey] = useState(0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    setPending(true);
    try {
      const response = await fetch("/api/library/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, visibility: form.get("visibility") }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Playlist could not be created.");
      // Remount the form so the name and the visibility select both return to their defaults.
      setFormKey((current) => current + 1);
      showToast("Playlist created", "success", { description: title });
      router.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Playlist could not be created.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <form key={formKey} className="playlist-create-card" onSubmit={submit} aria-labelledby="playlist-create-heading">
      <div className="playlist-create-copy">
        <span className="playlist-create-icon"><ListPlus size={20} aria-hidden="true" /></span>
        <div>
          <strong id="playlist-create-heading">New playlist</strong>
          <span>Private by default. You can change who sees it at any time.</span>
        </div>
      </div>
      <div className="playlist-create-fields">
        <label className="visually-hidden" htmlFor="playlist-title">Playlist name</label>
        <input id="playlist-title" className="ui-input" name="title" type="text" required maxLength={120} placeholder="Give it a name" autoComplete="off" />
        <SelectField name="visibility" aria-label="Playlist visibility" defaultValue="PRIVATE" options={[
          { value: "PRIVATE", label: "Private", description: "Only you can see it" },
          { value: "UNLISTED", label: "Unlisted", description: "Anyone with the link" },
          { value: "PUBLIC", label: "Public", description: "Listed in public playlists" },
        ]} />
        <button className="ui-btn" type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          {pending ? "Creating…" : "Create playlist"}
        </button>
      </div>
    </form>
  );
}
