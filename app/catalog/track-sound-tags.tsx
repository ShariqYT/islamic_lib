import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { instrumentationLabel } from "@/lib/i18n/labels";
import type { CSSProperties } from "react";
import { Mic2, Radio, ListMusic as ContextIcon } from "lucide-react";
import { instrumentationDetails, isInstrumentation, moodDetails, type Mood } from "@/lib/catalog/sound";

/** "Vocals only" plus the stations and collections a recording belongs to, each linking to more like it. */
export async function TrackSoundTags({ instrumentation, moods }: { instrumentation?: string | null; moods: readonly Mood[] }) {
  const sound = isInstrumentation(instrumentation) ? instrumentationDetails[instrumentation] : null;
  if (!sound && !moods.length) return null;
  const t = await getDictionary();
  return (
    <ul className="track-sound-tags" aria-label={t.sound.soundAndMood}>
      {sound && isInstrumentation(instrumentation) ? <li><Link className="sound-tag" data-sound={instrumentation} href={`/explore?sound=${sound.param}#explore-results-title`}><Mic2 size={13} aria-hidden="true" /> {instrumentationLabel(t, instrumentation)}</Link></li> : null}
      {moods.map((mood) => {
        const details = moodDetails[mood];
        return <li key={mood}><Link className="sound-tag mood-tag" data-kind={details.kind} href={`/stations/${details.slug}`} style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}>
          {details.kind === "mood" ? <Radio size={13} aria-hidden="true" /> : <ContextIcon size={13} aria-hidden="true" />} {t.stations.moods[mood].title}
        </Link></li>;
      })}
    </ul>
  );
}
