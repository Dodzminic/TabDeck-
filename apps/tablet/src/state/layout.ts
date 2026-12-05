import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Size } from '@tabdeck/ui';

export type WidgetType = 'clock' | 'weather' | 'stats' | 'claude' | 'music' | 'deck' | 'games' | 'battery' | 'timer' | 'calendar' | 'network';

/** One widget on a Home page. `at` keeps a position per column count, so rotating back restores the layout. */
export type WidgetInst = { id: string; type: WidgetType; size: Size; at?: Record<number, { x: number; y: number }> };

const w = (id: string, type: WidgetType, size: Size, x: number, y: number): WidgetInst => ({ id, type, size, at: { 12: { x, y } } });

export const DEFAULT_PAGES: WidgetInst[][] = [
  [
    w('clock-1', 'clock', 'L', 0, 0),
    w('stats-1', 'stats', 'M', 6, 0),
    w('claude-1', 'claude', 'M', 6, 2),
    w('music-1', 'music', 'M', 0, 4),
    w('deck-1', 'deck', 'M', 6, 4),
  ],
  [
    w('games-1', 'games', 'XL', 0, 0),
    w('calendar-1', 'calendar', 'S', 0, 4),
    w('weather-1', 'weather', 'S', 3, 4),
    w('battery-1', 'battery', 'S', 6, 4),
    w('timer-1', 'timer', 'S', 9, 4),
  ],
];

type Layout = {
  pages: WidgetInst[][];
  setPages(p: WidgetInst[][]): void;
  reset(): void;
};

export const useLayout = create<Layout>()(
  persist(
    (set) => ({
      pages: DEFAULT_PAGES,
      setPages: (pages) => set({ pages }),
      reset: () => set({ pages: DEFAULT_PAGES }),
    }),
    { name: 'tabdeck.layout', version: 1, storage: createJSONStorage(() => localStorage), partialize: ({ pages }) => ({ pages }) },
  ),
);
