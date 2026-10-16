"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, LoaderCircle, LogIn, UserCheck, UserPlus } from "lucide-react";
import { hasPermission } from "@/lib/auth/permissions";
import { showToast } from "@/app/ui/toast-viewport";

type LibraryEntity = "album" | "artist";

export function SaveToLibraryButton({ entity, id, name, size = "md" }: { entity: LibraryEntity; id: string; name?: string; size?: "md" | "lg" }) {
  const pathname = usePathname();
  const { data: authSession, status: sessionStatus } = useSession();
  const sessionRole = authSession?.user?.role;
  const canUseLibrary = sessionStatus === "authenticated" && Boolean(sessionRole && hasPermission(sessionRole, "library:manage-own"));
  const [saved, setSaved] = useState<boolean | null>(null);
  const [signInRequired, setSignInRequired] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const collection = entity === "album" ? "albums" : "follows";
  const queryKey = entity === "album" ? "albumId" : "artistId";
  const resultKey = entity === "album" ? "saved" : "followed";

  useEffect(() => {
    // Signed-out visitors and staff accounts have no personal library to check.
    if (!canUseLibrary) return;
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
  }, [canUseLibrary, collection, id, queryKey, resultKey]);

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
      const next = result[resultKey] ?? !saved;
      setSaved(next);
      showToast(
        entity === "album" ? (next ? "Album saved to your library" : "Album removed from your library") : (next ? "Artist followed" : "Artist unfollowed"),
        "success",
        name ? { description: name } : {},
      );
    } catch (toggleError) {
      showToast(toggleError instanceof Error ? toggleError.message : "Could not update your library.", "error");
    } finally {
      setPending(false);
    }
  }

  if (sessionStatus === "unauthenticated" || signInRequired) {
    return (
      <Link className={`ui-btn ui-btn-secondary${size === "lg" ? " ui-btn-lg" : ""} library-save-control library-save-link`} href={`/login?callbackUrl=${encodeURIComponent(pathname || "/")}`}>
        <LogIn size={15} aria-hidden="true" /> Sign in to {entity === "album" ? "save this album" : "follow this artist"}
      </Link>
    );
  }

  if (sessionStatus === "authenticated" && !canUseLibrary) return null;

  const SavedIcon = entity === "album" ? BookmarkCheck : UserCheck;
  const SaveIcon = entity === "album" ? Bookmark : UserPlus;
  const label = pending ? "Updating…" : saved === null ? "Checking library…" : saved ? (entity === "album" ? "Remove from saved albums" : "Unfollow artist") : (entity === "album" ? "Save album" : "Follow artist");
  return (
    <div className="library-save-control">
      <button className={`ui-btn ui-btn-secondary${size === "lg" ? " ui-btn-lg" : ""}`} type="button" data-saved={saved ? "true" : undefined} disabled={pending || saved === null} onClick={() => void toggle()}>
        {pending || saved === null ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : saved ? <SavedIcon size={15} aria-hidden="true" /> : <SaveIcon size={15} aria-hidden="true" />}
        {label}
      </button>
      {error && <span className="track-action-message track-action-error" role="status">{error}</span>}
    </div>
  );
}
