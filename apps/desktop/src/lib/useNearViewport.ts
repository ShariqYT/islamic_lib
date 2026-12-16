import { useEffect, useRef, type RefObject } from "react";

/** Progressively add content near the scroll viewport. The visible button is also a fallback. */
export function useNearViewport(ref: RefObject<HTMLElement | null>, enabled: boolean, onNear: () => void) {
  const callback = useRef(onNear);
  callback.current = onNear;
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node || typeof IntersectionObserver === "undefined") return;
    const root = node.closest<HTMLElement>(".canvas-scroll");
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) callback.current();
    }, { root, rootMargin: "300px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, enabled]);
}
