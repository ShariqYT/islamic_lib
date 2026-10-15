"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const PlayerShell = dynamic(
  () => import("@/app/player/player-shell").then((module) => module.PlayerShell),
  { ssr: false },
);

export function DeferredPlayerShell() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idleHandle: number | undefined;
    let timeoutHandle: number | undefined;
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    const mount = () => setReady(true);

    if (idleWindow.requestIdleCallback) {
      idleHandle = idleWindow.requestIdleCallback(mount, { timeout: 2000 });
    } else {
      timeoutHandle = window.setTimeout(mount, 350);
    }

    return () => {
      if (idleHandle !== undefined) idleWindow.cancelIdleCallback?.(idleHandle);
      if (timeoutHandle !== undefined) window.clearTimeout(timeoutHandle);
    };
  }, []);

  return ready ? <PlayerShell /> : null;
}
