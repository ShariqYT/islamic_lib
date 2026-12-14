import { ChoiceField } from './choice-field';
import { MessageSquareText, Send } from 'lucide-react';
import { useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

const feedbackKinds = [
  ['QURAN_TEXT', 'Qur’an text'], ['QURAN_TRANSLATION', 'Qur’an translation'], ['TAFSIR', 'Tafsir'],
  ['NASHEED_LYRICS', 'Nasheed lyrics'], ['NASHEED_DETAILS', 'Recording details'], ['AUDIO', 'Audio'],
  ['REMINDERS', 'Reminders & prayer times'], ['SITE', 'App & website'], ['OTHER', 'Other'],
] as const;

export function SupportPanel() {
  const nativeAvailable = isTauri();
  const [kind, setKind] = useState<(typeof feedbackKinds)[number][0]>('OTHER');
  const [message, setMessage] = useState('');
  const [replyEmail, setReplyEmail] = useState('');
  /* Copyright reports are opened from a recording's options. */
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function sendFeedback(event: React.FormEvent) {
    event.preventDefault();
    if (!nativeAvailable) { setError('Feedback can only be sent from the installed app. This browser preview cannot submit it.'); return; }
    setBusy(true); setError(''); setStatus('');
    try {
      await invoke('send_feedback', { kind, message, email: replyEmail.trim() || null });
      setMessage(''); setStatus('Thank you. Your feedback was sent to IslamicLib.');
    } catch (reason) { const detail = String(reason).replace(/^Error: /, ''); setError(/(?:TypeError|__TAURI|reading ['\"]invoke)/i.test(detail) ? 'Unable to send feedback from this environment. Please try again in the installed app.' : detail); }
    finally { setBusy(false); }
  }

  return <LocalizedTree language={useMobileLanguage()}><div className="support-panel">
    <section className="account-panel support-feedback">
      <div className="support-feedback-heading"><span><MessageSquareText size={21}/></span><div><p className="eyebrow">WE'RE LISTENING</p><h2>Share feedback</h2></div></div>
      <p className="footnote">Report a Qur’an text issue, incorrect lyrics, an audio problem, or send a suggestion.</p>
      <form className="account-form" onSubmit={(event) => void sendFeedback(event)}>
        {!nativeAvailable && <p className="support-preview-notice" role="note">Feedback cannot be sent from this browser preview. Use the installed Android app to submit it.</p>}
        <ChoiceField label="Category" value={kind} options={feedbackKinds.map(([value, label]) => ({ value, label }))} onChange={(value) => setKind(value as typeof kind)}/>
        <label>Message<textarea required minLength={10} maxLength={2000} rows={5} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Tell us what happened (at least 10 characters)"/><span className="support-message-hint"><span>Please include details that can help us understand.</span><span>{message.length} / 2000</span></span></label>
        <label>Email for a reply (optional)<input type="email" maxLength={254} value={replyEmail} onChange={(event) => setReplyEmail(event.target.value)} placeholder="you@example.com"/></label>
        <button className="primary support-submit" type="submit" disabled={!nativeAvailable || busy || message.trim().length < 10}><Send size={16}/> {busy ? 'Sending…' : 'Send feedback'}</button>
      </form>
    </section>
    {status && <p role="status" className="player-notice">{status}</p>}{error && <p role="alert" className="player-notice">{error}</p>}
  </div></LocalizedTree>;
}

export function CopyrightReport({ trackId, title, onClose }: { trackId: string; title: string; onClose: () => void }) {
  const [claimantName, setClaimantName] = useState('');
  const [claimantEmail, setClaimantEmail] = useState('');
  const [workDescription, setWorkDescription] = useState('');
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  async function sendCopyrightReport(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setStatus('');
    try { await invoke('send_copyright_report', { trackId, claimantName, claimantEmail, workDescription }); setWorkDescription(''); setAuthorized(false); setStatus('Report received. The team may contact you about supporting evidence.'); }
    catch (reason) { setError(String(reason).replace(/^Error: /, '')); }
    finally { setBusy(false); }
  }
  return <div className="track-options-backdrop" onClick={onClose}><div className="track-options-dialog" role="dialog" aria-modal="true" aria-label="Copyright report" onClick={(event) => event.stopPropagation()}><button type="button" className="text-button" onClick={onClose}>Close</button><p className="footnote">Recording: {title}</p>
    <section className="account-panel">
      <h2>Copyright report</h2>
      <p className="footnote">For rights holders reporting a recording published on IslamicLib.</p>
      <form className="account-form" onSubmit={(event) => void sendCopyrightReport(event)}>
        <label>Recording ID<input value={trackId} readOnly/></label>
        <label>Your name<input required minLength={2} maxLength={160} value={claimantName} onChange={(event) => setClaimantName(event.target.value)} autoComplete="name"/></label>
        <label>Your email<input required type="email" maxLength={254} value={claimantEmail} onChange={(event) => setClaimantEmail(event.target.value)} autoComplete="email"/></label>
        <label>Describe the work and your claim<textarea required minLength={20} maxLength={4000} rows={4} value={workDescription} onChange={(event) => setWorkDescription(event.target.value)}/></label>
        <label className="follow-imam"><input type="checkbox" required checked={authorized} onChange={(event) => setAuthorized(event.target.checked)}/> I confirm that I hold the rights or am authorized to submit this report.</label>
        <button className="primary" type="submit" disabled={busy || !authorized || workDescription.trim().length < 20}>Send report</button>
      </form>
    </section>
{status && <p role="status">{status}</p>}{error && <p role="alert">{error}</p>}</div></div>;
}
