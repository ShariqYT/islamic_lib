import { useLayoutEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

/** Animate meaningful numeric changes without announcing both visual frames. */
export function AnimatedNumber({ value, display }: { value: number; display?: string }) {
  const previous = useRef(value);
  const direction = value >= previous.current ? 1 : -1;
  const reduceMotion = useReducedMotion();
  const disabled = Boolean(reduceMotion) || (typeof document !== 'undefined' && document.documentElement?.dataset.power === 'power-saver');
  useLayoutEffect(() => { previous.current = value; }, [value]);
  const text = display ?? String(value);
  const variants = {
    enter: (d: number) => ({ y: d > 0 ? '85%' : '-85%', opacity: 0 }),
    center: { y: '0%', opacity: 1 },
    exit: (d: number) => ({ y: d > 0 ? '-85%' : '85%', opacity: 0 }),
  };
  return <span className="animated-number"><span className="animated-number-sr">{text}</span><span className="animated-number-stack" aria-hidden="true">{disabled ? <span>{text}</span> : <AnimatePresence initial={false} custom={direction}><motion.span key={text} custom={direction} variants={variants} initial="enter" animate="center" exit="exit" transition={{ duration: .23, ease: [0.22, 1, 0.36, 1] }}>{text}</motion.span></AnimatePresence>}</span></span>;
}
