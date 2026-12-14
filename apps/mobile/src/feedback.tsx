import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUp, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useDialogFocus } from './use-dialog-focus';

type Tone = 'success' | 'error' | 'info';
type Request = { message: string; initial?: string; resolve: (value: string | null) => void };
export function notify(message: string, tone: Tone = 'success') { window.dispatchEvent(new CustomEvent('islamiclib-feedback', { detail: { message, tone } })); }
function request(message: string, initial?: string): Promise<string | null> {
  return new Promise((resolve) => {
    const event = new CustomEvent<Request>('islamiclib-dialog', { cancelable: true, detail: { message, initial, resolve } });
    if (window.dispatchEvent(event)) resolve(null);
  });
}
export async function confirmAction(message: string): Promise<boolean> { return (await request(message)) === 'confirm'; }
export function promptAction(message: string, initial: string): Promise<string | null> { return request(message, initial); }

export function FeedbackHost({ hasPlayer, expanded }: { hasPlayer: boolean; expanded: boolean }) {
  const [toast, setToast] = useState<{ message: string; tone: Tone; id: number } | null>(null);
  const toastId = useRef(0);
  const reduced = Boolean(useReducedMotion()) || (typeof document !== 'undefined' && document.documentElement.dataset.power === 'power-saver');
  const [dialog, setDialog] = useState<Request | null>(null);
  const [input, setInput] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const target = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const pending = useRef<Request | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useDialogFocus(Boolean(dialog), dialogRef);
  const finish = useCallback((value: string | null) => { const current = pending.current; pending.current = null; setDialog(null); current?.resolve(value); }, []);
  useEffect(() => {
    const onToast = (event: Event) => { const data = (event as CustomEvent<{ message: string; tone: Tone }>).detail; if (!data?.message) return; if (timer.current) clearTimeout(timer.current); setToast({ ...data, id: ++toastId.current }); timer.current = setTimeout(() => setToast(null), 4500); };
    const onDialog = (event: Event) => { const next = (event as CustomEvent<Request>).detail; event.preventDefault(); pending.current?.resolve(null); pending.current = next; setInput(next.initial ?? ''); setDialog(next); };
    const onScroll = (event: Event) => {
      const el = event.target instanceof HTMLElement && event.target !== document.documentElement && event.target !== document.body ? event.target : null;
      if (el && (el.scrollHeight <= el.clientHeight || !el.isConnected)) return;
      target.current = el;
      setScrolled((el ? el.scrollTop : window.scrollY) > 500);
    };
    window.addEventListener('islamiclib-feedback', onToast); window.addEventListener('islamiclib-dialog', onDialog); window.addEventListener('scroll', onScroll, true);
    return () => { window.removeEventListener('islamiclib-feedback', onToast); window.removeEventListener('islamiclib-dialog', onDialog); window.removeEventListener('scroll', onScroll, true); if (timer.current) clearTimeout(timer.current); pending.current?.resolve(null); pending.current = null; };
  }, []);
  useEffect(() => {
    if (!dialog) return;
    const back = (event: Event) => { event.preventDefault(); finish(null); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(null); } };
    window.addEventListener('islamiclib-back', back); window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('islamiclib-back', back); window.removeEventListener('keydown', key, true); };
  }, [dialog, finish]);
  return <>
    <AnimatePresence mode="wait">{toast && <motion.div key={toast.id} className={`app-toast app-toast-${toast.tone}${expanded ? ' is-expanded' : ''}`} role={toast.tone === 'error' ? 'alert' : 'status'} initial={reduced ? false : { opacity: 0, y: -10, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: reduced ? 0 : -8, x: '-50%', pointerEvents: 'none' }} transition={{ duration: reduced ? 0 : .22 }}>{toast.tone === 'error' ? <AlertCircle size={19}/> : <CheckCircle2 size={19}/>}<span>{toast.message}</span><button aria-label="Dismiss message" onClick={() => setToast(null)}><X size={17}/></button></motion.div>}</AnimatePresence>
    <AnimatePresence>{scrolled && !dialog && <motion.button initial={reduced ? false : { opacity: 0, y: 10, scale: .92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: reduced ? 0 : 8, scale: reduced ? 1 : .92, pointerEvents: 'none' }} transition={{ duration: reduced ? 0 : .2 }} className={`scroll-top${hasPlayer ? ' has-player' : ''}${expanded ? ' is-expanded' : ''}`} aria-label="Go to top" title="Go to top" onClick={() => { const behavior = reduced ? 'instant' : 'smooth'; if (target.current?.isConnected) target.current.scrollTo({ top: 0, behavior }); else window.scrollTo({ top: 0, behavior }); }}><ArrowUp size={20}/></motion.button>}</AnimatePresence>
    {dialog && <div className="feedback-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) finish(null); }}><section data-feedback-dialog ref={dialogRef} className="feedback-dialog" role="dialog" aria-modal="true" aria-labelledby="feedback-dialog-title" tabIndex={-1}><h2 id="feedback-dialog-title">{dialog.initial !== undefined ? 'Edit name' : 'Please confirm'}</h2><p>{dialog.message}</p>{dialog.initial !== undefined && <input aria-label={dialog.message} value={input} maxLength={80} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') finish(input); }}/>}<div className="feedback-dialog-actions"><button onClick={() => finish(null)}>Cancel</button><button className="feedback-confirm" onClick={() => finish(dialog.initial !== undefined ? input : 'confirm')}>{dialog.initial !== undefined ? 'Save' : 'Confirm'}</button></div></section></div>}
  </>;
}
