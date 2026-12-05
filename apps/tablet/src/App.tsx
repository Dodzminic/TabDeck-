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
import { isDemoBuild, startDemo } from './lib/session';
import { StandBy } from './standby/StandBy';
import { useIdle } from './standby/useIdle';

export function App() {
  const s = useSettings();
  const [tab, setTab] = useState<Tab>('home');
  const [prev, setPrev] = useState<Tab>('home');
  const [slow, setSlow] = useState(false);
  useTilt(s.tilt && s.motion === 'full');

  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = s.theme;
    r.dataset.motion = s.motion;
    r.dataset.blur = slow ? 'off' : 'on';
    r.style.setProperty('--accent', s.theme === 'pixel-arcade' ? '' : s.accent);
    r.style.setProperty('--blur', `${s.theme === 'pixel-arcade' ? 0 : s.blur}px`);
    for (const [k, v] of Object.entries(springVars())) r.style.setProperty(k, v);
  }, [s.theme, s.motion, s.accent, s.blur, slow]);

  useEffect(() => {
    if (isDemoBuild() || s.demo) startDemo();
  }, [s.demo]);

  const dir = useMemo(() => Math.sign(TABS.findIndex((t) => t.id === tab) - TABS.findIndex((t) => t.id === prev)), [tab, prev]);
  const go = (t: Tab) => { setPrev(tab); setTab(t); };
  const fps = s.theme === 'pixel-arcade' ? 10 : s.wallpaperFps;
  const idle = useIdle(s.idleMs, s.standbyEnabled);
  // StandBy stays up until its own tap handler wakes it, so the waking tap never reaches the page underneath.
  const [standby, setStandby] = useState(false);
  useEffect(() => { if (idle) setStandby(true); }, [idle]);

  return (
    <div className="app">
      <Wallpaper choice={s.wallpaper} fps={fps} dim={s.homeDim} paused={standby} onSlow={() => setSlow(true)} />
      <div className="shell">
        <TopBar onConnect={() => go('settings')} />
        <main className="stage">
          <div key={tab} className="stage-page" data-dir={dir}>
            {tab === 'home' && <Home />}
            {tab === 'deck' && <Deck />}
            {tab === 'games' && <Games />}
            {tab === 'stats' && <Stats />}
            {tab === 'settings' && <Settings />}
          </div>
        </main>
        <TabBar tab={tab} onTab={go} />
      </div>
      <Toasts />
      {standby && <StandBy onWake={() => setStandby(false)} />}
    </div>
  );
}
