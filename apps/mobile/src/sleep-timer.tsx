import { useEffect, useState } from 'react';
import { sleepTimerNative } from './native-player';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
export function SleepTimer() {
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; void sleepTimerNative(-1).then((result) => { if (active) setRemaining(result.remainingMs); }).catch(() => { if (active) setError('Sleep timer unavailable.'); }); return () => { active = false; }; }, []);
  async function set(minutes: number) {
    setBusy(true); setError('');
    try { const result = await sleepTimerNative(minutes * 60_000); setRemaining(result.remainingMs); }
    catch { setError('Could not set the sleep timer.'); }
    finally { setBusy(false); }
  }
  return <LocalizedTree language={useMobileLanguage()}><div className="sleep-timer"><strong>Sleep timer</strong><p className="footnote">{remaining > 0 ? `Set for approximately ${Math.ceil(remaining / 60_000)} minutes.` : 'Off'} The Android player pauses when the timer expires.</p><div className="discovery-tabs">{[15, 30, 60, 90].map((minutes) => <button className="text-button" disabled={busy} key={minutes} onClick={() => void set(minutes)}>{minutes} min</button>)}<button className="text-button" disabled={busy} onClick={() => void set(0)}>Off</button></div>{error && <p role="alert">{error}</p>}</div></LocalizedTree>;
}
