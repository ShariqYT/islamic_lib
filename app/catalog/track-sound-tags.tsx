import Link from "next/link";
import type { CSSProperties } from "react";
import { Mic2, Radio, Sparkles } from "lucide-react";
import { instrumentationDetails, isInstrumentation, moodDetails, type Mood } from "@/lib/catalog/sound";

/** "Vocals only" plus the stations and collections a recording belongs to, each linking to more like it. */
export function TrackSoundTags({ instrumentation, moods }: { instrumentation?: string | null; moods: readonly Mood[] }) {
  const sound = isInstrumentation(instrumentation) ? instrumentationDetails[instrumentation] : null;
  if (!sound && !moods.length) return null;
  return (
    <ul className="track-sound-tags" aria-label="Sound and mood">
      {sound ? <li><Link className="sound-tag" data-sound={instrumentation} href={`/explore?sound=${sound.param}#explore-results-title`} title={sound.hint}><Mic2 size={13} aria-hidden="true" /> {sound.label}</Link></li> : null}
      {moods.map((mood) => {
        const details = moodDetails[mood];
        return <li key={mood}><Link className="sound-tag mood-tag" data-kind={details.kind} href={`/stations/${details.slug}`} style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}>
          {details.kind === "mood" ? <Radio size={13} aria-hidden="true" /> : <Sparkles size={13} aria-hidden="true" />} {details.label}
        </Link></li>;
      })}
    </ul>
  );
}
