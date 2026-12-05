import type { Battery } from '../lib/battery';
import type { ThemeId } from '../state/settings';

export type PowerMode = 'normal' | 'saver';

/** Saver when the tablet is at or below the threshold and not charging. Unknown battery → normal. */
export function powerMode(b: Battery, threshold: number): PowerMode {
  if (!b || b.charging) return 'normal';
  return b.level <= threshold ? 'saver' : 'normal';
}
export const usePowerMode = (b: Battery, threshold: number) => powerMode(b, threshold);

/** The theme actually shown: Pixel Arcade takes over in saver mode when auto power saving is on. */
export function effectiveTheme(chosen: ThemeId, mode: PowerMode, auto: boolean): ThemeId {
  return mode === 'saver' && auto ? 'pixel-arcade' : chosen;
}
