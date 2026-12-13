import { useRef } from 'react';
import { Keyboard } from 'lucide-react';
import { useDialogFocus } from './use-dialog-focus';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

const shortcuts = [
  ['Space', 'Play or pause'], ['Left or Right arrow', 'Seek 5 seconds'], ['Shift + Left or Right arrow', 'Previous or next recording'], ['Up or Down arrow', 'Adjust volume'], ['M', 'Mute or restore volume'], ['S / R', 'Shuffle / repeat mode'], ['F', 'Toggle favorite for the current local recording'], ['E', 'Open or close the equalizer'], ['Q', 'Open the queue'], ['P', 'Enter Android picture-in-picture'], ['Z', 'Open Zen mode'], ['?', 'Show this guide'], ['Control or Command + K', 'Search pages and recordings'],
];
export function ShortcutGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const language = useMobileLanguage();
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(open, dialogRef);
  if (!open) return null;
  return <LocalizedTree language={language}><div className="guide-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section ref={dialogRef} tabIndex={-1} className="guide-card shortcut-guide" role="dialog" aria-modal="true" aria-labelledby="shortcut-title">
    <header><span className="guide-icon"><Keyboard size={22}/></span><span>HARDWARE KEYBOARD</span><button className="text-button" onClick={onClose}>Close</button></header>
    <h2 id="shortcut-title">Keyboard shortcuts</h2><p>Connect a keyboard to use these controls. Shortcuts are ignored while you type in a field.</p>
    <div className="shortcut-list">{shortcuts.map(([key, description]) => <div key={key}><kbd>{key}</kbd><span>{description}</span></div>)}</div>
    <footer><button className="primary" onClick={onClose}>Done</button></footer>
  </section></div></LocalizedTree>;
}
