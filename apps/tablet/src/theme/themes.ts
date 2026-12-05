import type { ThemeId } from '../state/settings';

export const THEMES: { id: ThemeId; name: string; blurb: string }[] = [
  { id: 'glass-dark', name: 'Liquid Glass', blurb: 'Dark frosted glass over the live wallpaper' },
  { id: 'glass-light', name: 'Light glass', blurb: 'Bright glass, dark text' },
  { id: 'pixel-arcade', name: 'Pixel Arcade', blurb: '8-bit and easy on the battery' },
];

/** Tokens every theme must end up defining (its own block plus the base). */
export const REQUIRED_TOKENS = [
  '--font', '--font-display', '--bg', '--text', '--text-2', '--text-3', '--accent', '--green', '--orange', '--red', '--blur',
  '--glass-1', '--glass-2', '--glass-rim', '--glass-top', '--glass-shadow', '--fill', '--fill-2', '--separator', '--r-card', '--r-key',
];

/** What a theme does at runtime beyond colours. */
export function themeRuntime(id: ThemeId): { blur: boolean; maxFps: number; pixelScene: boolean } {
  if (id === 'pixel-arcade') return { blur: false, maxFps: 10, pixelScene: true };
  return { blur: true, maxFps: 60, pixelScene: false };
}
