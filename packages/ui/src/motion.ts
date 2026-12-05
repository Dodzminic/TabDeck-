export type SpringConfig = { stiffness: number; damping: number; mass?: number };
export const spring: SpringConfig = { stiffness: 380, damping: 30 };
export const springSoft: SpringConfig = { stiffness: 220, damping: 26 };
export const springBouncy: SpringConfig = { stiffness: 420, damping: 22 };

/**
 * Turns a damped spring into a CSS `linear()` easing so transitions feel physical without a JS animation loop.
 * Returns the easing and how long the spring takes to settle (within 0.1%).
 */
export function springEasing(cfg: SpringConfig): { easing: string; duration: number } {
  const m = cfg.mass ?? 1;
  const k = cfg.stiffness;
  const c = cfg.damping;
  const dt = 1 / 600;
  let x = 0;
  let v = 0;
  const samples: number[] = [];
  let settledAt = 0;
  for (let i = 0; i < 600 * 3; i++) {
    const a = (-k * (x - 1) - c * v) / m;
    v += a * dt;
    x += v * dt;
    if (i % 10 === 0) samples.push(x);
    if (Math.abs(x - 1) > 0.001 || Math.abs(v) > 0.01) settledAt = i;
  }
  const n = Math.ceil(settledAt / 10) + 1;
  const pts = samples.slice(0, Math.max(2, n)).map((s) => +s.toFixed(4));
  pts[0] = 0;
  pts[pts.length - 1] = 1;
  return { easing: `linear(${pts.join(', ')})`, duration: Math.round((settledAt * dt) * 1000) };
}

/** CSS custom properties for the default spring, for use in `style`. */
export function springVars(cfg: SpringConfig = spring) {
  const s = springEasing(cfg);
  return { '--spring': s.easing, '--spring-ms': `${s.duration}ms` } as Record<string, string>;
}
