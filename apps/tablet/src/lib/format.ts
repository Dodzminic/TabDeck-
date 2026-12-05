export const DASH = '—';
export const pct = (v: number | null | undefined) => (v === null || v === undefined ? DASH : `${Math.round(v)}%`);
export const temp = (v: number | null | undefined, unit: 'c' | 'f' = 'c') =>
  v === null || v === undefined ? DASH : `${Math.round(unit === 'f' ? v * 1.8 + 32 : v)}°`;
export function rate(bytesPerSec: number | null | undefined): string {
  if (bytesPerSec === null || bytesPerSec === undefined) return DASH;
  const bits = bytesPerSec * 8;
  if (bits >= 1e9) return `${(bits / 1e9).toFixed(1)} Gb/s`;
  if (bits >= 1e6) return `${(bits / 1e6).toFixed(bits >= 1e8 ? 0 : 1)} Mb/s`;
  if (bits >= 1e3) return `${Math.round(bits / 1e3)} kb/s`;
  return `${Math.round(bits)} b/s`;
}
export const rpm = (v: number | null | undefined) => (v === null || v === undefined ? DASH : `${v.toLocaleString('en-US')} rpm`);
export function tokens(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(n);
}
export function clockParts(d: Date, use24h: boolean) {
  let h = d.getHours();
  const m = d.getMinutes();
  if (!use24h) h = h % 12 || 12;
  return { h: String(h).padStart(use24h ? 2 : 1, '0'), m: String(m).padStart(2, '0'), ampm: d.getHours() < 12 ? 'AM' : 'PM' };
}
export const timeText = (d: Date, use24h: boolean) => { const p = clockParts(d, use24h); return `${p.h}:${p.m}`; };
export const dateLong = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const dateShort = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export function greeting(d: Date) {
  const h = d.getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
export function hm(iso: string | null): string {
  if (!iso) return DASH;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? DASH : d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' });
}
export function duration(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
/** A stable pleasant gradient for things without artwork (games, songs). */
export function artGradient(seed: string): string {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const a = (h >>> 0) % 360;
  const b = (a + 40 + ((h >>> 9) % 80)) % 360;
  return `radial-gradient(120% 90% at 20% 10%, hsl(${a} 90% 62%), transparent 60%), radial-gradient(100% 100% at 90% 100%, hsl(${b} 85% 50%), transparent 60%), linear-gradient(160deg, hsl(${a} 60% 22%), hsl(${b} 70% 12%))`;
}

/** "claude-opus-5-5" → "Opus 5.5". Unknown ids are shown as they are. */
export function modelName(id: string | null): string | null {
  if (!id) return id;
  const m = /^claude-(opus|sonnet|haiku|fable)-(\d+)(?:-(\d{1,2}))?(?:-\d{6,})?$/.exec(id);
  if (!m) return id;
  return `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ''}`;
}

const BLOCK_MS = 5 * 3600_000;
/** How much of the current 5-hour usage window has passed, 0–100. */
export function blockProgress(resetsAt: string | null, now: Date): number {
  if (!resetsAt) return 0;
  const left = new Date(resetsAt).getTime() - now.getTime();
  return Math.round(Math.min(1, Math.max(0, 1 - left / BLOCK_MS)) * 100);
}
