/** Serializes Zen fullscreen transitions and restores only fullscreen it owns. */
export function createZenFullscreenController(window: {
  isFullscreen(): Promise<boolean>;
  setFullscreen(value: boolean): Promise<void>;
}, afterChange: () => Promise<void>, onError: (error: unknown) => void) {
  let owned = false;
  let pending: Promise<void> = Promise.resolve();
  return (active: boolean): Promise<void> => {
    pending = pending.then(async () => {
      if (active) {
        if (!await window.isFullscreen()) {
          await window.setFullscreen(true);
          owned = true;
          await afterChange();
        }
      } else if (owned) {
        if (await window.isFullscreen()) {
          await window.setFullscreen(false);
          await afterChange();
        }
        owned = false;
      }
    }).catch(onError);
    return pending;
  };
}
