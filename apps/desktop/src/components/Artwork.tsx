import { useState } from "react";
import { motion } from "framer-motion";
import { AudioLines } from "lucide-react";
import type { Track } from "../types";

/** Shown for every recording without embedded/remote cover art. */
const UNIVERSAL_ARTWORK = "/brand/universal-artwork.jpg";

export function Artwork({
  track,
  size = "normal",
  className = "",
}: {
  track: Track;
  size?: "small" | "normal" | "large";
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = track.artworkUrl && track.artworkUrl !== failedSrc ? track.artworkUrl : undefined;
  return (
    <motion.div
      // layout="position" only: framer-motion's default `layout` also projects
      // SIZE (non-uniform scale/translate from the measured rect to the new
      // one). On the full-screen stage that projection can strand the image
      // zoomed and off-centre; position-only keeps the morph, never mis-scales.
      layout="position"
      className={`art art-photo art-${size} ${className}`}
      aria-label={src ? `Artwork for ${track.album}` : `Universal IslamicLib artwork (no cover art found)`}
    >
      <img
        key={`${track.id}:${src ?? "universal"}`}
        src={src ?? UNIVERSAL_ARTWORK}
        alt={src ? "" : "IslamicLib nasheed — universal artwork"}
        loading="lazy"
        draggable={false}
        onError={() => {
          if (src) setFailedSrc(src);
        }}
      />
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
