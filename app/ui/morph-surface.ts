/** Animate the real popup from its trigger while its contents fade separately. */
const running = new WeakMap<HTMLElement, { animation: Animation; closing: boolean }>();

export function morphSurface(_name: string, trigger: HTMLElement | null, surface: HTMLElement | null, closing = false) {
  if (!trigger || !surface || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const previous = running.get(surface);
  if (previous && !closing && !previous.closing && previous.animation.playState !== "finished") return;
  // Cancel the previous morph before measuring so rapid reopen/close uses the
  // popup's stable, final position rather than an in-between animation frame.
  previous?.animation.cancel();
  running.delete(surface);
  const from = trigger.getBoundingClientRect();
  const to = surface.getBoundingClientRect();
  if (!from.width || !from.height || !to.width || !to.height) return;
  const base = getComputedStyle(surface).transform;
  const stable = base === "none" ? "translate(0px, 0px)" : base;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const origin = `translate(${dx}px, ${dy}px) ${stable} scale(${from.width / to.width}, ${from.height / to.height})`;
  const frames = closing
    ? [{ transform: stable, offset: 0 }, { transform: stable, offset: .2 }, { transform: origin, offset: 1 }]
    : [{ transform: origin }, { transform: stable }];
  const animation = surface.animate(frames, { duration: closing ? 400 : 480, easing: closing ? "cubic-bezier(.4, 0, .8, .4)" : "cubic-bezier(.18, .8, .2, 1)", fill: "both" });
  running.set(surface, { animation, closing });
  animation.onfinish = () => { if (running.get(surface)?.animation === animation) running.delete(surface); animation.cancel(); };
  animation.oncancel = () => { if (running.get(surface)?.animation === animation) running.delete(surface); };
}
