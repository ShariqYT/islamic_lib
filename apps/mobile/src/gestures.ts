/** Only intentional, mostly straight swipes should trigger player actions. */
export function playerSwipe(dx: number, dy: number): 'open' | 'close' | 'next' | 'previous' | null {
  if (dy > 80 && dy > Math.abs(dx) * 1.5) return 'close';
  if (dy < -64 && Math.abs(dy) > Math.abs(dx) * 1.5) return 'open';
  if (Math.abs(dx) >= 72 && Math.abs(dx) > Math.abs(dy) * 1.5) return dx < 0 ? 'next' : 'previous';
  return null;
}
export function dismissPlayerSwipe(dx: number, dy: number): boolean {
  return dy > 80 && dy > Math.abs(dx) * 1.5;
}
