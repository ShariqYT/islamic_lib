/** offsetTop may belong to a transformed/positioned lyric item, not the scroll container. */
export function centeredLyricScroll(container: { top: number; height: number; scrollTop: number; scrollHeight: number }, line: { top: number; height: number }) {
  const target = container.scrollTop + line.top - container.top - (container.height - line.height) / 2;
  return Math.max(0, Math.min(container.scrollHeight - container.height, target));
}
export function isDismissSwipe(dx: number, dy: number) { return dy >= 56 && dy > Math.abs(dx) * 1.5; }
