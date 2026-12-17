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
      <div className="mobile-startup-emblem" aria-hidden="true"><svg viewBox="0 0 512 512"><path d="M126 315v-66c0-73 52-113 130-164 78 51 130 91 130 164v66" fill="none" stroke="currentColor" strokeWidth="27" strokeLinejoin="round"/><path d="M111 337c59-9 106 8 145 56 39-48 86-65 145-56l-12 27c-55-5-98 15-133 58-35-43-78-63-133-58z" fill="currentColor"/><path d="M145 317c44 1 81 17 111 51 30-34 67-50 111-51M214 239v45M256 211v86M298 239v45" fill="none" stroke="currentColor" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
      <strong>Islamic<span>Lib</span></strong><small>YOUR LISTENING ROOM</small><div className="mobile-startup-indicator" aria-hidden="true"><i/><i/><i/></div><p>Preparing your listening room…</p>
    </motion.div>
  </motion.div>}</AnimatePresence>;
}
