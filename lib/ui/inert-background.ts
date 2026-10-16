/** Anything that carries the `inert` IDL property (every HTMLElement does). */
export type InertCapable = { inert: boolean };

/**
 * Makes background nodes `inert` while a modal surface (the now-playing sheet, for one) owns the
 * screen, and returns the function that releases them.
 *
 * Only nodes that were interactive when the lock was taken are ever written to, and only those are
 * written back. That matters for surfaces React controls too: the player's mini bar renders
 * `inert={hidden}`, and React applies it in the very commit that opens the sheet — before this runs.
 * Reading the bar's state at lock time and restoring it at release time therefore writes `inert`
 * back *after* React removed it on the closing commit. React's props never change again, so it never
 * touches the attribute again, and the bar stays on screen while ignoring every click and focus.
 *
 * Release is idempotent: callers commonly run it both when the surface closes and again when it
 * unmounts, and a second release must not undo a lock another surface has taken since.
 */
export function lockBackground<T extends InertCapable>(nodes: readonly T[]): () => void {
  const claimed = nodes.filter((node) => !node.inert);
  for (const node of claimed) node.inert = true;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const node of claimed) node.inert = false;
  };
}
