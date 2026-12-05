import { Icon } from '@tabdeck/ui';
import { Ring } from '../components/Ring';
import { Spark } from '../components/Spark';
import { pct, rate, rpm, temp } from '../lib/format';
import { useLive } from '../state/live';
import { useSettings } from '../state/settings';
import type { WidgetProps } from './types';

export const GAUGE_COLORS = { cpu: '#64d2ff', gpu: '#bf9bff', ram: '#ff6ac1', temp: '#ff9f0a' };

export function StatsWidget({ size }: WidgetProps) {
  const s = useLive((x) => x.stats);
  const hist = useLive((x) => x.history);
  const unit = useSettings((x) => x.tempUnit);
  const hot = s?.cpuTemp ?? null;
  const gauges = [
    { label: 'CPU', value: s?.cpu ?? null, color: GAUGE_COLORS.cpu },
    { label: 'GPU', value: s?.gpu ?? null, color: GAUGE_COLORS.gpu },
    { label: 'RAM', value: s?.ram ?? null, color: GAUGE_COLORS.ram },
    { label: 'Temp', value: hot === null ? null : Math.min(100, hot), color: GAUGE_COLORS.temp, text: temp(hot, unit) },
  ];
  if (size === 'S') {
    return (
      <div className="w-stats s">
        <div className="w-head"><span className="w-title">Laptop</span></div>
        <div className="rings two">
          <Ring {...gauges[0]} size={74} stroke={8} />
          <Ring {...gauges[1]} size={74} stroke={8} />
        </div>
      </div>
    );
  }
  const big = size === 'L' || size === 'XL';
  return (
    <div className={`w-stats ${size}`}>
      <div className="w-head">
        <span className="w-title">Laptop</span>
        <span className="w-sub ellipsis">{[s?.cpuName, s?.gpuName].filter(Boolean).join(' · ') || ' '}</span>
      </div>
      <div className="rings">
        {gauges.map((g) => (
          <div key={g.label} className="ring-cell">
            <Ring {...g} size={big ? 108 : 88} stroke={big ? 10 : 9} />
            <span className="ring-label">{g.label}</span>
          </div>
        ))}
      </div>
      {big && (
        <div className="stats-spark">
          <Spark values={hist.map((h) => h.cpu)} color={GAUGE_COLORS.cpu} label="CPU over the last minute" height={70} />
        </div>
      )}
      <div className="w-foot">
        <span><Icon name="network" size={14} /> ↓ {rate(s?.netDown)} ↑ {rate(s?.netUp)}</span>
        <span><Icon name="disk" size={14} /> {pct(s?.disk)} used</span>
        <span><Icon name="fan" size={14} /> {rpm(s?.fanRpm)}</span>
      </div>
    </div>
  );
}

export function NetworkWidget({ size }: WidgetProps) {
  const s = useLive((x) => x.stats);
  const hist = useLive((x) => x.history);
  const max = Math.max(1, ...hist.map((h) => h.down ?? 0), ...hist.map((h) => h.up ?? 0));
  return (
    <div className={`w-net ${size}`}>
      <div className="w-head"><span className="w-title">Network</span></div>
      <div className="net-now">
        <div><div className="w-label">Down</div><div className="net-v" style={{ color: '#64d2ff' }}>{rate(s?.netDown)}</div></div>
        <div><div className="w-label">Up</div><div className="net-v" style={{ color: '#ff9f0a' }}>{rate(s?.netUp)}</div></div>
      </div>
      {size !== 'S' && (
        <div className="net-chart">
          <Spark values={hist.map((h) => h.down)} max={max} color="#64d2ff" label="Download over the last minute" height={56} />
          <Spark values={hist.map((h) => h.up)} max={max} color="#ff9f0a" label="Upload over the last minute" height={56} fill={false} />
        </div>
      )}
    </div>
  );
}
