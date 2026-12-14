import { useEffect, useRef, useState } from 'react';
import { Compass as CompassIcon, Navigation2, Square, Info } from 'lucide-react';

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
  const bearingText = `${Math.round(bearing) % 360}°`;
  return <div className="qibla-compass">
    <div className="qibla-compass-heading"><div><p className="eyebrow">FIND YOUR DIRECTION</p><h3>Qibla compass</h3><p>{heading === null ? 'Start the compass to see the direction on your device.' : 'Turn your phone until the direction line points to the top.'}</p></div><span className="qibla-compass-badge"><CompassIcon size={19}/></span></div>
    <div className={`qibla-dial${heading === null ? ' is-waiting' : ' is-active'}`} role="img" aria-label={heading === null ? `Qibla bearing ${bearingText} from true north. Compass reading unavailable.` : `Heading ${Math.round(heading) % 360} degrees. Qibla ${Math.round(rotation) % 360} degrees clockwise from the top of the phone.`}>
      <div className="qibla-phone-marker" aria-hidden="true"/>
      <div className="qibla-dial-face" style={{ transform: `rotate(${- (heading ?? 0)}deg)` }} aria-hidden="true">
        {Array.from({ length: 36 }, (_, index) => <i key={index} className={index % 9 === 0 ? 'major' : index % 3 === 0 ? 'medium' : ''} style={{ transform: `translateX(-50%) rotate(${index * 10}deg)` }}/>) }
        <span className="qibla-cardinal north">N</span><span className="qibla-cardinal east">E</span><span className="qibla-cardinal south">S</span><span className="qibla-cardinal west">W</span>
      </div>
      {heading !== null && <div className="qibla-direction-line" style={{ transform: `translateX(-50%) rotate(${rotation}deg)` }} aria-hidden="true"><span/></div>}
      <div className="qibla-center" aria-hidden="true">{heading === null ? <CompassIcon size={30}/> : <span className="qibla-center-dot"/>}</div>
    </div>
    <div className="qibla-readings"><div><span>Qibla bearing</span><strong>{bearingText}</strong><small>from true north</small></div><div><span>Device heading</span><strong>{heading === null ? '—' : `${Math.round(heading) % 360}°`}</strong><small>{heading === null ? (enabled ? 'Waiting for sensor' : 'Start compass') : 'sensor reading'}</small></div></div>
    <button type="button" className="qibla-toggle" onClick={() => enabled ? stop() : void start()}>{enabled ? <Square size={16}/> : <Navigation2 size={17}/>} {enabled ? 'Stop compass' : 'Start compass'}</button>
    {message && <p className="qibla-status" role="status">{message}</p>}
    <p className="qibla-note"><Info size={16}/><span>Hold your phone flat in portrait orientation, away from metal. The sensor may use magnetic north while the bearing uses true north, so declination and interference can cause error. Verify the direction independently.</span></p>
  </div>;
}
