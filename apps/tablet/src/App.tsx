import { useEffect, useMemo, useState } from 'react';
import { springVars } from '@tabdeck/ui';
import { Wallpaper } from './components/Wallpaper';
import { TabBar, TABS, type Tab } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { Toasts } from './components/Toasts';
import { Home } from './pages/Home';
import { Deck } from './pages/Deck';
import { Games } from './pages/Games';
import { Stats } from './pages/Stats';
import { Settings } from './pages/Settings';
import { useSettings } from './state/settings';
import { useTilt } from './lib/useTilt';
import { connectNow, isDemoBuild, startDemo, startReal } from './lib/session';
import { PairSheet } from './pages/Pair';
import { StandBy } from './standby/StandBy';
import { PixelScene } from './theme/PixelScene';
import { PixelHome } from './theme/PixelHome';
import { effectiveTheme, powerMode } from './theme/usePowerMode';
import { themeRuntime } from './theme/themes';
import { useBattery } from './lib/battery';
import { useIdle } from './standby/useIdle';

export function App() {
  const s = useSettings();
  const [tab, setTab] = useState<Tab>('home');
  const [prev, setPrev] = useState<Tab>('home');
  const [slow, setSlow] = useState(false);
  const battery = useBattery();
  const power = powerMode(battery, s.powerThreshold);
  const theme = effectiveTheme(s.theme, power, s.autoPower);
  const rt = themeRuntime(theme);
  useTilt(s.tilt && s.motion === 'full' && rt.blur);

  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = theme;
    r.dataset.motion = s.motion;
    r.dataset.blur = slow || !rt.blur ? 'off' : 'on';
    if (theme === 'pixel-arcade') r.style.removeProperty('--accent'); else r.style.setProperty('--accent', s.accent);
    if (theme === 'pixel-arcade') r.style.removeProperty('--blur'); else r.style.setProperty('--blur', `${s.blur}px`);
    for (const [k, v] of Object.entries(springVars())) r.style.setProperty(k, v);
  }, [theme, rt.blur, s.motion, s.accent, s.blur, slow]);

  useEffect(() => {
    if (isDemoBuild() || s.demo) startDemo();
    else startReal();
  }, [s.demo]);

  const dir = useMemo(() => Math.sign(TABS.findIndex((t) => t.id === tab) - TABS.findIndex((t) => t.id === prev)), [tab, prev]);
  const go = (t: Tab) => { setPrev(tab); setTab(t); };
  const fps = Math.min(rt.maxFps, s.wallpaperFps);
  const idle = useIdle(s.idleMs, s.standbyEnabled);
  // StandBy stays up until its own tap handler wakes it, so the waking tap never reaches the page underneath.
  const [standby, setStandby] = useState(false);
  useEffect(() => { if (idle) setStandby(true); }, [idle]);

  return (
    <div className="app">
      {rt.pixelScene
        ? <PixelScene fps={10} paused={standby} />
        : <Wallpaper choice={s.wallpaper} fps={fps} dim={s.homeDim} paused={standby} onSlow={() => setSlow(true)} />}
      <div className="shell">
        <TopBar onConnect={() => connectNow()} />
        <main className="stage">
          <div key={tab} className="stage-page" data-dir={dir}>
            {tab === 'home' && (rt.pixelScene ? <PixelHome /> : <Home />)}
            {tab === 'deck' && <Deck />}
            {tab === 'games' && <Games />}
            {tab === 'stats' && <Stats />}
            {tab === 'settings' && <Settings />}
          </div>
        </main>
        <TabBar tab={tab} onTab={go} />
      </div>
      <PairSheet />
      <Toasts />
      {standby && <StandBy pixel={rt.pixelScene} onWake={() => setStandby(false)} />}
    </div>
  );
}
