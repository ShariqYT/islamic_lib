import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import { useDialogFocus } from './use-dialog-focus';
import { translate, useMobileLanguage } from './mobile-i18n';

export type ChoiceOption = { value: string; label: string; disabled?: boolean; group?: string; displayLabel?: string; arabic?: string; urdu?: string };
/** A themed picker with a scrollable, accessible phone sheet / tablet dialog. */
export function ChoiceField({ label, value, options, onChange }: { label: string; value: string; options: ChoiceOption[]; onChange: (value: string) => void }) {
  const reduced = Boolean(useReducedMotion()) || (typeof document !== 'undefined' && document.documentElement.dataset.power === 'power-saver');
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
    // The fading-out sheet must no longer behave as a modal after focus returns.
    if (!open && ref.current) { ref.current.inert = true; ref.current.setAttribute('aria-hidden', 'true'); ref.current.removeAttribute('role'); }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const selected = ref.current?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]:not(:disabled)') ?? ref.current?.querySelector<HTMLButtonElement>('[role="option"]:not(:disabled)');
    if (selected) setActiveValue(selected.value);
    selected?.focus({ preventScroll: true });
    selected?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);
  const selectedOption = options.find((option) => option.value === value);
  const display = translate(selectedOption?.displayLabel ?? selectedOption?.label ?? value, language);
  const groups = options.reduce<{ label?: string; options: ChoiceOption[] }[]>((result, option) => {
    const last = result[result.length - 1];
    if (!last || last.label !== option.group) result.push({ label: option.group, options: [option] });
    else last.options.push(option);
    return result;
  }, []);
  const renderOption = (option: ChoiceOption) => <button type="button" role="option" value={option.value} tabIndex={option.value === activeValue && !option.disabled ? 0 : -1} onFocus={() => setActiveValue(option.value)} aria-selected={option.value === value} disabled={option.disabled} className={option.value === value ? 'selected' : ''} key={option.value} onClick={() => { onChange(option.value); setOpen(false); }}><span className="choice-option-label">{translate(option.label, language)}</span>{(option.arabic || option.urdu) && <span className="choice-option-script" dir="rtl">{option.arabic && <span lang="ar">{option.arabic}</span>}{option.urdu && <small lang="ur">{option.urdu}</small>}</span>}{option.value === value && <Check size={18} aria-hidden="true"/>}</button>;
  const dialog = typeof document !== 'undefined' ? createPortal(<AnimatePresence>{open && <motion.div key="picker" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: reduced ? 0 : .2 }} className="choice-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><motion.section initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : 12 }} transition={{ duration: reduced ? 0 : .22 }} ref={ref} className="choice-dialog" role="dialog" aria-modal="true" aria-label={localizedLabel} tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); } }}><header><strong>{localizedLabel}</strong><button type="button" className="icon-button" aria-label="Close" onClick={() => setOpen(false)}><X size={18}/></button></header><div className="choice-options" role="listbox" aria-label={localizedLabel} onKeyDown={(event) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]:not(:disabled)'));
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : event.key === 'ArrowDown' ? (current + 1 + items.length) % items.length : (current - 1 + items.length) % items.length;
    items[index]?.focus();
  }}>{groups.map((group, index) => group.label ? <div role="group" aria-label={translate(group.label, language)} className="choice-group" key={`${group.label}-${index}`}><div className="choice-group-label" aria-hidden="true">{translate(group.label, language)}</div>{group.options.map(renderOption)}</div> : group.options.map(renderOption))}</div></motion.section></motion.div>}</AnimatePresence>, document.body) : null;
  return <div className="choice-field"><span className="choice-label">{localizedLabel}</span><button type="button" className="choice-trigger" aria-label={`${localizedLabel}: ${display}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><span>{display}</span><ChevronDown size={18} aria-hidden="true"/></button>{dialog}</div>;
}
