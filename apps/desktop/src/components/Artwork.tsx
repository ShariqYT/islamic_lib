import { motion } from "framer-motion";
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
  return (
    <motion.div
      layout
      className={`art art-${track.palette} art-${size} ${className}`}
      aria-label={`Demo cover artwork for ${track.album}`}
    >
      <span className="art-ring" />
      <span className="art-orbit" />
      <span className="art-mark">{track.mark}</span>
      <span className="art-caption">
        NASHEED LIBRARY <i>·</i> DEMO
      </span>
    </motion.div>
  );
}
