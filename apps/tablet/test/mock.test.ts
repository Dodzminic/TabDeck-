import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerMsg } from '@tabdeck/protocol';
import { createMockTransport } from '../src/transport/mock';

describe('mock transport', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('mockEmitsStatsEverySecond', async () => {
    const t = createMockTransport(7);
    const got: ServerMsg[] = [];
    t.onMessage((m) => got.push(m));
    const statuses: string[] = [];
    t.onStatus((s, via) => statuses.push(`${s}:${via ?? ''}`));
    await t.connect();
    expect(statuses.at(-1)).toBe('connected:demo');
    const kinds = new Set(got.map((m) => m.t));
    for (const k of ['hello', 'stats', 'claude', 'media', 'games', 'deck']) expect(kinds.has(k as ServerMsg['t'])).toBe(true);
    const before = got.filter((m) => m.t === 'stats').length;
    vi.advanceTimersByTime(3000);
    expect(got.filter((m) => m.t === 'stats').length - before).toBe(3);
    t.close();
    vi.advanceTimersByTime(3000);
    expect(got.filter((m) => m.t === 'stats').length - before).toBe(3);
  });

  it('mockStatsStayInRange', async () => {
    const t = createMockTransport(1);
    const stats: number[] = [];
    t.onMessage((m) => m.t === 'stats' && m.stats.cpu !== null && stats.push(m.stats.cpu));
    await t.connect();
    vi.advanceTimersByTime(120_000);
    expect(Math.min(...stats)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...stats)).toBeLessThanOrEqual(100);
    t.close();
  });

  it('mockAnswersMediaControl', async () => {
    const t = createMockTransport(1);
    let media: ServerMsg | undefined;
    t.onMessage((m) => { if (m.t === 'media') media = m; });
    await t.connect();
    t.send({ t: 'media.control', cmd: 'pause' });
    expect(media && media.t === 'media' && media.media?.playing).toBe(false);
    t.close();
  });
});
