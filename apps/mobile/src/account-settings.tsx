import { audioTitle } from './audio-title';
import { Settings2, History, ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Artwork } from './artwork';
import type { DiscoveryTrack } from './discovery';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

type HistoryEntry = { _id: string; playedAt: string; track: DiscoveryTrack };
type Response = { weeklyDigest?: boolean; name?: string; pages?: number; items?: HistoryEntry[] };
const account = (action: string, page = 1, name?: string, weeklyDigest?: boolean) => invoke<Response>('account_settings', { action, page, name: name ?? null, weeklyDigest: weeklyDigest ?? null });
export function AccountSettings({ onPlay }: { onPlay: (track: DiscoveryTrack) => void }) {
  const [open, setOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [name, setName] = useState('');
  const [digest, setDigest] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    let active = true;
    void account('get-email').then((result) => { if (active) setDigest(result.weeklyDigest === true); }).catch(() => { if (active) setStatus('Could not load email preferences.'); });
    return () => { active = false; };
  }, [open]);
  useEffect(() => {
    if (!historyOpen) return;
    let active = true; setHistoryLoading(true); setHistoryError('');
    void account('history', page).then((result) => { if (!active) return; if (!Array.isArray(result.items)) throw Error(); setHistory(result.items); setPages(Math.max(1, result.pages || 1)); }).catch(() => { if (active) setHistoryError('Could not load listening history.'); }).finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [historyOpen, page, attempt]);
  async function update(action: 'profile' | 'set-email', value: string | boolean) {
    setBusy(true); setStatus('');
    try { const result = await account(action, 1, typeof value === 'string' ? value : undefined, typeof value === 'boolean' ? value : undefined); if (action === 'set-email') setDigest(result.weeklyDigest === true); else setName(''); setStatus('Account updated.'); }
    catch { setStatus('Could not update your account.'); }
    finally { setBusy(false); }
  }
  return <LocalizedTree language={useMobileLanguage()}><><section><button className="wide-action" onClick={() => setOpen(!open)} aria-expanded={open}><Settings2 size={18} aria-hidden="true"/><span>Account settings<small>Profile and email preferences</small></span><ChevronDown className="account-chevron" size={18}/></button>{open && <><form className="search" onSubmit={(event) => { event.preventDefault(); if (name.trim().length >= 2) void update('profile', name); }}><input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} aria-label="New display name" placeholder="New display name" required/><button disabled={busy}>Save name</button></form>{digest !== null && <label className="follow-imam"><input type="checkbox" checked={digest} disabled={busy} onChange={(event) => void update('set-email', event.target.checked)}/> Receive weekly email digest</label>}{status && <p role="status">{status}</p>}</>}</section><section><button className="wide-action" onClick={() => setHistoryOpen(!historyOpen)} aria-expanded={historyOpen}><History size={18} aria-hidden="true"/><span>Account listening history<small>History saved to your IslamicLib account</small></span><ChevronDown className="account-chevron" size={18}/></button>{historyOpen && <>{historyLoading && <p role="status">Loading history…</p>}{historyError && <p role="alert">{historyError} <button className="text-button" onClick={() => setAttempt((value) => value + 1)}>Retry</button></p>}{!historyLoading && !historyError && !history.length && <p className="footnote">No history on this page.</p>}{history.map(({ _id, playedAt, track }) => <article className="track" key={_id}><Artwork url={track.artworkUrl}/><span className="track-text"><strong>{audioTitle(track.title)}</strong><small>{track.primaryArtist?.name || 'IslamicLib'} · {new Date(playedAt).toLocaleDateString()}</small></span><button className="text-button" onClick={() => onPlay(track)}>Play</button></article>)}{(pages > 1 || page > 1) && <div className="discovery-tabs"><button className="text-button" disabled={page <= 1 || historyLoading} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="text-button" disabled={page >= pages || historyLoading} onClick={() => setPage(page + 1)}>Next</button></div>}</>}</section></></LocalizedTree>;
}
