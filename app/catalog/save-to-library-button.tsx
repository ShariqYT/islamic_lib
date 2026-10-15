"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type LibraryEntity = "album" | "artist";

export function SaveToLibraryButton({ entity, id }: { entity: LibraryEntity; id: string }) {
  const [saved, setSaved] = useState<boolean | null>(null);
  const [signInRequired, setSignInRequired] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const collection = entity === "album" ? "albums" : "follows";
  const queryKey = entity === "album" ? "albumId" : "artistId";
  const resultKey = entity === "album" ? "saved" : "followed";

  useEffect(() => {
    let active = true;
    void fetch(`/api/library/${collection}?${queryKey}=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async (response) => {
        const result: { saved?: boolean; followed?: boolean; error?: string } = await response.json();
        if (!active) return;
        if (response.status === 401) {
          setSignInRequired(true);
          return;
        }
        if (!response.ok) throw new Error(result.error ?? "Could not check your library.");
        setSaved(result[resultKey] ?? false);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not check your library.");
      });
    return () => { active = false; };
  }, [collection, id, queryKey, resultKey]);

  async function toggle() {
    if (saved === null) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/library/${collection}`, {
        method: saved ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entity === "album" ? { albumId: id } : { artistId: id }),
      });
      const result: { saved?: boolean; followed?: boolean; error?: string } = await response.json();
      if (response.status === 401) {
        setSignInRequired(true);
        return;
      }
      if (!response.ok) throw new Error(result.error ?? "Could not update your library.");
      setSaved(result[resultKey] ?? !saved);
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Could not update your library.");
    } finally {
      setPending(false);
    }
  }

  if (signInRequired) {
    return <Link className="button button-outline" href="/login">Sign in to {entity === "album" ? "save this album" : "follow this artist"}</Link>;
  }

  return (
    <div className="library-save-control">
      <button className="button button-outline" type="button" disabled={pending || saved === null} onClick={() => void toggle()}>
        {pending ? "Updating…" : saved === null ? "Checking library…" : saved ? (entity === "album" ? "Remove from saved albums" : "Unfollow artist") : (entity === "album" ? "Save album" : "Follow artist")}
      </button>
      {error && <span className="track-action-message track-action-error" role="status">{error}</span>}
    </div>
  );
}
