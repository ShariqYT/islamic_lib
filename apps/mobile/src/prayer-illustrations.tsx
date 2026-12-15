import { guidePostures } from '../../../lib/worship/prayer-illustrations';
import takbir from '../../desktop/src/assets/prayer-guide/takbir.webp';
import qiyam from '../../desktop/src/assets/prayer-guide/qiyam-retry.png';
import itidal from '../../desktop/src/assets/prayer-guide/itidal.webp';
import ruku from '../../desktop/src/assets/prayer-guide/ruku.webp';
import sujud from '../../desktop/src/assets/prayer-guide/sujud.webp';
import jalsa from '../../desktop/src/assets/prayer-guide/jalsa.webp';
import fingerUp from '../../desktop/src/assets/prayer-guide/finger-down.png';
import fingerDown from '../../desktop/src/assets/prayer-guide/finger-touch.png';
import salamRight from '../../desktop/src/assets/prayer-guide/salam_right.webp';
import salamLeft from '../../desktop/src/assets/prayer-guide/salam_left.webp';

// Imported assets are bundled by Vite into the Android app, including offline use.
const sources: Record<string, string> = {
  'takbir.webp': takbir, 'qiyam-retry.png': qiyam, 'itidal.webp': itidal,
  'ruku.webp': ruku, 'sujud.webp': sujud, 'jalsa.webp': jalsa,
  'finger-down.png': fingerUp, 'finger-touch.png': fingerDown,
  'salam_right.webp': salamRight, 'salam_left.webp': salamLeft,
};
export function PrayerIllustrations({ stepName }: { stepName: string }) {
  const postures = guidePostures[stepName] ?? [];
  return <div className="mobile-prayer-illustrations">{postures.map((posture) => <figure key={posture.label}>
    <img src={sources[posture.image]} alt={posture.alt} loading="lazy" decoding="async" />
    <figcaption><b>{posture.label}</b>{posture.detail && <span>{posture.detail}</span>}</figcaption>
  </figure>)}</div>;
}
