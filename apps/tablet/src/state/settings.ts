import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { WallpaperId } from '@tabdeck/wallpapers';

export type ThemeId = 'glass-dark' | 'glass-light' | 'pixel-arcade';
export type ClockStyle = 'bold' | 'classic' | 'rounded' | 'stacked' | 'pixel' | 'analog' | 'flip';
export type WallpaperChoice = WallpaperId | 'photo' | 'video';
export type StandbyWidget = 'claude' | 'music' | 'stats' | 'battery';
export type Motion = 'full' | 'reduced' | 'off';

export type Settings = {
  theme: ThemeId;
  accent: string;
  blur: number;
  motion: Motion;
  tilt: boolean;
  wallpaper: WallpaperChoice;
  wallpaperFps: number;
  homeDim: number;
  idleMs: number;
  standbyEnabled: boolean;
  clock: ClockStyle;
  clockWeight: number;
  clockTint: string;
  dim: number;
  standbyWallpaper: WallpaperChoice | 'black' | 'same';
  standbyWidgets: StandbyWidget[];
  nightTint: boolean;
  use24h: boolean;
  powerThreshold: number;
  autoPower: boolean;
  tempUnit: 'c' | 'f';
  weatherPlace: { name: string; lat: number; lon: number } | null;
  lastHost: string | null;
  token: string | null;
  pcName: string | null;
  demo: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'glass-dark',
  accent: '#8e7cff',
  blur: 28,
  motion: 'full',
  tilt: true,
  wallpaper: 'prism',
  wallpaperFps: 30,
  homeDim: 0,
  idleMs: 30000,
  standbyEnabled: true,
  clock: 'bold',
  clockWeight: 800,
  clockTint: '#ffffff',
  dim: 35,
  standbyWallpaper: 'eclipse',
  standbyWidgets: ['claude', 'music', 'stats', 'battery'],
  nightTint: true,
  use24h: false,
  powerThreshold: 20,
  autoPower: true,
  tempUnit: 'c',
  weatherPlace: null,
  lastHost: null,
  token: null,
  pcName: null,
  demo: false,
};

export const IDLE_OPTIONS = [15000, 30000, 60000, 300000] as const;
export const ACCENTS = ['#8e7cff', '#64d2ff', '#30d158', '#ff9f0a', '#ff375f', '#ff6ac1', '#ffd60a', '#f5f5f7'];

type Store = Settings & { set(p: Partial<Settings>): void; reset(): void };

export const useSettings = create<Store>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (p) => set(p),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'tabdeck.settings',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ set: _s, reset: _r, ...rest }) => rest,
    },
  ),
);
