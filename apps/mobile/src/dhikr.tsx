import { RecitationText } from './recitation-text';
import { dhikrUrdu } from './dhikr-urdu';
import { AnimatedNumber } from './animated-number';
import { ChoiceField } from './choice-field';
import { useEffect, useState } from 'react';
import { Check, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { dhikrPresets } from '../../desktop/src/services/worship';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
const KEY = 'islamiclib-mobile-dhikr-v1';
const targets = [33, 99, 100, 500, 1000];
type DhikrState = { presetId: string; target: number; counts: Record<string, number> };
export function readDhikr(): DhikrState {
  const defaults = { presetId: dhikrPresets[0]!.id, target: 33, counts: {} };
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!value || typeof value !== 'object') return defaults;
    const data = value as Partial<DhikrState>;
    const counts: Record<string, number> = {};
    if (data.counts && typeof data.counts === 'object') for (const preset of dhikrPresets) {
      const count = data.counts[preset.id];
      if (Number.isSafeInteger(count) && count! >= 0 && count! <= 1_000_000) counts[preset.id] = count!;
    }
    return { presetId: dhikrPresets.some((p) => p.id === data.presetId) ? data.presetId! : defaults.presetId, target: targets.includes(data.target!) ? data.target! : defaults.target, counts };
  } catch { return defaults; }
}
export function saveDhikr(value: DhikrState): boolean { try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; } }
export function DhikrCounter() {
  const [state, setState] = useState(readDhikr);
  const [saveError, setSaveError] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => { setSaveError(!saveDhikr(state)); }, [state]);
  const preset = dhikrPresets.find((item) => item.id === state.presetId) ?? dhikrPresets[0]!;
  const count = state.counts[preset.id] ?? 0;
  const changeCount = (change: number) => setState((old) => ({ ...old, counts: { ...old.counts, [preset.id]: Math.min(1_000_000, Math.max(0, (old.counts[preset.id] ?? 0) + change)) } }));
  const progress = count > 0 && count % state.target === 0 ? state.target : count % state.target;
  const progressPercent = progress / state.target * 100;
  return <LocalizedTree language={useMobileLanguage()}><section className="dhikr-mobile" aria-label="Dhikr counter">
    <div className="dhikr-selectors"><ChoiceField label="Remembrance" value={preset.id} options={dhikrPresets.map((item) => ({ value: item.id, label: item.transliteration, arabic: item.arabic, urdu: dhikrUrdu[item.id] }))} onChange={(value) => { const selected = dhikrPresets.find((item) => item.id === value); if (selected) { setConfirmReset(false); setState((old) => ({ ...old, presetId: selected.id, target: selected.target })); } }}/><ChoiceField label="Target" value={String(state.target)} options={targets.map((target) => ({ value: String(target), label: String(target) }))} onChange={(value) => setState((old) => ({ ...old, target: Number(value) }))}/></div>
    <div className="dhikr-phrase"><RecitationText arabic={preset.arabic} urdu={dhikrUrdu[preset.id]} roman={preset.transliteration} english={preset.meaning}/></div>
    <div className="dhikr-count-card"><div className="dhikr-count-heading"><div><p className="eyebrow">YOUR REMEMBRANCE</p><strong>Dhikr counter</strong></div><span><AnimatedNumber value={Math.floor(count / state.target)}/> rounds</span></div>
      <div className="dhikr-ring" style={{ background: `conic-gradient(var(--accent) ${progressPercent}%, var(--surface-3) 0)` }}><div className="dhikr-ring-inner"><span>COUNT</span><strong><AnimatedNumber value={count} display={count.toLocaleString()}/></strong><small>of {state.target} per round</small></div></div>
      <progress className="sr-only" max={state.target} value={progress} aria-label="Progress in current round"/>
      <div className="dhikr-counter-actions"><button type="button" className="dhikr-adjust" aria-label="Decrease dhikr count" disabled={count === 0} onClick={() => changeCount(-1)}><Minus size={22}/></button><button type="button" className="dhikr-tap" aria-label={`Count remembrance. Current count ${count}, target ${state.target} per round`} disabled={count >= 1_000_000} onClick={() => changeCount(1)}><Plus size={22}/><span>Tap to count</span></button><button type="button" className="dhikr-adjust" aria-label="Reset dhikr count" disabled={count === 0} onClick={() => setConfirmReset(true)}><RotateCcw size={20}/></button></div>
      {confirmReset && <div className="dhikr-confirm" role="group" aria-label="Confirm reset"><span>Reset this remembrance to zero?</span><button type="button" onClick={() => setConfirmReset(false)}><X size={16}/> Cancel</button><button type="button" onClick={() => { setState((old) => ({ ...old, counts: { ...old.counts, [preset.id]: 0 } })); setConfirmReset(false); }}><Check size={16}/> Reset</button></div>}
    </div>{saveError && <p role="alert">Could not save dhikr counts on this device.</p>}
  </section></LocalizedTree>;
}
