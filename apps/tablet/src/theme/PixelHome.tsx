import { useShallow } from 'zustand/react/shallow';
import { useNow } from '../lib/useNow';
import { clockParts, pct } from '../lib/format';
import { useBattery } from '../lib/battery';
import { useLive } from '../state/live';
import { useSettings } from '../state/settings';
import { useWeather } from '../widgets/Weather';
import { BLOCK_SCALE } from '../widgets/Claude';
import { DeckKeyButton } from '../deck/DeckKeyButton';

const SEGS = 20;
function Bar({ label, value, color, text }: { label: string; value: number | null; color: string; text?: string }) {
  const on = value === null ? 0 : Math.round((Math.min(100, Math.max(0, value)) / 100) * SEGS);
  return (
    <div className="px-bar">
      <span className="px-bar-label">{label}</span>
      <span className="px-cells" role="img" aria-label={`${label} ${value === null ? 'not available' : Math.round(value) + '%'}`}>
        {Array.from({ length: SEGS }, (_, i) => <span key={i} style={{ background: i < on ? color : '#2b0a52' }} />)}
      </span>
      <span className="px-bar-v" style={{ color }}>{text ?? pct(value)}</span>
    </div>
  );
}

/** Home in Pixel Arcade: the 8-bit layout from the mockup. */
export function PixelHome() {
  const now = useNow();
  const use24h = useSettings((s) => s.use24h);
  const { stats, claude, deck, via, pcName, status } = useLive(useShallow((s) => ({ stats: s.stats, claude: s.claude, deck: s.deck, via: s.via, pcName: s.pcName, status: s.status })));
  const bat = useBattery();
  const wx = useWeather();
  const p = clockParts(now, use24h);
  const day = now.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }).toUpperCase().replace(',', '');
  const limit = claude ? Math.min(100, Math.round((claude.blockTokens / BLOCK_SCALE) * 100)) : 0;
  return (
    <div className="pixel-home page-pad">
      <div className="px-top">
        <span style={{ color: 'var(--green)' }}>P1 · {(pcName ?? 'NO LAPTOP').toUpperCase()} · {status === 'connected' ? (via ?? '').toUpperCase() : 'OFFLINE'}</span>
        <span style={{ color: 'var(--yellow)' }}>POWER SAVE <span className="px-blink">▮</span> BATTERY {bat ? `${bat.level}%` : '—'}</span>
      </div>
      <div className="px-row">
        <div className="px-box" style={{ gridColumn: 'span 5', ['--px-shadow' as string]: '#ff2bd6' }}>
          <div className="px-k" style={{ color: 'var(--blue)' }}>{day}</div>
          <div className="px-clock">{p.h.padStart(2, '0')}<span className={now.getSeconds() % 2 ? 'px-dim' : ''}>:</span>{p.m}</div>
          <div className="px-body">{wx ? `${Math.round(wx.temp)}° TODAY` : 'NO WEATHER YET'}</div>
        </div>
        <div className="px-box" style={{ gridColumn: 'span 7', ['--px-shadow' as string]: '#22d3ee' }}>
          <div className="px-k" style={{ color: 'var(--blue)' }}>SYSTEM STATUS</div>
          <Bar label="CPU" value={stats?.cpu ?? null} color="#39ff14" />
          <Bar label="GPU" value={stats?.gpu ?? null} color="#22d3ee" />
          <Bar label="RAM" value={stats?.ram ?? null} color="#ff2bd6" />
          <Bar label="TEMP" value={stats?.cpuTemp ?? null} color="#ffd319" text={stats?.cpuTemp == null ? '—' : `${Math.round(stats.cpuTemp)}°`} />
        </div>
      </div>
      <div className="px-row">
        <div className="px-box" style={{ gridColumn: 'span 7', ['--px-shadow' as string]: '#ff8a3d' }}>
          <div className="px-k" style={{ color: 'var(--orange)' }}>QUEST · CLAUDE CODE</div>
          <div className="px-body big">&gt; {claude?.title || (claude ? 'IDLE' : 'NO SESSION')}<span className="px-blink">_</span></div>
          <div className="px-limit"><span style={{ color: 'var(--orange)' }}>BLOCK</span><span className="px-meter"><span style={{ width: `${limit}%` }} /></span><span>{limit}%</span></div>
        </div>
        <div className="px-keys" style={{ gridColumn: 'span 5' }}>
          {(deck[0] ?? []).slice(0, 6).map((k) => <DeckKeyButton key={k.id} k={k} compact />)}
        </div>
      </div>
    </div>
  );
}
