import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, useSettings } from '../src/state/settings';
import { useLive } from '../src/state/live';
import { DEFAULT_PAGES, useLayout } from '../src/state/layout';

describe('stores', () => {
  beforeEach(() => {
    localStorage.clear();
    useSettings.setState(DEFAULT_SETTINGS);
    useLive.getState().reset();
  });

  it('settingsPersistAndHaveSpecDefaults', async () => {
    const s = useSettings.getState();
    expect(s.idleMs).toBe(30000);
    expect(s.theme).toBe('glass-dark');
    expect(s.wallpaper).toBe('prism');
    expect(s.clock).toBe('bold');
    expect(s.powerThreshold).toBe(20);
    useSettings.getState().set({ idleMs: 60000, accent: '#64d2ff' });
    await new Promise((r) => setTimeout(r, 0));
    const saved = JSON.parse(localStorage.getItem('tabdeck.settings')!);
    expect(saved.state.idleMs).toBe(60000);
    expect(saved.state.accent).toBe('#64d2ff');
  });

  it('liveStoreKeepsLastValuesWhenOffline', () => {
    const live = useLive.getState();
    live.apply({ v: 1, t: 'stats', stats: { cpu: 40, gpu: 10, ram: 50, cpuTemp: null, gpuTemp: null, netDown: 0, netUp: 0, disk: 60, fanRpm: null, cpuName: null, gpuName: null } });
    live.setStatus('reconnecting');
    const s = useLive.getState();
    expect(s.stats?.cpu).toBe(40);
    expect(s.status).toBe('reconnecting');
    expect(s.stale).toBe(true);
    live.setStatus('connected', 'usb');
    expect(useLive.getState().stale).toBe(false);
    expect(useLive.getState().via).toBe('usb');
  });

  it('liveStoreKeepsSixtySecondsOfHistory', () => {
    const live = useLive.getState();
    for (let i = 0; i < 75; i++)
      live.apply({ v: 1, t: 'stats', stats: { cpu: i, gpu: null, ram: 1, cpuTemp: null, gpuTemp: null, netDown: null, netUp: null, disk: null, fanRpm: null, cpuName: null, gpuName: null } });
    const h = useLive.getState().history;
    expect(h.length).toBe(60);
    expect(h.at(-1)!.cpu).toBe(74);
  });

  it('layoutHasDefaultPagesWithUniqueIds', () => {
    const ids = DEFAULT_PAGES.flat().map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(useLayout.getState().pages.length).toBeGreaterThanOrEqual(2);
  });
});
