import { Baby, BookOpenText, Moon, MoonStar, PartyPopper, Waves } from "lucide-react";
import { moodDetails, type Mood } from "@/lib/catalog/sound";

const icons: Record<Mood, typeof Waves> = { CALM: Waves, SLEEP: MoonStar, FOCUS: BookOpenText, KIDS: Baby, RAMADAN: Moon, EID: PartyPopper };

/** Generated station artwork: the mood's gradient, soft light and its symbol — no image files needed. */
export function StationArt({ mood, size = "md" }: { mood: Mood; size?: "md" | "lg" }) {
  const Icon = icons[mood];
  return (
    <span className={`station-art station-art-${size}`} aria-hidden="true" data-mood={moodDetails[mood].slug}>
      <span className="station-art-glow" />
      <span className="station-art-rings" />
      <Icon className="station-art-icon" size={size === "lg" ? 64 : 38} strokeWidth={1.4} />
    </span>
  );
}
