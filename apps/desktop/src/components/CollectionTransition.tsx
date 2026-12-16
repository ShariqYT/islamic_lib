import { forwardRef, useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import { usePlayer } from '../stores/player';

type CollectionKind = 'album' | 'reciter' | 'playlist';

/** Shared background morphs between the chosen card and its detail hero. */
export function CollectionSurface({ kind, identity }: { kind: CollectionKind; identity: string }) {
  const reduced = useReducedMotion();
  const powerSaver = usePlayer((state) => state.powerMode === 'power-saver');
  return <motion.span aria-hidden="true" className="collection-morph-surface" layoutId={reduced || powerSaver ? undefined : `${kind}:${identity}`} transition={{ type: 'spring', stiffness: 260, damping: 29, mass: .9 }} />;
}

const CollectionView = forwardRef<HTMLDivElement, { children: ReactNode }>(function CollectionView({ children }, ref) {
  const present = useIsPresent();
  return <motion.div ref={ref} className="collection-transition-view" data-exiting={!present || undefined} aria-hidden={!present || undefined} inert={!present || undefined}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .22, ease: 'easeOut' }}>
    {children}
  </motion.div>;
});

/** Keeps outgoing content non-interactive while the collection morph completes. */
export function CollectionTransition({ kind, viewKey, children }: { kind: CollectionKind; viewKey: string; children: ReactNode }) {
  const reduced = useReducedMotion();
  const powerSaver = usePlayer((state) => state.powerMode === 'power-saver');
  const previousView = useRef(viewKey);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = previousView.current;
    previousView.current = viewKey;
    if (viewKey !== 'index' || !previous.startsWith('detail:')) return;
    const id = previous.slice('detail:'.length);
    const frame = requestAnimationFrame(() => {
      const card = [...(root.current?.querySelectorAll<HTMLButtonElement>('[data-collection-key]') ?? [])].find((element) => element.dataset.collectionKey === id && !element.closest('[inert]'));
      card?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [viewKey]);
  const content = reduced || powerSaver ? children : <AnimatePresence initial={false} mode="popLayout"><CollectionView key={viewKey}>{children}</CollectionView></AnimatePresence>;
  return <div className="collection-transition" ref={root}><LayoutGroup id={`collection-${kind}`}>{content}</LayoutGroup></div>;
}
