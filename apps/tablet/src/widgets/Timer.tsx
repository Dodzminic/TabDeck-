import { useEffect, useState } from 'react';
import { Icon } from '@tabdeck/ui';
import { Ring } from '../components/Ring';
import { duration } from '../lib/format';
import type { WidgetProps } from './types';

const PRESETS = [1, 5, 10, 25];

export function TimerWidget({ size, editing }: WidgetProps) {
  const [total, setTotal] = useState(0);
  const [end, setEnd] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!end) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [end]);
  const left = end ? Math.max(0, (end - now) / 1000) : 0;
  const done = end !== null && left === 0;
  const start = (min: number) => (e: React.MouseEvent) => { e.stopPropagation(); if (editing) return; setTotal(min * 60); setEnd(Date.now() + min * 60_000); setNow(Date.now()); };
  return (
    <div className={`w-timer ${size} ${done ? 'done' : ''}`}>
      <div className="w-head"><span className="w-title">Timer</span>
        {end && <button className="mini-btn td-press" aria-label="Stop timer" onClick={(e) => { e.stopPropagation(); setEnd(null); }}><Icon name="close" size={14} /></button>}</div>
      {end ? (
        <div className="timer-body"><Ring value={total ? (left / total) * 100 : 0} label="Timer" color={done ? '#ff9f0a' : '#ff9f0a'} size={size === 'S' ? 92 : 110} stroke={9} text={done ? 'Done' : duration(left)} /></div>
      ) : (
        <div className="timer-presets">{PRESETS.map((m) => <button key={m} className="preset td-press" onClick={start(m)}>{m}<small>min</small></button>)}</div>
      )}
    </div>
  );
}
