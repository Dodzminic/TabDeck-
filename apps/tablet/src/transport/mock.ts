import type { Claude, DeckKey, Game, Media, ServerMsg, Stats } from '@tabdeck/protocol';
import { hub, type Status, type Transport, type Via } from './types';

/** Small deterministic PRNG so the demo looks alive but tests are repeatable. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export const DEMO_GAMES: Game[] = [
  { id: 'demo:starfall', name: 'Starfall Tactics', store: 'steam', coverUrl: null, lastPlayed: '2026-12-04T21:10:00Z' },
  { id: 'demo:neon', name: 'Neon Drift', store: 'steam', coverUrl: null, lastPlayed: '2026-12-03T19:00:00Z' },
  { id: 'demo:hollow', name: 'Hollow Peaks', store: 'epic', coverUrl: null, lastPlayed: '2026-11-30T12:00:00Z' },
  { id: 'demo:iron', name: 'Ironclad Arena', store: 'steam', coverUrl: null, lastPlayed: null },
  { id: 'demo:tide', name: 'Tidebreak', store: 'epic', coverUrl: null, lastPlayed: null },
  { id: 'demo:kart', name: 'Pixel Kart', store: 'custom', coverUrl: null, lastPlayed: null },
  { id: 'demo:orbit', name: 'Orbit Garden', store: 'steam', coverUrl: null, lastPlayed: null },
  { id: 'demo:ember', name: 'Ember & Ash', store: 'steam', coverUrl: null, lastPlayed: null },
];

const k = (id: string, label: string, icon: string, color: string, kind: DeckKey['kind'], arg?: string): DeckKey =>
  arg ? { id, label, icon, color, kind, arg } : { id, label, icon, color, kind };
export const DEMO_DECK: DeckKey[][] = [
  [
    k('k-mic', 'Mute mic', 'micOff', '#ff453a', 'mic'),
    k('k-play', 'Play / Pause', 'play', '#8e7cff', 'media', 'play'),
    k('k-next', 'Next', 'next', '#8e7cff', 'media', 'next'),
    k('k-volup', 'Volume +', 'volume', '#64d2ff', 'volume', 'up'),
    k('k-voldn', 'Volume −', 'volume', '#64d2ff', 'volume', 'down'),
    k('k-code', 'VS Code', 'terminal', '#0a84ff', 'app'),
    k('k-term', 'Terminal', 'terminal', '#30d158', 'app'),
    k('k-claude', 'Claude', 'spark', '#d97757', 'claude', 'tabdeck'),
    k('k-browser', 'Browser', 'globe', '#ff9f0a', 'app'),
    k('k-files', 'Files', 'folder', '#ffd60a', 'app'),
    k('k-shot', 'Screenshot', 'image', '#bf5af2', 'hotkey'),
    k('k-lock', 'Lock PC', 'lock', '#8e8e93', 'lock'),
    k('k-docs', 'Docs', 'link', '#64d2ff', 'url', 'https://github.com'),
    k('k-game', 'Starfall', 'games', '#ff375f', 'game', 'demo:starfall'),
    k('k-build', 'Build', 'bolt', '#ff9f0a', 'script'),
  ],
  [
    k('k-obs', 'Record', 'eye', '#ff453a', 'hotkey'),
    k('k-mute', 'Mute all', 'volume', '#8e8e93', 'volume', 'mute'),
    k('k-prev', 'Previous', 'prev', '#8e7cff', 'media', 'prev'),
  ],
];

const TASKS = [
  'Building the StandBy clock styles',
  'Adding long-press editing to the Home grid',
  'Writing tests for the WebSocket pairing',
  'Tuning the Prism wallpaper shader',
  'Reviewing the Steam library parser',
];

export function createMockTransport(seed = 42): Transport {
  const r = rng(seed);
  const msgs = hub<[ServerMsg]>();
  const status = hub<[Status, Via | undefined]>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let tick = 0;
  let cpu = 28, gpu = 46, ram = 58, cpuT = 54, gpuT = 61, down = 4.2e6, up = 6e5, fan = 1650;
  let media: NonNullable<Media> = { title: 'Midnight Static', artist: 'The Glass Hours', artworkDataUrl: null, playing: true, position: 64, duration: 214 };
  let claude: NonNullable<Claude> = {
    working: true, project: 'tabdeck', title: TASKS[0], model: 'claude-opus', tokensToday: 182_400, blockTokens: 84_000,
    blockResetsAt: new Date(Date.now() + 100 * 60_000).toISOString(),
  };
  let pages = DEMO_DECK;

  const emit = (m: ServerMsg) => msgs.emit(m);
  const stats = (): Stats => ({
    cpu: Math.round(cpu * 10) / 10, gpu: Math.round(gpu * 10) / 10, ram: Math.round(ram * 10) / 10,
    cpuTemp: Math.round(cpuT), gpuTemp: Math.round(gpuT), netDown: Math.round(down), netUp: Math.round(up),
    disk: 61, fanRpm: Math.round(fan), cpuName: 'Demo CPU · 8 cores', gpuName: 'Demo GPU',
  });

  const step = () => {
    tick++;
    const walk = (v: number, amp: number, lo: number, hi: number, pull: number) => clamp(v + (r() - 0.5) * amp + (pull - v) * 0.05, lo, hi);
    cpu = walk(cpu, 14, 2, 100, 30);
    gpu = walk(gpu, 12, 0, 100, 45);
    ram = walk(ram, 2, 20, 95, 58);
    cpuT = walk(cpuT, 2.5, 35, 95, 40 + cpu * 0.45);
    gpuT = walk(gpuT, 2, 35, 90, 45 + gpu * 0.35);
    down = Math.max(0, walk(down / 1e6, 3, 0, 80, 5) * 1e6);
    up = Math.max(0, walk(up / 1e6, 0.6, 0, 20, 0.6) * 1e6);
    fan = walk(fan, 120, 900, 3200, 1100 + cpu * 18);
    emit({ v: 1, t: 'stats', stats: stats() });
    if (media.playing) {
      media = { ...media, position: media.position + 1 };
      if (media.position >= media.duration) media = { ...media, position: 0 };
    }
    if (tick % 5 === 0) emit({ v: 1, t: 'media', media });
    if (tick % 7 === 0) {
      claude = {
        ...claude,
        working: tick % 63 < 49,
        title: TASKS[Math.floor(tick / 21) % TASKS.length],
        tokensToday: claude.tokensToday + Math.round(r() * 2400),
        blockTokens: claude.blockTokens + Math.round(r() * 1800),
      };
      emit({ v: 1, t: 'claude', claude });
    }
  };

  return {
    async connect() {
      status.emit('connecting', undefined);
      emit({ v: 1, t: 'hello', pcName: 'Demo Laptop' });
      emit({ v: 1, t: 'stats', stats: stats() });
      emit({ v: 1, t: 'claude', claude });
      emit({ v: 1, t: 'media', media });
      emit({ v: 1, t: 'games', games: DEMO_GAMES });
      emit({ v: 1, t: 'deck', pages });
      status.emit('connected', 'demo');
      if (timer) clearInterval(timer);
      timer = setInterval(step, 1000);
    },
    close() {
      if (timer) clearInterval(timer);
      timer = null;
      status.emit('offline', undefined);
    },
    send(m) {
      if (m.t === 'media.control') {
        if (m.cmd === 'play' || m.cmd === 'pause') media = { ...media, playing: m.cmd === 'play' };
        if (m.cmd === 'next' || m.cmd === 'prev') media = { ...media, position: 0, title: m.cmd === 'next' ? 'Afterglow Avenue' : 'Midnight Static' };
        emit({ v: 1, t: 'media', media });
      } else if (m.t === 'deck.save') {
        pages = m.pages;
        emit({ v: 1, t: 'deck', pages });
      } else if (m.t === 'games.list') {
        emit({ v: 1, t: 'games', games: DEMO_GAMES });
      }
    },
    onMessage: (cb) => msgs.on(cb),
    onStatus: (cb) => status.on(cb),
  };
}
