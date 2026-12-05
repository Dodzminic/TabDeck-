import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useIdle } from '../src/standby/useIdle';
import { burnInOffset, isNight } from '../src/standby/burnIn';

describe('standby', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('idleAfter30sByDefault', () => {
    const { result } = renderHook(() => useIdle(30000));
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(29_000); });
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(1_500); });
    expect(result.current).toBe(true);
  });

  it('touchResetsIdle', () => {
    const { result } = renderHook(() => useIdle(15000));
    act(() => { vi.advanceTimersByTime(10_000); });
    act(() => { window.dispatchEvent(new Event('pointerdown')); });
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(6_000); });
    expect(result.current).toBe(true);
    act(() => { window.dispatchEvent(new Event('pointerdown')); });
    expect(result.current).toBe(false);
  });

  it('disabledNeverGoesIdle', () => {
    const { result } = renderHook(() => useIdle(15000, false));
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(result.current).toBe(false);
  });

  it('burnInStaysWithin6px', () => {
    const seen = new Set<string>();
    for (let m = 0; m < 24 * 60; m++) {
      const o = burnInOffset(m);
      expect(Math.abs(o.x)).toBeLessThanOrEqual(6);
      expect(Math.abs(o.y)).toBeLessThanOrEqual(6);
      seen.add(`${o.x},${o.y}`);
      expect(burnInOffset(m)).toEqual(o);
    }
    expect(seen.size).toBeGreaterThan(8);
  });

  it('nightTintBetween2230and0630', () => {
    const at = (h: number, m: number) => new Date(2026, 11, 5, h, m);
    expect(isNight(at(22, 29))).toBe(false);
    expect(isNight(at(22, 30))).toBe(true);
    expect(isNight(at(2, 0))).toBe(true);
    expect(isNight(at(6, 29))).toBe(true);
    expect(isNight(at(6, 30))).toBe(false);
    expect(isNight(at(12, 0))).toBe(false);
  });
});
