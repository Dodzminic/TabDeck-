import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { clockParts } from '../../lib/format';
import type { ClockStyle } from '../../state/settings';

export type ClockProps = { now: Date; use24h: boolean; weight: number; tint: string; scale?: number };

/** Gradient tints are written as "a,b" and painted with background-clip: text. */
export function tintStyle(tint: string): CSSProperties {
  if (tint.includes(',')) {
    const [a, b] = tint.split(',');
    return { background: `linear-gradient(160deg, ${a}, ${b})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' };
  }
  return { color: tint };
}

function Digits({ now, use24h, weight, tint, scale = 1, className, font }: ClockProps & { className: string; font?: string }) {
  const p = clockParts(now, use24h);
  return (
    <div className={`clk ${className}`} style={{ fontWeight: weight, fontSize: `calc(${scale} * var(--clk-size))`, fontFamily: font, ...tintStyle(tint) }}>
      {p.h}<span className="clk-colon">:</span>{p.m}
    </div>
  );
}

export function BoldClock(p: ClockProps) { return <Digits {...p} className="clk-bold" />; }
export function ClassicClock(p: ClockProps) { return <Digits {...p} weight={Math.min(p.weight, 300)} className="clk-classic" />; }
export function RoundedClock(p: ClockProps) { return <Digits {...p} className="clk-rounded" font="'Nunito Variable', var(--font)" />; }

export function StackedClock({ now, use24h, weight, tint, scale = 1 }: ClockProps) {
  const p = clockParts(now, use24h);
  return (
    <div className="clk clk-stacked" style={{ fontWeight: weight, fontSize: `calc(${scale} * var(--clk-size) * 0.92)`, ...tintStyle(tint) }}>
      <span>{p.h.padStart(2, '0')}</span><span>{p.m}</span>
    </div>
  );
}

export function PixelClock({ now, use24h, tint, scale = 1 }: ClockProps) {
  const p = clockParts(now, use24h);
  const c = tint.includes(',') ? tint.split(',')[0] : tint;
  return (
    <div className="clk clk-pixel" style={{ fontSize: `calc(${scale} * var(--clk-size) * 0.42)`, color: c, textShadow: `0 0 18px ${c}99, 4px 4px 0 ${c}33` }}>
      {p.h.padStart(2, '0')}<span className={`clk-blink ${now.getSeconds() % 2 ? 'off' : ''}`}>:</span>{p.m}
    </div>
  );
}

export function AnalogClock({ now, tint, scale = 1, weight }: ClockProps) {
  const c = tint.includes(',') ? tint.split(',')[0] : tint;
  const s = now.getSeconds() + now.getMilliseconds() / 1000;
  const m = now.getMinutes() + s / 60;
  const h = (now.getHours() % 12) + m / 60;
  const w = 2 + (weight - 200) / 140;
  return (
    <svg className="clk-analog" viewBox="0 0 200 200" style={{ width: `calc(${scale} * var(--clk-size) * 1.3)`, height: `calc(${scale} * var(--clk-size) * 1.3)` }} role="img" aria-label={now.toLocaleTimeString()}>
      <circle cx="100" cy="100" r="97" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.14)" strokeWidth="1.5" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2;
        const big = i % 5 === 0;
        const r1 = big ? 80 : 86;
        return <line key={i} x1={100 + Math.sin(a) * r1} y1={100 - Math.cos(a) * r1} x2={100 + Math.sin(a) * 91} y2={100 - Math.cos(a) * 91}
          stroke={c} strokeOpacity={big ? 0.9 : 0.35} strokeWidth={big ? 3 : 1.2} strokeLinecap="round" />;
      })}
      {[12, 3, 6, 9].map((n, i) => (
        <text key={n} x={100 + Math.sin((i * Math.PI) / 2) * 64} y={100 - Math.cos((i * Math.PI) / 2) * 64 + 8} textAnchor="middle" fill={c} fontSize="22" fontWeight={Math.max(300, weight - 100)}>{n}</text>
      ))}
      <line x1="100" y1="100" x2="100" y2="52" stroke={c} strokeWidth={w + 3} strokeLinecap="round" transform={`rotate(${h * 30} 100 100)`} />
      <line x1="100" y1="100" x2="100" y2="26" stroke={c} strokeWidth={w + 1.5} strokeLinecap="round" transform={`rotate(${m * 6} 100 100)`} />
      <line x1="100" y1="118" x2="100" y2="20" stroke="#ff9f0a" strokeWidth="1.6" strokeLinecap="round" transform={`rotate(${s * 6} 100 100)`} />
      <circle cx="100" cy="100" r="5" fill="#ff9f0a" />
      <circle cx="100" cy="100" r="2" fill="#000" />
    </svg>
  );
}

function FlipCard({ value }: { value: string }) {
  const [shown, setShown] = useState(value);
  const [prev, setPrev] = useState(value);
  const [flipping, setFlipping] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (value === shown) return;
    setPrev(shown);
    setShown(value);
    setFlipping(true);
    const t = setTimeout(() => setFlipping(false), 620);
    return () => clearTimeout(t);
  }, [value, shown]);
  return (
    <div className={`flip-card ${flipping ? 'flipping' : ''}`}>
      <div className="flip-half top"><span>{shown}</span></div>
      <div className="flip-half bottom"><span>{flipping ? prev : shown}</span></div>
      {flipping && <div className="flip-half top leaf"><span>{prev}</span></div>}
      {flipping && <div className="flip-half bottom leaf2"><span>{shown}</span></div>}
    </div>
  );
}

export function FlipClock({ now, use24h, weight, tint, scale = 1 }: ClockProps) {
  const p = clockParts(now, use24h);
  return (
    <div className="clk-flip" style={{ fontSize: `calc(${scale} * var(--clk-size) * 0.62)`, fontWeight: weight, ...(tint.includes(',') ? {} : { color: tint }) }}>
      <FlipCard value={p.h.padStart(2, '0')} />
      <FlipCard value={p.m} />
    </div>
  );
}

export const CLOCKS: Record<ClockStyle, { name: string; Comp: (p: ClockProps) => React.ReactElement }> = {
  bold: { name: 'Bold', Comp: BoldClock },
  classic: { name: 'Classic', Comp: ClassicClock },
  rounded: { name: 'Rounded', Comp: RoundedClock },
  stacked: { name: 'Stacked', Comp: StackedClock },
  pixel: { name: 'Pixel', Comp: PixelClock },
  analog: { name: 'Analog', Comp: AnalogClock },
  flip: { name: 'Flip', Comp: FlipClock },
};
export const CLOCK_ORDER: ClockStyle[] = ['bold', 'classic', 'rounded', 'stacked', 'pixel', 'analog', 'flip'];
