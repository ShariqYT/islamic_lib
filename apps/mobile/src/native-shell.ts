/** Android-specific WebView behavior. Browsers retain normal gestures and zoom. */
export function configureAndroidShell(isNative: boolean, userAgent: string): () => void {
  if (!isNative || !/Android/i.test(userAgent)) return () => {};
  const root = document.documentElement;
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  const oldViewport = viewport?.content;
  root.classList.add('android-shell');
  if (viewport) viewport.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';

  // Retain copy/paste and selection in text-entry controls, including password managers.
  const contextMenu = (event: MouseEvent) => {
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, [contenteditable="true"]')) return;
    event.preventDefault();
  };
  const dragStart = (event: DragEvent) => {
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, [contenteditable="true"]')) return;
    event.preventDefault();
  };
  document.addEventListener('contextmenu', contextMenu);
  document.addEventListener('dragstart', dragStart);
  return () => {
    root.classList.remove('android-shell');
    if (viewport && oldViewport !== undefined) viewport.content = oldViewport;
    document.removeEventListener('contextmenu', contextMenu);
    document.removeEventListener('dragstart', dragStart);
  };
}
