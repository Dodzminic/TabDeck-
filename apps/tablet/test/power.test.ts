import { describe, expect, it } from 'vitest';
import { powerMode, effectiveTheme } from '../src/theme/usePowerMode';

describe('power saving', () => {
  it('saverAtOrBelowThresholdWhenNotCharging', () => {
    expect(powerMode({ level: 20, charging: false }, 20)).toBe('saver');
    expect(powerMode({ level: 5, charging: false }, 20)).toBe('saver');
    expect(powerMode({ level: 21, charging: false }, 20)).toBe('normal');
  });
  it('normalWhileCharging', () => {
    expect(powerMode({ level: 3, charging: true }, 20)).toBe('normal');
  });
  it('normalWhenBatteryUnknown', () => {
    expect(powerMode(null, 20)).toBe('normal');
  });
  it('saverSwitchesToPixelArcadeOnlyWhenAutoIsOn', () => {
    expect(effectiveTheme('glass-dark', 'saver', true)).toBe('pixel-arcade');
    expect(effectiveTheme('glass-dark', 'saver', false)).toBe('glass-dark');
    expect(effectiveTheme('glass-light', 'normal', true)).toBe('glass-light');
  });
});
