import { useRef, useState } from 'react';
import { Button, Icon, Segmented, Slider, Toggle, type IconName } from '@tabdeck/ui';
import { WALLPAPERS } from '@tabdeck/wallpapers';
import { useSettings, ACCENTS, IDLE_OPTIONS, type ThemeId } from '../state/settings';
import { useLayout } from '../state/layout';
import { useLive } from '../state/live';
import { useBattery } from '../lib/battery';
import { putMedia } from '../lib/mediaStore';
import { toast } from '../lib/toast';
import { THEMES } from '../theme/themes';
import { CLOCK_ORDER, CLOCKS } from '../standby/clocks';
import { Customize } from '../standby/Customize';
import { ConnectionSection } from './ConnectionSection';
import { Group, Row } from '../components/SettingsUI';

type Section = 'connection' | 'appearance' | 'wallpaper' | 'standby' | 'home' | 'power' | 'about';
const SECTIONS: { id: Section; label: string; icon: IconName; color: string }[] = [
  { id: 'connection', label: 'Laptop', icon: 'laptop', color: '#0a84ff' },
  { id: 'appearance', label: 'Appearance', icon: 'palette', color: '#bf5af2' },
  { id: 'wallpaper', label: 'Wallpaper', icon: 'image', color: '#64d2ff' },
  { id: 'standby', label: 'StandBy', icon: 'standby', color: '#ff9f0a' },
  { id: 'home', label: 'Home Screen', icon: 'home', color: '#30d158' },
  { id: 'power', label: 'Battery', icon: 'battery', color: '#34c759' },
  { id: 'about', label: 'About', icon: 'spark', color: '#8e8e93' },
];

const THEME_PREVIEW: Record<ThemeId, string> = {
  'glass-dark': 'radial-gradient(circle at 70% 30%, #ff3d9a, transparent 45%), radial-gradient(circle at 25% 75%, #3d8bff, transparent 50%), #07070d',
  'glass-light': 'radial-gradient(circle at 70% 30%, #ffc6e0, transparent 50%), radial-gradient(circle at 25% 75%, #bcd6ff, transparent 55%), #eef0f6',
  'pixel-arcade': 'repeating-linear-gradient(90deg, transparent 0 14px, #ff2bd6 14px 16px) bottom / 100% 40% no-repeat, linear-gradient(#0d0221, #2b0a3d)',
};

function Appearance() {
  const s = useSettings();
  return (
    <>
      <Group title="Theme" footer="Changes everything on the tablet at once.">
        <div className="theme-cards">
          {THEMES.map((t) => (
            <button key={t.id} type="button" className="theme-card td-press" aria-pressed={s.theme === t.id} onClick={() => s.set({ theme: t.id })}>
              <span className="theme-thumb" style={{ background: THEME_PREVIEW[t.id] }}>
                <span className={`theme-chip ${t.id}`} /><span className={`theme-chip ${t.id} b`} />
              </span>
              <b>{t.name}</b><span className="w-sub">{t.blurb}</span>
            </button>
          ))}
        </div>
      </Group>
      <Group title="Accent colour">
        <div className="set-pad"><div className="cz-tints wrap">
          {ACCENTS.map((c) => <button key={c} type="button" aria-label={`Accent ${c}`} aria-pressed={s.accent === c} className="cz-tint td-press" style={{ background: c }} onClick={() => s.set({ accent: c })} />)}
        </div></div>
      </Group>
      <Group title="Glass" footer="Less blur and motion makes TabDeck lighter on older tablets.">
        <Row label="Blur strength" hint={`${s.blur} px`}><div style={{ width: 260 }}><Slider label="Blur strength" min={0} max={48} step={2} value={s.blur} onChange={(v) => s.set({ blur: v })} /></div></Row>
        <Row label="Motion"><Segmented label="Motion" value={s.motion} onChange={(v) => s.set({ motion: v })} options={[{ value: 'full', label: 'Full' }, { value: 'reduced', label: 'Reduced' }, { value: 'off', label: 'Off' }]} /></Row>
        <Row label="Shine follows tilt" hint="The glass highlight moves as you tilt the tablet"><Toggle label="Shine follows tilt" checked={s.tilt} onChange={(v) => s.set({ tilt: v })} /></Row>
      </Group>
    </>
  );
}

function Wallpaper() {
  const s = useSettings();
  const file = useRef<HTMLInputElement>(null);
  const onFile = async (f?: File) => {
    if (!f) return;
    const kind = f.type.startsWith('video') ? 'video' : 'photo';
    await putMedia(kind, f);
    s.set({ wallpaper: kind });
    toast(kind === 'video' ? 'Video wallpaper set' : 'Photo wallpaper set', 'image');
  };
  return (
    <>
      <Group title="Live wallpaper" footer="Rendered live at your tablet's full resolution. 4K stills are on the TabDeck website.">
        <div className="wall-grid">
          {WALLPAPERS.map((w) => (
            <button key={w.id} type="button" className="wall-pick td-press" aria-pressed={s.wallpaper === w.id} onClick={() => s.set({ wallpaper: w.id })}>
              <span className="wall-thumb" style={{ backgroundImage: `url(${w.fallback})` }} />
              <span>{w.name}</span>
            </button>
          ))}
          <button type="button" className="wall-pick td-press" aria-pressed={s.wallpaper === 'photo' || s.wallpaper === 'video'} onClick={() => file.current?.click()}>
            <span className="wall-thumb add"><Icon name="image" size={26} /></span><span>Your photo or video</span>
          </button>
          <input ref={file} type="file" accept="image/*,video/*" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
      </Group>
      <Group>
        <Row label="Animation smoothness" hint="Higher uses more battery"><Segmented label="Frames per second" value={s.wallpaperFps} onChange={(v) => s.set({ wallpaperFps: v })} options={[{ value: 15, label: '15 fps' }, { value: 30, label: '30 fps' }, { value: 60, label: '60 fps' }]} /></Row>
        <Row label="Dim wallpaper" hint={`${s.homeDim}%`}><div style={{ width: 260 }}><Slider label="Dim wallpaper" min={0} max={70} value={s.homeDim} onChange={(v) => s.set({ homeDim: v })} /></div></Row>
      </Group>
    </>
  );
}

function StandBySection() {
  const s = useSettings();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Group title="StandBy" footer="A big clock over a dimmed wallpaper when you stop touching the tablet. Tap to wake; long-press it to customize.">
        <Row label="StandBy"><Toggle label="StandBy" checked={s.standbyEnabled} onChange={(v) => s.set({ standbyEnabled: v })} /></Row>
        <Row label="Show after"><Segmented label="Show StandBy after" value={s.idleMs} onChange={(v) => s.set({ idleMs: v })} options={IDLE_OPTIONS.map((v) => ({ value: v, label: v < 60000 ? `${v / 1000} s` : `${v / 60000} min` }))} /></Row>
        <Row label="Red tint at night" hint="22:30 to 06:30"><Toggle label="Red tint at night" checked={s.nightTint} onChange={(v) => s.set({ nightTint: v })} /></Row>
      </Group>
      <Group title="Clock">
        <div className="set-pad clock-picks">
          {CLOCK_ORDER.map((c) => (
            <button key={c} type="button" className="cz-chip td-press" aria-pressed={s.clock === c} onClick={() => s.set({ clock: c })}>{CLOCKS[c].name}</button>
          ))}
        </div>
        <Row label="Customize StandBy" hint="Style, thickness, colour, wallpaper and widgets"><Button label="Open" icon="edit" size="sm" variant="plain" onClick={() => setOpen(true)} /></Row>
      </Group>
      {open && <Customize onClose={() => setOpen(false)} />}
    </>
  );
}

type Place = { name: string; lat: number; lon: number };
function HomeSection() {
  const s = useSettings();
  const resetLayout = useLayout((x) => x.reset);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const search = async () => {
    if (!q.trim()) return;
    setBusy(true);
    try {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=5&language=en&format=json`);
      const j = await r.json();
      setResults((j.results ?? []).map((x: { name: string; country?: string; admin1?: string; latitude: number; longitude: number }) => ({ name: [x.name, x.admin1, x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude })));
    } catch {
      toast('Couldn’t search right now. Check the tablet’s internet connection.', 'globe');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Group title="Home Screen" footer="Long-press anywhere on Home to move, resize, add or remove widgets.">
        <Row label="24-hour clock"><Toggle label="24-hour clock" checked={s.use24h} onChange={(v) => s.set({ use24h: v })} /></Row>
        <Row label="Temperature"><Segmented label="Temperature unit" value={s.tempUnit} onChange={(v) => s.set({ tempUnit: v })} options={[{ value: 'c', label: '°C' }, { value: 'f', label: '°F' }]} /></Row>
        <Row label="Reset Home layout" hint="Puts the original widgets back"><Button label="Reset" size="sm" variant="plain" onClick={() => { resetLayout(); toast('Home layout reset', 'home'); }} /></Row>
      </Group>
      <Group title="Weather" footer="Weather comes from Open-Meteo. Only the city you pick is sent.">
        <Row label="City" hint={s.weatherPlace?.name ?? 'Not set'}>{s.weatherPlace && <Button label="Remove" size="sm" variant="plain" onClick={() => s.set({ weatherPlace: null })} />}</Row>
        <div className="set-pad city-search">
          <input className="ke-input" placeholder="Search for your city" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void search()} aria-label="City" />
          <Button label={busy ? 'Searching…' : 'Search'} size="sm" variant="plain" onClick={() => void search()} />
        </div>
        {results.map((r) => <Row key={`${r.lat},${r.lon}`} label={r.name}><Button label="Use" size="sm" variant="solid" onClick={() => { s.set({ weatherPlace: r }); setResults([]); setQ(''); }} /></Row>)}
      </Group>
    </>
  );
}

function Power() {
  const s = useSettings();
  const b = useBattery();
  return (
    <Group title="Power saving" footer="Pixel Arcade turns off blur, runs the wallpaper at 10 fps and keeps the screen mostly dark.">
      <Row label="Tablet battery" hint={b ? `${b.level}%${b.charging ? ' · charging' : ''}` : 'Not available'} />
      <Row label="Switch to Pixel Arcade on low battery"><Toggle label="Switch to Pixel Arcade on low battery" checked={s.autoPower} onChange={(v) => s.set({ autoPower: v })} /></Row>
      <Row label="Low battery is" hint={`${s.powerThreshold}% or less, while not charging`}><div style={{ width: 260 }}><Slider label="Low battery threshold" min={5} max={50} step={5} value={s.powerThreshold} onChange={(v) => s.set({ powerThreshold: v })} /></div></Row>
    </Group>
  );
}

function About() {
  return (
    <>
      <Group title="TabDeck">
        <Row label="Version" hint="2.0.0" />
        <Row label="Website" hint="Downloads, the live demo and 4K wallpapers" />
        <Row label="Privacy" hint="Everything stays on your own network. No account, no cloud." />
      </Group>
      <Group title="Open-source credits">
        <Row label="Inter" hint="SIL Open Font License" />
        <Row label="Nunito" hint="SIL Open Font License" />
        <Row label="Press Start 2P and VT323" hint="SIL Open Font License" />
        <Row label="Weather data" hint="Open-Meteo, CC BY 4.0" />
      </Group>
    </>
  );
}

/** Settings, iPad style: a sidebar of sections and a detail pane. */
export function Settings() {
  const [sec, setSec] = useState<Section>('connection');
  const status = useLive((s) => s.status);
  return (
    <div className="settings">
      <aside className="set-side td-glass" aria-label="Settings sections">
        <h1>Settings</h1>
        {SECTIONS.map((x) => (
          <button key={x.id} type="button" className="set-nav td-press" aria-current={sec === x.id ? 'page' : undefined} onClick={() => setSec(x.id)}>
            <span className="set-ico" style={{ background: x.color }}><Icon name={x.icon} size={16} stroke={2.2} /></span>
            <span>{x.label}</span>
            {x.id === 'connection' && <span className={`dot ${status === 'connected' ? 'ok' : status === 'offline' ? 'off' : 'wait'}`} />}
          </button>
        ))}
      </aside>
      <div className="set-detail" key={sec}>
        <h2>{SECTIONS.find((x) => x.id === sec)!.label}</h2>
        {sec === 'connection' && <ConnectionSection />}
        {sec === 'appearance' && <Appearance />}
        {sec === 'wallpaper' && <Wallpaper />}
        {sec === 'standby' && <StandBySection />}
        {sec === 'home' && <HomeSection />}
        {sec === 'power' && <Power />}
        {sec === 'about' && <About />}
      </div>
    </div>
  );
}
