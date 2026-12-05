import { create } from 'zustand';
import type { Claude, DeckKey, Game, Media, ServerMsg, Stats } from '@tabdeck/protocol';
import type { Status, Via } from '../transport/types';

export type Sample = { t: number; cpu: number | null; gpu: number | null; ram: number | null; down: number | null; up: number | null; cpuTemp: number | null; gpuTemp: number | null };

type Live = {
  status: Status;
  via: Via | null;
  stale: boolean;
  pcName: string | null;
  stats: Stats | null;
  history: Sample[];
  claude: Claude;
  claudeKnown: boolean;
  media: Media;
  games: Game[];
  deck: DeckKey[][];
  lastError: string | null;
  apply(m: ServerMsg): void;
  setStatus(s: Status, via?: Via): void;
  reset(): void;
};

const initial = {
  status: 'offline' as Status,
  via: null,
  stale: true,
  pcName: null,
  stats: null,
  history: [] as Sample[],
  claude: null,
  claudeKnown: false,
  media: null,
  games: [] as Game[],
  deck: [] as DeckKey[][],
  lastError: null,
};

export const useLive = create<Live>()((set, get) => ({
  ...initial,
  apply(m) {
    switch (m.t) {
      case 'hello': case 'paired': set({ pcName: m.pcName, lastError: null }); break;
      case 'stats': {
        const s = m.stats;
        const sample: Sample = { t: Date.now(), cpu: s.cpu, gpu: s.gpu, ram: s.ram, down: s.netDown, up: s.netUp, cpuTemp: s.cpuTemp, gpuTemp: s.gpuTemp };
        set({ stats: s, history: [...get().history, sample].slice(-60) });
        break;
      }
      case 'claude': set({ claude: m.claude, claudeKnown: true }); break;
      case 'media': set({ media: m.media }); break;
      case 'games': set({ games: m.games }); break;
      case 'deck': set({ deck: m.pages }); break;
      case 'error': set({ lastError: m.code }); break;
      default: break;
    }
  },
  setStatus(s, via) {
    set({ status: s, stale: s !== 'connected', ...(via ? { via } : s === 'offline' ? { via: null } : {}) });
  },
  reset() { set({ ...initial }); },
}));
