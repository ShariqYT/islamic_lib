import { useState } from "react";
import { motion } from "framer-motion";
import { AudioLines } from "lucide-react";
import type { Track } from "../types";

export function Artwork({
  track,
  size = "normal",
  className = "",
}: {
  track: Track;
  size?: "small" | "normal" | "large";
  className?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const src = track.artworkUrl || undefined;
  if (src && !imageFailed) {
    return (
      <motion.div
        layout
        className={`art art-photo art-${size} ${className}`}
        aria-label={`Artwork for ${track.album}`}
      >
        <img
          key={`${track.id}:${src}`}
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setImageFailed(true)}
        />
      </motion.div>
    );
  }
  return (
    <motion.div
      layout
      className={`art art-${track.palette} art-${size} ${className}`}
      aria-label={`Abstract artwork for ${track.album}`}
    >
      <span className="art-ring" />
      <span className="art-orbit" />
      <span className="art-mark">{track.mark}</span>
      <span className="art-caption">
        ISLAMICLIB <i>·</i> NASHEED PLAYER
      </span>
    </motion.div>
  );
}

export function ArtworkPlaceholder({ className = "" }: { className?: string }) {
  return (
    <div className={`artwork-placeholder ${className}`} aria-hidden="true">
      <img src="/brand/islamiclib-mark.svg" alt="" draggable={false} />
      <AudioLines size={18} />
    </div>
  );
}
