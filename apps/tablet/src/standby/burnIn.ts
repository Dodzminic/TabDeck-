/**
 * Burn-in protection: a deterministic drift of up to 6 px that changes every minute, walking a slow
 * Lissajous path so the clock never sits still and never jumps far.
 */
export function burnInOffset(minute: number): { x: number; y: number } {
  const x = Math.round(6 * Math.sin(minute * 0.37));
  const y = Math.round(6 * Math.sin(minute * 0.23 + 1.1));
  return { x, y };
}

/** Night is 22:30–06:30, when StandBy can switch to a dim red tint. */
export function isNight(d: Date): boolean {
  const m = d.getHours() * 60 + d.getMinutes();
  return m >= 22 * 60 + 30 || m < 6 * 60 + 30;
}
