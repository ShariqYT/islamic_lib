import { useEffect, useRef, useState } from 'react';
import { LyricsPanel } from './lyrics-panel';

// A locally generated tone, only mounted in the development preview; no catalog fixture.
function makePreviewAudio() {
  const rate = 16000, seconds = 20, samples = rate * seconds;
  const bytes = new ArrayBuffer(44 + samples * 2), view = new DataView(bytes);
  const text = (offset: number, value: string) => [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples * 2, true); text(8, 'WAVE'); text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i++) { const t = i / rate; const hz = [220, 247, 262, 294][Math.floor(t / 5)]; const fade = Math.min(1, (t % 5) * 2, (5 - t % 5) * 2); view.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * hz! * t) * 3200 * fade), true); }
  return new Blob([bytes], { type: 'audio/wav' });
}
const lyrics = { lines: [{ startMs: 0, text: 'A quiet moment to listen' }, { startMs: 5000, text: 'Let the words move with the sound' }, { startMs: 10000, text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' }, { startMs: 15000, text: 'A little peace in every line' }] };
export function LyricsPreview() {
  const [open, setOpen] = useState(false), [elapsed, setElapsed] = useState(0), [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState('');
  useEffect(() => { const objectUrl = URL.createObjectURL(makePreviewAudio()); setUrl(objectUrl); return () => URL.revokeObjectURL(objectUrl); }, []);
  return <section className="account-panel"><h2>Lyric highlighting preview</h2><p className="footnote">Preview only: a generated tone with sample timed text, not a vocal recording.</p><button className="text-button" onClick={() => { if (open) { audio.current?.pause(); setElapsed(0); setPlaying(false); } setOpen(!open); }}>{open ? 'Close preview' : 'Open preview'}</button>{open && <><audio ref={audio} src={url || undefined} controls onTimeUpdate={(event) => setElapsed(event.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}/><LyricsPanel catalogLyrics={lyrics} elapsed={elapsed} duration={20} playing={playing} powerMode="performance" onSeek={(seconds) => { if (audio.current) { audio.current.currentTime = seconds; setElapsed(seconds); } }} onRetry={() => {}}/></>}</section>;
}
