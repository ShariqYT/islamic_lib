import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

/** Brief themed first-paint cover; it never waits on network requests. */
export function StartupSplash({ powerSaver }: { powerSaver: boolean }) {
  const [visible, setVisible] = useState(true);
  const reduced = useReducedMotion() || powerSaver;
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), reduced ? 40 : 360);
    return () => window.clearTimeout(timer);
  }, [reduced]);
  return <AnimatePresence>{visible && <motion.div className="mobile-startup" role="status" aria-label="IslamicLib is starting" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .45, ease: 'easeOut' }}>
    <motion.div className="mobile-startup-inner" initial={reduced ? false : { opacity: 0, y: 8, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: reduced ? 0 : .48, ease: 'easeOut' }}>
      <div className="mobile-startup-emblem" aria-hidden="true"><svg viewBox="0 0 96 96"><path d="M24 74V44C24 28 36 18 48 14C60 18 72 28 72 44V74H24Z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round"/><circle cx="48" cy="27" r="2.6" fill="currentColor"/><rect x="35" y="48" width="5" height="18" rx="2.5" fill="currentColor" opacity=".75"/><rect x="45.5" y="38" width="5" height="28" rx="2.5" fill="currentColor"/><rect x="56" y="44" width="5" height="22" rx="2.5" fill="currentColor" opacity=".85"/></svg></div>
      <strong>Islamic<span>Lib</span></strong><small>YOUR LISTENING ROOM</small><div className="mobile-startup-indicator" aria-hidden="true"><i/><i/><i/></div><p>Preparing your listening room…</p>
    </motion.div>
  </motion.div>}</AnimatePresence>;
}
