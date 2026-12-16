import type { CSSProperties, ReactNode } from 'react';
import type { PrayerSchedule } from '../../desktop/src/services/worship';

export { prayerSkyPhase, daylightProgress } from '../../desktop/src/services/prayer-sky';
import { daylightProgress, type SkyPhase } from '../../desktop/src/services/prayer-sky';

const labels: Record<SkyPhase, string> = { sunrise: 'Sunrise', day: 'Daytime', sunset: 'Sunset', night: 'Night', midnight: 'Midnight' };

export function PrayerSky({ phase, now, schedule, timeZone, children }: { phase: SkyPhase; now: Date; schedule: PrayerSchedule; timeZone: string; children: ReactNode }) {
  const progress = daylightProgress(now, schedule, timeZone);
  const sunStyle = progress === null ? undefined : { '--sun-x': `${82 - progress * 64}%`, '--sun-y': `${74 - Math.sin(progress * Math.PI) * 57}px` } as CSSProperties;
  return <div className={`prayer-sky prayer-sky--${phase}`}>
    <div className="prayer-sky-scene" aria-hidden="true">
      {progress !== null && <span className="prayer-sky-sun" style={sunStyle}/>}
    </div>
    <div className="prayer-sky-heading"><span>THE SKY NOW</span><strong>{labels[phase]}</strong></div>
    <div className="prayer-sky-content">{children}</div>
  </div>;
}
