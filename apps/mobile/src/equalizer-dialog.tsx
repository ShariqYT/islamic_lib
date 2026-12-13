import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { EqualizerPanel } from './equalizer-panel';
import type { PlayerPreferences } from './player-preferences';
import { useDialogFocus } from './use-dialog-focus';

export function EqualizerDialog({ open, onClose, settings, onChange, disabled, note }: { open: boolean; onClose: () => void; settings: PlayerPreferences; onChange: (next: PlayerPreferences) => void; disabled: boolean; note: string }) {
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
  if (!open) return null;
  return createPortal(<div className="eq-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialogRef} className="eq-dialog" role="dialog" aria-modal="true" aria-labelledby="eq-dialog-title" tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } }}>
      <header className="eq-dialog-header"><div><p className="eyebrow">NOW PLAYING</p><h2 id="eq-dialog-title">Equalizer</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close equalizer"><X size={20}/></button></header>
      <div className="eq-dialog-body"><EqualizerPanel settings={settings} onChange={onChange} disabled={disabled} note={note}/></div>
    </section>
  </div>, document.body);
}
