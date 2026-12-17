import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, BookOpen, Cloud, Heart, LifeBuoy, ShieldCheck, UserRound } from 'lucide-react';
import { useDialogFocus } from './use-dialog-focus';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

export const WELCOME_KEY = 'islamiclib-mobile-welcome-complete-v1';
export function shouldShowWelcome(storage: Pick<Storage, 'getItem'>): boolean {
  try { return storage.getItem(WELCOME_KEY) !== '1' && storage.getItem('islamiclib-mobile-guide-complete-v1') !== '1'; } catch { return true; }
}
export function Welcome({ open, onSkip, onTour, onLogin, onSupport }: { open: boolean; onSkip: () => void; onTour: () => void; onLogin: () => void; onSupport: () => void }) {
  const language = useMobileLanguage();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const app = document.querySelector<HTMLElement>('.app');
    if (!app) return;
    const previous = app.inert; app.inert = true;
    return () => { app.inert = previous; };
  }, [open]);
  useDialogFocus(open, ref);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(<LocalizedTree language={language}><div className="welcome-backdrop"><section ref={ref} tabIndex={-1} className="welcome-card" role="dialog" aria-modal="true" aria-labelledby="welcome-title" onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onSkip(); } }}>
    <header className="welcome-header"><span className="welcome-brand">Islamic<span>Lib</span></span><button type="button" className="welcome-support" onClick={onSupport}><LifeBuoy size={18}/> Support</button></header>
    <div className="welcome-body"><span className="welcome-icon"><BookOpen size={27}/></span><p className="eyebrow">WELCOME TO ISLAMICLIB</p><h1 id="welcome-title">A thoughtful space for listening and reflection.</h1><p>Discover recordings, read the Qur’an, and make space for worship. Bring your own audio and keep it on this device.</p>
      <div className="welcome-benefits"><h2>More with an account</h2><p><Heart size={18}/> Save favorites and playlists to your account.</p><p><Cloud size={18}/> Keep your account collections and listening history in sync.</p><p><ShieldCheck size={18}/> Sign in is optional. Permissions are requested only when you use a feature that needs them.</p></div>
      <div className="welcome-actions"><button type="button" className="primary" onClick={onTour}><BookOpen size={18}/> Take a guided tour <ArrowRight size={18}/></button><button type="button" className="welcome-login" onClick={onLogin}><UserRound size={18}/> Already have an account? Log in</button><button type="button" className="text-button welcome-skip" onClick={onSkip}>Skip for now</button></div>
    </div></section></div></LocalizedTree>, document.body);
}
