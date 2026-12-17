import { ListMusic } from "lucide-react";
import { CollectionCard, CollectionGrid, PlaylistVisibilityBadge, type PlaylistVisibility } from "@/app/ui/collection-card";

type OwnPlaylist = { id: string; title: string; description?: string | null; visibility: PlaylistVisibility; trackCount: number; artworkUrls?: string[] };

/** The signed-in listener's playlists as cards, or an empty state that points at the create form. */
export function OwnPlaylistGrid({ playlists }: { playlists: OwnPlaylist[] }) {
  if (!playlists.length) {
    return (
      <div className="ui-empty library-empty-card">
        <span className="ui-empty-icon"><ListMusic size={24} aria-hidden="true" /></span>
        <h3>No playlists yet.</h3>
        <p>Name your first playlist above, then use “Add to playlist…” from any track’s menu.</p>
      </div>
    );
  }
  return (
    <CollectionGrid label="Your playlists">
      {playlists.map((playlist) => (
        <li key={playlist.id}>
          <CollectionCard
            kind="playlist"
            artworkUrls={playlist.artworkUrls}
            href={`/library/playlists/${playlist.id}`}
            title={playlist.title}
            subtitle={playlist.description || undefined}
            badge={<PlaylistVisibilityBadge visibility={playlist.visibility} compact />}
            meta={`${playlist.trackCount} ${playlist.trackCount === 1 ? "recording" : "recordings"}`}
          />
        </li>
      ))}
    </CollectionGrid>
  );
}
