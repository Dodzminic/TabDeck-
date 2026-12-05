import { useRef, useState } from 'react';
import { Button, Icon, Segmented, Slider, Toggle } from '@tabdeck/ui';
import { WALLPAPERS } from '@tabdeck/wallpapers';
import { useNow } from '../lib/useNow';
import { dateLong } from '../lib/format';
import { putMedia } from '../lib/mediaStore';
import { Wallpaper } from '../components/Wallpaper';
import { useSettings, type Settings, type StandbyWidget } from '../state/settings';
import { CLOCK_ORDER, CLOCKS, tintStyle } from './clocks';
import { MiniWidgets } from './MiniWidgets';

export const TINTS = [
  { name: 'White', v: '#ffffff' },
  { name: 'Lilac', v: '#f0c8ff' },
  { name: 'Ice', v: '#bfe0ff' },
  { name: 'Peach', v: '#ffd6a5' },
  { name: 'Mint', v: '#b8ffd9' },
  { name: 'Sunset', v: '#ff8ac6,#7aa2ff' },
];
const WIDGET_NAMES: Record<StandbyWidget, string> = { claude: 'Claude', music: 'Now playing', stats: 'Laptop stats', battery: 'Tablet battery' };
const IDLE = [{ value: 15000, label: '15 s' }, { value: 30000, label: '30 s' }, { value: 60000, label: '1 min' }, { value: 300000, label: '5 min' }];

type Draft = Pick<Settings, 'clock' | 'clockWeight' | 'clockTint' | 'dim' | 'idleMs' | 'standbyWallpaper' | 'standbyWidgets' | 'nightTint'>;

/** The long-press StandBy editor: live preview on the left, controls on the right, wallpapers below. */
export function Customize({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  const [d, setD] = useState<Draft>({
    clock: s.clock, clockWeight: s.clockWeight, clockTint: s.clockTint, dim: s.dim, idleMs: s.idleMs,
    standbyWallpaper: s.standbyWallpaper, standbyWidgets: s.standbyWidgets, nightTint: s.nightTint,
  });
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const now = useNow('second');
  const file = useRef<HTMLInputElement>(null);
  const Clock = CLOCKS[d.clock].Comp;
  const wp = d.standbyWallpaper === 'same' ? s.wallpaper : d.standbyWallpaper;
  const toggleWidget = (w: StandbyWidget) =>
    set({ standbyWidgets: d.standbyWidgets.includes(w) ? d.standbyWidgets.filter((x) => x !== w) : [...d.standbyWidgets, w].slice(0, 4) });

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const kind = f.type.startsWith('video') ? 'video' : 'photo';
    await putMedia(kind, f);
    set({ standbyWallpaper: kind });
  };

  return (
    <div className="customize" role="dialog" aria-label="Customize StandBy" onClick={(e) => e.stopPropagation()}>
      <div className="cz-bar">
        <Button label="Cancel" variant="glass" onClick={onClose} />
        <h1>Customize StandBy</h1>
        <Button label="Done" variant="solid" onClick={() => { s.set(d); onClose(); }} />
      </div>
      <div className="cz-main">
        <div className="cz-preview">
          <Wallpaper choice={wp} fps={24} dim={d.dim} />
          <div className="cz-preview-inner">
            <div className="sb-date">{dateLong(now)}</div>
            <div className="cz-clock-wrap"><Clock now={now} use24h={s.use24h} weight={d.clockWeight} tint={d.clockTint} scale={0.72} /></div>
            <MiniWidgets items={d.standbyWidgets} outline />
          </div>
        </div>
        <div className="cz-panel td-glass">
          <div className="cz-label">Clock style</div>
          <div className="cz-styles">
            {CLOCK_ORDER.map((c) => {
              const C = CLOCKS[c].Comp;
              return (
                <button key={c} type="button" className="cz-style td-press" aria-pressed={d.clock === c} onClick={() => set({ clock: c })}>
                  <span className="cz-style-face"><C now={now} use24h={s.use24h} weight={c === 'classic' ? 200 : d.clockWeight} tint="#ffffff" scale={0.12} /></span>
                  <span className="cz-style-name">{CLOCKS[c].name}</span>
                </button>
              );
            })}
          </div>
          <label className="cz-field"><span className="cz-label">Thickness</span>
            <Slider label="Clock thickness" min={200} max={900} step={100} value={d.clockWeight} onChange={(v) => set({ clockWeight: v })} /></label>
          <div className="cz-field"><span className="cz-label">Colour</span>
            <div className="cz-tints">
              {TINTS.map((t) => (
                <button key={t.name} type="button" aria-label={t.name} aria-pressed={d.clockTint === t.v} className="cz-tint td-press"
                  style={{ background: t.v.includes(',') ? `linear-gradient(135deg, ${t.v})` : t.v }} onClick={() => set({ clockTint: t.v })} />
              ))}
            </div>
          </div>
          <label className="cz-field"><span className="cz-label">Dim wallpaper · {d.dim}%</span>
            <Slider label="Dim wallpaper" min={0} max={90} value={d.dim} onChange={(v) => set({ dim: v })} /></label>
          <div className="cz-field row"><span className="cz-label">Show after</span>
            <Segmented label="Show StandBy after" value={d.idleMs} onChange={(v) => set({ idleMs: v })} options={IDLE} /></div>
          <div className="cz-field"><span className="cz-label">Widgets · up to 4</span>
            <div className="cz-widgets">
              {(Object.keys(WIDGET_NAMES) as StandbyWidget[]).map((w) => (
                <button key={w} type="button" className="cz-chip td-press" aria-pressed={d.standbyWidgets.includes(w)} onClick={() => toggleWidget(w)}>
                  {d.standbyWidgets.includes(w) && <Icon name="check" size={14} stroke={3} />}{WIDGET_NAMES[w]}
                </button>
              ))}
            </div>
          </div>
          <div className="cz-field row"><span className="cz-label">Red tint at night</span><Toggle label="Red tint at night" checked={d.nightTint} onChange={(v) => set({ nightTint: v })} /></div>
        </div>
      </div>
      <div className="cz-walls td-glass">
        <div className="cz-walls-head"><span className="cz-label">Wallpaper</span><span className="w-sub">Live, at full tablet resolution</span></div>
        <div className="cz-wall-strip">
          <button type="button" className="cz-wall td-press" aria-pressed={d.standbyWallpaper === 'same'} onClick={() => set({ standbyWallpaper: 'same' })}>
            <span className="cz-thumb same"><Icon name="home" size={22} /></span><span>Same as Home</span>
          </button>
          {WALLPAPERS.map((w) => (
            <button key={w.id} type="button" className="cz-wall td-press" aria-pressed={d.standbyWallpaper === w.id} onClick={() => set({ standbyWallpaper: w.id })}>
              <span className="cz-thumb" style={{ backgroundImage: `url(${w.fallback})` }} /><span>{w.name}</span>
            </button>
          ))}
          <button type="button" className="cz-wall td-press" aria-pressed={d.standbyWallpaper === 'black'} onClick={() => set({ standbyWallpaper: 'black' })}>
            <span className="cz-thumb black" /><span>Black</span>
          </button>
          <button type="button" className="cz-wall td-press" aria-pressed={d.standbyWallpaper === 'photo' || d.standbyWallpaper === 'video'} onClick={() => file.current?.click()}>
            <span className="cz-thumb add"><Icon name="image" size={22} /></span><span>Your photo or video</span>
          </button>
          <input ref={file} type="file" accept="image/*,video/*" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
      </div>
    </div>
  );
}
export { tintStyle };
