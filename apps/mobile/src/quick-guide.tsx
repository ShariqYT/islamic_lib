import { useEffect, useRef, useState } from 'react';
import { useDialogFocus } from './use-dialog-focus';
import { ArrowLeft, ArrowRight, BookOpen, Compass, Headphones, Library, MoonStar } from 'lucide-react';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

const guideSteps = [
  { title: 'Find something to listen to', text: 'Browse the IslamicLib catalog, open a recording, and save favorites to your account.', section: 'discover' as const, Icon: Compass },
  { title: 'Bring your own recordings', text: 'Import files or choose music folders. Build playlists, queue tracks, and save named queues on this device.', section: 'library' as const, Icon: Library },
  { title: 'Read and listen to Qur’an', text: 'Browse surahs, save verse bookmarks, follow a reading plan, and download full-surah audio for offline listening.', section: 'quran' as const, Icon: BookOpen },
  { title: 'Build a daily practice', text: 'Check prayer times, read supplications, count dhikr, and schedule reminders for Android notifications.', section: 'practice' as const, Icon: MoonStar },
  { title: 'Make the player yours', text: 'Open the full player for queue controls, lyrics, sleep timer, EQ, playback speed, visualizer, Cast and Android picture-in-picture.', section: null, Icon: Headphones },
];

export function QuickGuide({ open, onClose, onNavigate }: { open: boolean; onClose: () => void; onNavigate: (section: 'discover' | 'library' | 'quran' | 'practice') => void }) {
  const language = useMobileLanguage();
  const [step, setStep] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(open, dialogRef);
  useEffect(() => { if (open) setStep(0); }, [open]);
  if (!open) return null;
  const current = guideSteps[step]!;
  const Icon = current.Icon;
  return <LocalizedTree language={language}><div className="guide-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section ref={dialogRef} tabIndex={-1} className="guide-card" role="dialog" aria-modal="true" aria-labelledby="guide-title" aria-describedby="guide-description">
    <header><span className="guide-icon"><Icon size={22}/></span><span>GETTING STARTED · {step + 1} OF {guideSteps.length}</span><button className="text-button" onClick={onClose}>Close</button></header>
    <h2 id="guide-title">{current.title}</h2><p id="guide-description">{current.text}</p>
    <div className="guide-progress" aria-hidden="true">{guideSteps.map((item, index) => <i key={item.title} className={index === step ? 'active' : ''}/>)}</div>
    <footer><button className="text-button" disabled={step === 0} onClick={() => setStep((value) => value - 1)}><ArrowLeft size={16}/> Back</button>{current.section && <button className="text-button" onClick={() => { onNavigate(current.section!); onClose(); }}>Open section <ArrowRight size={16}/></button>}{step < guideSteps.length - 1 ? <button className="primary" onClick={() => setStep((value) => value + 1)}>Next <ArrowRight size={16}/></button> : <button className="primary" onClick={onClose}>Done</button>}</footer>
  </section></div></LocalizedTree>;
}
