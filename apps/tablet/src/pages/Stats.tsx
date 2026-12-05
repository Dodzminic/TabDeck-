import { Icon, type IconName } from '@tabdeck/ui';
import { Spark } from '../components/Spark';
import { Ring } from '../components/Ring';
import { pct, rate, rpm, temp } from '../lib/format';
import { useLive, type Sample } from '../state/live';
import { useSettings } from '../state/settings';
import { GAUGE_COLORS } from '../widgets/Stats';

function Card({ title, icon, value, sub, color, values, max = 100, ring }: { title: string; icon: IconName; value: string; sub?: string; color: string; values: (number | null)[]; max?: number; ring?: number | null }) {
  return (
    <section className="stat-card td-glass">
      <div className="stat-head">
        <span className="stat-icon" style={{ color }}><Icon name={icon} size={18} /></span>
        <span className="w-title">{title}</span>
        {sub && <span className="w-sub ellipsis stat-sub">{sub}</span>}
      </div>
      <div className="stat-body">
        <div className="stat-value" style={{ color }}>{value}</div>
        {ring !== undefined && <Ring value={ring} label={title} color={color} size={64} stroke={7} text=" " />}
      </div>
      <div className="stat-chart"><Spark values={values} max={max} color={color} label={`${title} over the last minute`} height={90} /></div>
    </section>
  );
}

const col = (h: Sample[], k: keyof Sample) => h.map((x) => x[k] as number | null);

/** Big live charts of the last 60 seconds. */
export function Stats() {
  const s = useLive((x) => x.stats);
  const h = useLive((x) => x.history);
  const unit = useSettings((x) => x.tempUnit);
  const netMax = Math.max(1, ...h.map((x) => Math.max(x.down ?? 0, x.up ?? 0)));
  return (
    <div className="page-pad stats-page">
      <div className="page-head">
        <h1 className="page-title">Stats</h1>
        <span className="w-sub">Last 60 seconds{s?.cpuName ? ` · ${s.cpuName}` : ''}</span>
      </div>
      <div className="stats-grid">
        <Card title="CPU" icon="cpu" value={pct(s?.cpu)} sub={s?.cpuName ?? undefined} color={GAUGE_COLORS.cpu} values={col(h, 'cpu')} ring={s?.cpu ?? null} />
        <Card title="GPU" icon="gpu" value={pct(s?.gpu)} sub={s?.gpuName ?? undefined} color={GAUGE_COLORS.gpu} values={col(h, 'gpu')} ring={s?.gpu ?? null} />
        <Card title="Memory" icon="ram" value={pct(s?.ram)} color={GAUGE_COLORS.ram} values={col(h, 'ram')} ring={s?.ram ?? null} />
        <Card title="Temperature" icon="thermometer" value={temp(s?.cpuTemp, unit)} sub={`GPU ${temp(s?.gpuTemp, unit)}`} color={GAUGE_COLORS.temp} values={col(h, 'cpuTemp')} max={105} />
        <Card title="Download" icon="network" value={rate(s?.netDown)} sub={`Up ${rate(s?.netUp)}`} color="#64d2ff" values={col(h, 'down')} max={netMax} />
        <section className="stat-card td-glass stat-misc">
          <div className="stat-head"><span className="stat-icon"><Icon name="disk" size={18} /></span><span className="w-title">Disk & fans</span></div>
          <div className="misc-rows">
            <div><span className="w-sub">Disk used</span><b>{pct(s?.disk)}</b></div>
            <div><span className="w-sub">Fans</span><b>{rpm(s?.fanRpm)}</b></div>
            <div><span className="w-sub">GPU temperature</span><b>{temp(s?.gpuTemp, unit)}</b></div>
            <div><span className="w-sub">Upload</span><b>{rate(s?.netUp)}</b></div>
          </div>
        </section>
      </div>
    </div>
  );
}
