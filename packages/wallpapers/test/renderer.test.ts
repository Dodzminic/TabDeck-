import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWallpaper, frameInterval, WALLPAPERS, type WallpaperId } from '../src/index';

/** A WebGL2 stand-in: every method is a no-op that returns something truthy. */
function fakeGl() {
  const target: Record<string, unknown> = {
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: () => ({}),
    isContextLost: () => false,
    drawingBufferWidth: 100,
    drawingBufferHeight: 100,
  };
  return new Proxy(target, { get: (t, k: string) => (k in t ? t[k] : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? 1 : () => ({})) });
}

describe('wallpapers', () => {
  let raf: ReturnType<typeof vi.fn>;
  let caf: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    let id = 0;
    raf = vi.fn(() => ++id);
    caf = vi.fn();
    vi.stubGlobal('requestAnimationFrame', raf);
    vi.stubGlobal('cancelAnimationFrame', caf);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('registryHasAllIds', () => {
    const ids: WallpaperId[] = ['prism', 'chrome', 'glass-pills', 'eclipse', 'eclipse-mono', 'contour', 'tubes', 'aurora'];
    expect(WALLPAPERS.map((w) => w.id).sort()).toEqual([...ids].sort());
    for (const w of WALLPAPERS) {
      expect(w.name.length).toBeGreaterThan(0);
      expect(w.fallback).toMatch(/\.webp/);
      expect(w.frag).toContain('void main');
    }
  });

  it('frameIntervalClamps', () => {
    expect(frameInterval(0)).toBe(1000);
    expect(frameInterval(-5)).toBe(1000);
    expect(frameInterval(120)).toBeCloseTo(16.67, 1);
    expect(frameInterval(30)).toBeCloseTo(33.33, 1);
  });

  it('fallsBackWithoutWebGL2', () => {
    const host = document.createElement('div');
    const canvas = document.createElement('canvas');
    host.appendChild(canvas);
    canvas.getContext = (() => null) as never;
    const w = createWallpaper(canvas, { id: 'prism', fps: 30 });
    expect(canvas.style.display).toBe('none');
    const img = host.querySelector('img');
    expect(img).not.toBeNull();
    expect(img!.getAttribute('src')).toMatch(/prism/);
    expect(raf).not.toHaveBeenCalled();
    w.setId('eclipse');
    expect(host.querySelector('img')!.getAttribute('src')).toMatch(/eclipse/);
    w.destroy();
    expect(host.querySelector('img')).toBeNull();
  });

  it('pauseStopsRaf', () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    canvas.getContext = (() => fakeGl()) as never;
    const w = createWallpaper(canvas, { id: 'aurora', fps: 30 });
    expect(raf).toHaveBeenCalledTimes(1);
    w.pause();
    expect(caf).toHaveBeenCalled();
    const calls = raf.mock.calls.length;
    const tick = raf.mock.calls[0][0] as FrameRequestCallback;
    tick(1000);
    expect(raf.mock.calls.length).toBe(calls);
    w.resume();
    expect(raf.mock.calls.length).toBe(calls + 1);
    w.destroy();
  });

  it('reportsSlowWhenFpsStaysLowFor3s', () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    canvas.getContext = (() => fakeGl()) as never;
    const w = createWallpaper(canvas, { id: 'contour', fps: 30 });
    const slow = vi.fn();
    w.onSlow(slow);
    // Deliver one frame every 100 ms (10 fps) for 4 s while 30 fps was asked.
    for (let t = 0; t <= 4000; t += 100) (raf.mock.calls.at(-1)![0] as FrameRequestCallback)(t);
    expect(slow).toHaveBeenCalledTimes(1);
    w.destroy();
  });

  it('doesNotReportSlowAtTargetFps', () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    canvas.getContext = (() => fakeGl()) as never;
    const w = createWallpaper(canvas, { id: 'contour', fps: 30 });
    const slow = vi.fn();
    w.onSlow(slow);
    for (let t = 0; t <= 5000; t += 1000 / 60) (raf.mock.calls.at(-1)![0] as FrameRequestCallback)(t);
    expect(slow).not.toHaveBeenCalled();
    w.destroy();
  });
});
