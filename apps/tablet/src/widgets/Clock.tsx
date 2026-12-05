import { useNow } from '../lib/useNow';
import { clockParts, dateLong, dateShort } from '../lib/format';
import { useSettings } from '../state/settings';
import { WeatherLine } from './Weather';
import type { WidgetProps } from './types';

export function ClockWidget({ size }: WidgetProps) {
  const now = useNow();
  const use24h = useSettings((s) => s.use24h);
  const p = clockParts(now, use24h);
  if (size === 'S') {
    return (
      <div className="w-clock s">
        <div className="w-label">{dateShort(now)}</div>
        <div className="clock-digits" style={{ fontSize: 54 }}>{p.h}<span className="colon">:</span>{p.m}</div>
      </div>
    );
  }
  if (size === 'M' || size === 'XL') {
    return (
      <div className="w-clock m">
        <div className="clock-digits" style={{ fontSize: size === 'XL' ? 150 : 96 }}>{p.h}<span className="colon">:</span>{p.m}</div>
        <div className="clock-side">
          <div className="w-title">{dateLong(now)}</div>
          {!use24h && <div className="w-sub">{p.ampm}</div>}
          <WeatherLine />
        </div>
      </div>
    );
  }
  return (
    <div className="w-clock l">
      <div className="w-title">{dateLong(now)}</div>
      <div className="clock-digits" style={{ fontSize: 132 }}>{p.h}<span className="colon">:</span>{p.m}{!use24h && <small className="ampm">{p.ampm}</small>}</div>
      <WeatherLine big />
    </div>
  );
}
