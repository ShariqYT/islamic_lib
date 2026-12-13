import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { EqualizerPanel } from './equalizer-panel';
import type { PlayerPreferences } from './player-preferences';
import { useDialogFocus } from './use-dialog-focus';

export function EqualizerDialog({ open, onClose, settings, onChange, disabled, note, powerSaver = false }: { open: boolean; onClose: () => void; settings: PlayerPreferences; onChange: (next: PlayerPreferences) => void; disabled: boolean; note: string; powerSaver?: boolean }) {
  const reduced = Boolean(useReducedMotion()) || powerSaver;
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const app = document.querySelector<HTMLElement>('.app');
    if (!app) return;
    const previous = app.inert;
    app.inert = true;
    return () => { app.inert = previous; };
  }, [open]);
  useDialogFocus(open, dialogRef);
  if (typeof document === 'undefined') return null;
  return createPortal(<AnimatePresence>{open && <motion.div key="equalizer" className="eq-dialog-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: reduced ? 0 : .16 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <motion.section ref={dialogRef} className="eq-dialog" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : 8 }} transition={{ duration: reduced ? 0 : .18, ease: 'easeOut' }} role="dialog" aria-modal="true" aria-labelledby="eq-dialog-title" tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } }}>
      <header className="eq-dialog-header"><div><p className="eyebrow">NOW PLAYING</p><h2 id="eq-dialog-title">Equalizer</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close equalizer"><X size={20}/></button></header>
      <div className="eq-dialog-body"><EqualizerPanel settings={settings} onChange={onChange} disabled={disabled} note={note}/></div>
    </motion.section>
  </motion.div>}</AnimatePresence>, document.body);
}
