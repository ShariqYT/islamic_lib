import { RecitationText } from './recitation-text';
import { dhikrUrdu } from './dhikr-urdu';
import { AnimatedNumber } from './animated-number';
import { ChoiceField } from './choice-field';
import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { dhikrPresets } from '../../desktop/src/services/worship';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
const KEY = 'islamiclib-mobile-dhikr-v1';
const targets = [33, 99, 100, 500, 1000];
type DhikrState = { presetId: string; target: number; counts: Record<string, number>; completed: string[] };
const firstPreset = dhikrPresets[0]!;
const freshState = (): DhikrState => ({ presetId: firstPreset.id, target: firstPreset.target, counts: {}, completed: [] });
function nextUnfinished(completed: string[], after: string): string | undefined {
  const start = dhikrPresets.findIndex((preset) => preset.id === after);
  for (let offset = 1; offset <= dhikrPresets.length; offset++) {
    const candidate = dhikrPresets[(Math.max(start, 0) + offset) % dhikrPresets.length]!;
    if (!completed.includes(candidate.id)) return candidate.id;
  }
  return undefined;
}
export function readDhikr(): DhikrState {
  const defaults = freshState();
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!value || typeof value !== 'object') return defaults;
    const data = value as Partial<DhikrState>;
    const target = targets.includes(data.target!) ? data.target! : defaults.target;
    const counts: Record<string, number> = {};
    if (data.counts && typeof data.counts === 'object') for (const preset of dhikrPresets) {
      const count = data.counts[preset.id];
      if (Number.isSafeInteger(count) && count! >= 0 && count! <= 1_000_000) counts[preset.id] = count!;
    }
    // For legacy counters, recognize previously reached targets without discarding historical counts.
    const completed = Array.isArray(data.completed)
      ? dhikrPresets.filter((preset) => data.completed!.includes(preset.id)).map((preset) => preset.id)
      : dhikrPresets.filter((preset) => (counts[preset.id] ?? 0) >= target).map((preset) => preset.id);
    const selected = dhikrPresets.some((preset) => preset.id === data.presetId) ? data.presetId! : defaults.presetId;
    const presetId = completed.includes(selected) ? nextUnfinished(completed, selected) ?? selected : selected;
    return { presetId, target, counts, completed };
  } catch { return defaults; }
}
export function saveDhikr(value: DhikrState): boolean { try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; } }
export function DhikrCounter() {
  const [state, setState] = useState(readDhikr);
  const [saveError, setSaveError] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => { setSaveError(!saveDhikr(state)); }, [state]);
  const preset = dhikrPresets.find((item) => item.id === state.presetId) ?? dhikrPresets[0]!;
  const completedAll = state.completed.length === dhikrPresets.length;
  const count = Math.min(state.counts[preset.id] ?? 0, state.target);
  const changeCount = (change: number) => setState((old) => {
    if (old.completed.includes(old.presetId)) return old;
    const count = Math.max(0, Math.min(old.target, (old.counts[old.presetId] ?? 0) + change));
    const counts = { ...old.counts, [old.presetId]: count };
    if (count < old.target) return { ...old, counts };
    const completed = [...old.completed, old.presetId];
    return { ...old, counts, completed, presetId: nextUnfinished(completed, old.presetId) ?? old.presetId };
  });
  const changeTarget = (target: number) => {
    setConfirmReset(false);
    setState((old) => {
      const completed = dhikrPresets.filter((item) => old.completed.includes(item.id) || (old.counts[item.id] ?? 0) >= target).map((item) => item.id);
      const presetId = completed.includes(old.presetId) ? nextUnfinished(completed, old.presetId) ?? old.presetId : old.presetId;
      return { ...old, target, completed, presetId };
    });
  };
  const progressPercent = count / state.target * 100;
  return <LocalizedTree language={useMobileLanguage()}><section className="dhikr-mobile" aria-label="Dhikr counter">
    <div className="dhikr-selectors"><ChoiceField label="Remembrance" value={preset.id} options={dhikrPresets.map((item) => ({ value: item.id, arabic: item.arabic, urdu: dhikrUrdu[item.id], disabled: state.completed.includes(item.id), label: `${item.transliteration}${state.completed.includes(item.id) ? ' · Completed' : ''}` }))} onChange={(value) => { if (!state.completed.includes(value)) { setConfirmReset(false); setState((old) => ({ ...old, presetId: value })); } }}/><ChoiceField label="Target" value={String(state.target)} options={targets.map((target) => ({ value: String(target), label: String(target) }))} onChange={(value) => changeTarget(Number(value))}/></div>
    {!completedAll && <p className="dhikr-cycle-hint" role="status">{state.completed.length > 0 ? `${state.completed.length} of ${dhikrPresets.length} complete · ` : ''}Target applies to each remembrance.</p>}
    <div className="dhikr-phrase"><RecitationText arabic={preset.arabic} urdu={dhikrUrdu[preset.id]} roman={preset.transliteration} english={preset.meaning}/></div>
    {completedAll ? <section className="dhikr-complete" role="status"><span className="dhikr-complete-icon"><CheckCircle2 size={30}/></span><p className="eyebrow">ALL REMEMBRANCES COMPLETE</p><h3>Well done</h3><p>You completed all {dhikrPresets.length} remembrances. Take a moment to reflect.</p><button type="button" onClick={() => { setState((old) => ({ ...freshState(), target: old.target })); setConfirmReset(false); }}><RotateCcw size={17}/> Start a new round</button></section> : <div className="dhikr-count-card"><div className="dhikr-count-heading"><div><p className="eyebrow">YOUR REMEMBRANCE</p><strong>Dhikr counter</strong></div><span><AnimatedNumber value={state.completed.length}/> / {dhikrPresets.length} complete</span></div>
      <div className="dhikr-ring" style={{ background: `conic-gradient(var(--accent) ${progressPercent}%, var(--surface-3) 0)` }}><div className="dhikr-ring-inner"><span>COUNT</span><strong><AnimatedNumber value={count} display={count.toLocaleString()}/></strong><small>of {state.target}</small></div></div>
      <progress className="sr-only" max={state.target} value={count} aria-label="Progress in current remembrance"/>
      <div className="dhikr-counter-actions"><button type="button" className="dhikr-adjust" aria-label="Decrease dhikr count" disabled={count === 0} onClick={() => changeCount(-1)}><Minus size={22}/></button><button type="button" className="dhikr-tap" aria-label={`Count remembrance. Current count ${count}, target ${state.target}`} disabled={count >= state.target} onClick={() => { setConfirmReset(false); changeCount(1); }}><Plus size={22}/><span>Tap to count</span></button><button type="button" className="dhikr-adjust" aria-label="Reset dhikr count" disabled={count === 0} onClick={() => setConfirmReset(true)}><RotateCcw size={20}/></button></div>
      {confirmReset && <div className="dhikr-confirm" role="group" aria-label="Confirm reset"><span>Reset this remembrance to zero?</span><button type="button" onClick={() => setConfirmReset(false)}><X size={16}/> Cancel</button><button type="button" onClick={() => { setState((old) => ({ ...old, counts: { ...old.counts, [preset.id]: 0 } })); setConfirmReset(false); }}><Check size={16}/> Reset</button></div>}
    </div>}{saveError && <p role="alert">Could not save dhikr counts on this device.</p>}
  </section></LocalizedTree>;
}
