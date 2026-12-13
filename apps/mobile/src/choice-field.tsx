import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import { useDialogFocus } from './use-dialog-focus';
import { translate, useMobileLanguage } from './mobile-i18n';

export type ChoiceOption = { value: string; label: string; disabled?: boolean };
/** A themed picker with a scrollable, accessible phone sheet / tablet dialog. */
export function ChoiceField({ label, value, options, onChange }: { label: string; value: string; options: ChoiceOption[]; onChange: (value: string) => void }) {
  const language = useMobileLanguage();
  const localizedLabel = translate(label, language);
  const [open, setOpen] = useState(false);
  const [activeValue, setActiveValue] = useState(value);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const app = document.querySelector<HTMLElement>('.app');
    if (!app) return;
    const previous = app.inert;
    app.inert = true;
    return () => { app.inert = previous; };
  }, [open]);
  useDialogFocus(open, ref);
  useEffect(() => {
    if (!open) return;
    const selected = ref.current?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]:not(:disabled)') ?? ref.current?.querySelector<HTMLButtonElement>('[role="option"]:not(:disabled)');
    if (selected) setActiveValue(selected.value);
    selected?.focus({ preventScroll: true });
    selected?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);
  const display = translate(options.find((option) => option.value === value)?.label ?? value, language);
  const dialog = open && typeof document !== 'undefined' ? createPortal(<div className="choice-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section ref={ref} className="choice-dialog" role="dialog" aria-modal="true" aria-label={localizedLabel} tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); } }}><header><strong>{localizedLabel}</strong><button type="button" className="icon-button" aria-label="Close" onClick={() => setOpen(false)}><X size={18}/></button></header><div className="choice-options" role="listbox" aria-label={localizedLabel} onKeyDown={(event) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]:not(:disabled)'));
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : event.key === 'ArrowDown' ? (current + 1 + items.length) % items.length : (current - 1 + items.length) % items.length;
    items[index]?.focus();
  }}>{options.map((option) => <button type="button" role="option" value={option.value} tabIndex={option.value === activeValue && !option.disabled ? 0 : -1} onFocus={() => setActiveValue(option.value)} aria-selected={option.value === value} disabled={option.disabled} className={option.value === value ? 'selected' : ''} key={option.value} onClick={() => { onChange(option.value); setOpen(false); }}><span>{translate(option.label, language)}</span>{option.value === value && <Check size={18} aria-hidden="true"/>}</button>)}</div></section></div>, document.body) : null;
  return <div className="choice-field"><span className="choice-label">{localizedLabel}</span><button type="button" className="choice-trigger" aria-label={`${localizedLabel}: ${display}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><span>{display}</span><ChevronDown size={18} aria-hidden="true"/></button>{dialog}</div>;
}
