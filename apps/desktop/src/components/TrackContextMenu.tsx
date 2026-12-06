import type { ReactNode } from "react";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { ChevronRight, Download, ExternalLink, Heart, Link2, ListMusic, Play, Plus } from "lucide-react";
import { absoluteUrl, notify } from "../services/api";
import { downloadTrackToDevice } from "../services/downloads";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";

/** Native-feeling, nasheed-only actions shown when a track is right-clicked. */
export function TrackContextMenu({
  track,
  children,
}: {
  track: Track;
  children: ReactNode;
}) {
  const play = usePlayer((state) => state.play);
  const enqueue = usePlayer((state) => state.enqueue);
  const isFavorite = usePlayer((state) => state.favorites.includes(track.id));
  const toggleFavorite = usePlayer((state) => state.toggleFavorite);
  const playlists = usePlayer((state) => state.playlists);
  const addToPlaylist = usePlayer((state) => state.addToPlaylist);

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content
          className="track-context-menu"
          collisionPadding={10}
        >
          <div className="track-context-heading">NASHEED OPTIONS</div>
          <ContextMenu.Item
            className="track-context-item"
            onSelect={() => play(track.id)}
          >
            <Play size={14} /> Play now
          </ContextMenu.Item>
          <ContextMenu.Item
            className="track-context-item"
            onSelect={() => enqueue(track.id)}
          >
            <Plus size={15} /> Add to queue
          </ContextMenu.Item>
          {track.source === "online" && track.slug && (
            <>
              <ContextMenu.Item
                className="track-context-item"
                onSelect={() => {
                  usePlayer.getState().setPage("online");
                  window.dispatchEvent(new CustomEvent("nl-open-track", { detail: track.slug }));
                }}
              >
                <ExternalLink size={15} /> View online details
              </ContextMenu.Item>
              {(track.offlineAllowed || track.downloadAllowed) && (
                <ContextMenu.Item
                  className="track-context-item"
                  onSelect={() => void downloadTrackToDevice(track)}
                >
                  <Download size={15} /> Download for offline listening
                </ContextMenu.Item>
              )}
              <ContextMenu.Item
                className="track-context-item"
                onSelect={() => {
                  const link = absoluteUrl(`/tracks/${track.slug}`) ?? "";
                  void navigator.clipboard?.writeText(link).then(
                    () => notify("Track link copied."),
                    () => notify("Could not copy the link."),
                  );
                }}
              >
                <Link2 size={15} /> Copy website link
              </ContextMenu.Item>
            </>
          )}
          <ContextMenu.Item
            className="track-context-item"
            onSelect={() => toggleFavorite(track.id)}
          >
            <Heart size={14} fill={isFavorite ? "currentColor" : "none"} />
            {isFavorite ? "Remove from favorites" : "Add to favorites"}
          </ContextMenu.Item>
          <ContextMenu.Separator className="track-context-separator" />
          <ContextMenu.Sub>
            <ContextMenu.SubTrigger className="track-context-item track-context-subtrigger">
              <ListMusic size={15} /> Add to playlist
              <ChevronRight className="track-context-chevron" size={14} />
            </ContextMenu.SubTrigger>
            <ContextMenu.Portal>
              <ContextMenu.SubContent
                className="track-context-menu track-context-submenu"
                sideOffset={5}
                collisionPadding={10}
              >
                {playlists.length ? (
                  playlists.map((playlist) => (
                    <ContextMenu.Item
                      key={playlist.id}
                      className="track-context-item"
                      onSelect={() => addToPlaylist(playlist.id, track.id)}
                    >
                      <ListMusic size={14} /> {playlist.name}
                    </ContextMenu.Item>
                  ))
                ) : (
                  <ContextMenu.Item className="track-context-item" disabled>
                    No playlists yet
                  </ContextMenu.Item>
                )}
              </ContextMenu.SubContent>
            </ContextMenu.Portal>
          </ContextMenu.Sub>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
