import { useEffect, useRef, useState } from 'react';
import { Navigation } from 'lucide-react';

type OrientationData = { alpha: number | null; beta: number | null; gamma: number | null; absolute: boolean; webkitCompassHeading?: number };
export function compassHeading(event: OrientationData): number | null {
  // The simple alpha conversion assumes the phone is held roughly flat.
  if (event.beta === null || event.gamma === null || Math.abs(event.beta) > 25 || Math.abs(event.gamma) > 25) return null;
  const webkit = event.webkitCompassHeading;
  if (typeof webkit === 'number' && Number.isFinite(webkit) && webkit >= 0) return ((webkit % 360) + 360) % 360;
  if (!event.absolute || event.alpha === null || !Number.isFinite(event.alpha)) return null;
  return (360 - event.alpha + 360) % 360;
}
export function Compass({ bearing }: { bearing: number }) {
  const [enabled, setEnabled] = useState(false);
  const [heading, setHeading] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const token = useRef(0);
  useEffect(() => () => { token.current++; }, []);
  useEffect(() => {
    if (!enabled) return;
    let gotHeading = false;
    const handler = (event: Event) => {
      const orientation = event as DeviceOrientationEvent & { webkitCompassHeading?: number };
      // Some Android WebViews label the absolute event but leave its flag unset.
      const isAbsolute = orientation.absolute || event.type === 'deviceorientationabsolute';
      if (!isAbsolute && !(typeof orientation.webkitCompassHeading === 'number' && orientation.webkitCompassHeading >= 0)) return;
      const value = compassHeading({ alpha: orientation.alpha, beta: orientation.beta, gamma: orientation.gamma, absolute: isAbsolute, webkitCompassHeading: orientation.webkitCompassHeading });
      if (value !== null) { gotHeading = true; setHeading((previous) => { if (previous === null) return value; const delta = ((value - previous + 540) % 360) - 180; return (previous + delta * 0.22 + 360) % 360; }); setMessage(''); }
      else { setHeading(null); if (gotHeading) setMessage('Hold the device flat and away from magnetic interference.'); }
    };
    window.addEventListener('deviceorientationabsolute', handler);
    window.addEventListener('deviceorientation', handler);
    const timeout = window.setTimeout(() => { if (!gotHeading) setMessage('No compass reading available. Hold the device flat or use the bearing above.'); }, 6000);
    return () => { window.removeEventListener('deviceorientationabsolute', handler); window.removeEventListener('deviceorientation', handler); window.clearTimeout(timeout); };
  }, [enabled]);
  async function start() {
    const current = ++token.current;
    setHeading(null); setMessage('Waiting for a compass reading…');
    if (typeof DeviceOrientationEvent === 'undefined') { setMessage('This device does not provide a compass in the app.'); return; }
    try {
      const api = DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: (absolute?: boolean) => Promise<string> };
      if (api.requestPermission && await api.requestPermission(true) !== 'granted') { if (current === token.current) setMessage('Compass permission was not granted.'); return; }
      if (current === token.current) setEnabled(true);
    } catch { if (current === token.current) setMessage('Compass permission or sensor is unavailable.'); }
  }
  function stop() { token.current++; setEnabled(false); setHeading(null); setMessage(''); }
  const rotation = heading === null ? 0 : (bearing - heading + 360) % 360;
  return <div className="compass"><button className="text-button" onClick={() => enabled ? stop() : void start()}>{enabled ? 'Stop compass' : 'Start compass'}</button>{enabled && <div className="compass-display"><Navigation aria-hidden="true" size={34} style={{ transform: `rotate(${rotation}deg)` }}/><span>{heading === null ? 'Waiting for sensor' : `Heading ${Math.round(heading)}° · Qibla ${Math.round(rotation)}° clockwise`}</span></div>}{message && <p className="footnote" role="status">{message}</p>}<p className="footnote">Hold the phone flat in portrait orientation. Sensor readings may use magnetic north; the Qibla bearing uses true north. Local magnetic declination and interference can cause error. Verify the direction independently.</p></div>;
}
