import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Compass, X } from 'lucide-react';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
import { useDialogFocus } from './use-dialog-focus';

type Section = 'home' | 'discover' | 'library' | 'quran' | 'practice';
const guideSteps: { id: string; title: string; text: string; section?: Section; selector: string }[] = [
  { id: 'navigation', title: 'Everything in its place', text: 'Use the navigation to move between your listening room, catalog, Qur’an, daily practice and library.', section: 'home', selector: '[data-tour="navigation"]' },
  { id: 'discover', title: 'Find something to listen to', text: 'Search the IslamicLib catalog, explore recordings and save favorites to your account.', section: 'discover', selector: '[data-tour="catalog-search"]' },
  { id: 'library', title: 'Bring your own recordings', text: 'Add audio from your device, choose folders, build playlists and manage your queue.', section: 'library', selector: '[data-tour="add-audio"]' },
  { id: 'quran', title: 'Read and listen to Qur’an', text: 'Browse surahs, save verse bookmarks, follow a reading plan and download recitations for offline listening.', section: 'quran', selector: '[data-tour="nav-quran"]' },
  { id: 'practice', title: 'Build a daily practice', text: 'Choose a city or use your location for prayer times. Find the Qibla compass, dhikr counter and reminders here too.', section: 'practice', selector: '[data-tour="location"]' },
  { id: 'support', title: 'Help whenever you need it', text: 'Report a problem or contact support here. You can replay this tour any time from Settings.', selector: '[data-tour="support"]' },
];
type Rect = { top: number; left: number; width: number; height: number; bottom: number; right: number };
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

export function QuickGuide({ open, onClose, onNavigate }: { open: boolean; onClose: () => void; onNavigate: (section: Section) => void }) {
  const language = useMobileLanguage();
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardSize, setCardSize] = useState({ width: 340, height: 220 });
  const dialogRef = useRef<HTMLElement>(null);
  const navigateRef = useRef(onNavigate); navigateRef.current = onNavigate;
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const current = guideSteps[step]!;
  useEffect(() => {
    if (!open) return;
    const app = document.querySelector<HTMLElement>('.app');
    if (!app) return;
    const previous = app.inert; app.inert = true;
    return () => { app.inert = previous; };
  }, [open]);
  useDialogFocus(open, dialogRef);
  useEffect(() => { if (open) setStep(0); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeRef.current(); }
      else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); event.stopPropagation(); setStep((value) => clamp(value + (event.key === 'ArrowRight' ? 1 : -1), 0, guideSteps.length - 1)); }
      else if (event.key !== 'Tab' && event.key !== 'Enter' && event.key !== ' ') event.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    setRect(null);
    if (current.section) navigateRef.current(current.section);
    let frame = 0;
    let scrolled = false;
    const measure = () => {
      const target = document.querySelector<HTMLElement>(current.selector);
      if (!target || !target.isConnected || target.getClientRects().length === 0) { setRect(null); return; }
      if (!scrolled) { scrolled = true; target.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'instant' }); }
      const r = target.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, right: r.right });
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    // Allow the destination page and its scroll restoration to render before finding the anchor.
    const timer = window.setTimeout(schedule, 120);
    const observer = new MutationObserver(schedule); observer.observe(document.querySelector('.app') ?? document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule); document.addEventListener('scroll', schedule, true);
    return () => { window.clearTimeout(timer); cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('resize', schedule); document.removeEventListener('scroll', schedule, true); };
  }, [open, current]);
  useEffect(() => { if (open) dialogRef.current?.focus({ preventScroll: true }); }, [open, step]);
  useLayoutEffect(() => {
    if (!open || !dialogRef.current) return;
    const node = dialogRef.current;
    const measure = () => setCardSize({ width: node.offsetWidth || 340, height: node.offsetHeight || 220 });
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(node); return () => observer?.disconnect();
  }, [open, step]);
  if (!open || typeof document === 'undefined') return null;
  const width = Math.min(cardSize.width, window.innerWidth - 24);
  const height = Math.min(cardSize.height, window.innerHeight - 24);
  const pad = 12, gap = 16;
  const below = !rect || rect.bottom + gap + height <= window.innerHeight - pad;
  const top = rect ? clamp(below ? rect.bottom + gap : rect.top - gap - height, pad, window.innerHeight - height - pad) : clamp((window.innerHeight - height) / 2, pad, window.innerHeight - height - pad);
  const left = rect ? clamp(rect.left + rect.width / 2 - width / 2, pad, window.innerWidth - width - pad) : clamp((window.innerWidth - width) / 2, pad, window.innerWidth - width - pad);
  return createPortal(<LocalizedTree language={language}><div className="mobile-tour-root">
    <div className={`mobile-tour-blocker${rect ? '' : ' no-anchor'}`} aria-hidden="true"/>
    {rect && <div className="mobile-tour-spotlight" aria-hidden="true" style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}/>}
    <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Guided tour, step ${step + 1} of ${guideSteps.length}: ${current.title}`} className="mobile-tour-card" style={{ top, left }}>
      <header><span className="mobile-tour-badge"><Compass size={16}/> Guided tour</span><span className="mobile-tour-count">{step + 1} / {guideSteps.length}</span><button type="button" className="icon-button" aria-label="End the tour" onClick={onClose}><X size={18}/></button></header>
      <h2>{current.title}</h2><p>{current.text}</p>
      <div className="mobile-tour-dots" aria-hidden="true">{guideSteps.map((item, index) => <i key={item.id} className={index === step ? 'active' : ''}/>)}</div>
      <footer><button type="button" className="text-button" onClick={onClose}>Skip tour</button><div>{step > 0 && <button type="button" className="mobile-tour-back" onClick={() => setStep((value) => value - 1)}><ArrowLeft size={16}/> Back</button>}{step < guideSteps.length - 1 ? <button type="button" className="primary" onClick={() => setStep((value) => value + 1)}>Next <ArrowRight size={16}/></button> : <button type="button" className="primary" onClick={onClose}>Done</button>}</div></footer>
    </section>
  </div></LocalizedTree>, document.body);
}
