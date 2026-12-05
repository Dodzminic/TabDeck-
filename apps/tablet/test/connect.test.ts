import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerMsg } from '@tabdeck/protocol';
import { backoffMs, connect, type ConnectDeps, type Socket } from '../src/transport/connect';
import { createWsTransport } from '../src/transport/ws';
import { useLive } from '../src/state/live';

class FakeSocket implements Socket {
  sent: string[] = [];
  closed = false;
  onmessage: ((data: string) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(public url: string) {}
  send(s: string) { this.sent.push(s); }
  close() { if (!this.closed) { this.closed = true; this.onclose?.(); } }
  serve(m: ServerMsg) { this.onmessage?.(JSON.stringify(m)); }
  last() { return JSON.parse(this.sent.at(-1)!); }
}

function deps(reachable: string[], over: Partial<ConnectDeps> = {}) {
  const tried: string[] = [];
  const sockets: FakeSocket[] = [];
  const d: ConnectDeps = {
    tryWs: async (url) => { tried.push(url); if (!reachable.includes(url)) return null; const s = new FakeSocket(url); sockets.push(s); return s; },
    lastHost: () => null,
    mdns: async () => [],
    udp: async () => [],
    ...over,
  };
  return { d, tried, sockets };
}

describe('connect order', () => {
  it('triesUsbLoopbackFirst', async () => {
    const { d, tried } = deps(['ws://127.0.0.1:47800'], { lastHost: () => '192.168.1.20' });
    const r = await connect(d);
    expect(r?.via).toBe('usb');
    expect(tried).toEqual(['ws://127.0.0.1:47800']);
  });

  it('thenLastHost', async () => {
    const { d, tried } = deps(['ws://192.168.1.20:47800'], { lastHost: () => '192.168.1.20' });
    const r = await connect(d);
    expect(r).toMatchObject({ url: 'ws://192.168.1.20:47800', via: 'wifi' });
    expect(tried).toEqual(['ws://127.0.0.1:47800', 'ws://192.168.1.20:47800']);
  });

  it('thenMdnsThenUdp', async () => {
    const mdns = vi.fn(async () => ['192.168.1.30']);
    const udp = vi.fn(async () => ['192.168.1.40']);
    const { d, tried } = deps(['ws://192.168.1.40:47800'], { mdns, udp });
    const r = await connect(d);
    expect(r?.url).toBe('ws://192.168.1.40:47800');
    expect(tried).toEqual(['ws://127.0.0.1:47800', 'ws://192.168.1.30:47800', 'ws://192.168.1.40:47800']);
    expect(mdns.mock.invocationCallOrder[0]).toBeLessThan(udp.mock.invocationCallOrder[0]);
  });

  it('returnsNullWhenNothingAnswers', async () => {
    const { d } = deps([]);
    expect(await connect(d)).toBeNull();
  });

  it('backoffIs1248Then15', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(backoffMs)).toEqual([1000, 2000, 4000, 8000, 15000, 15000, 15000]);
  });
});

describe('ws transport', () => {
  beforeEach(() => { vi.useFakeTimers(); useLive.getState().reset(); });
  afterEach(() => vi.useRealTimers());

  const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

  it('reconnectsWithBackoffAndKeepsLastValues', async () => {
    let up = true;
    const { d, sockets } = deps([]);
    d.tryWs = async (url) => { if (!up || url !== 'ws://127.0.0.1:47800') return null; const s = new FakeSocket(url); sockets.push(s); return s; };
    let token: string | null = 'tok';
    const t = createWsTransport({ deps: d, getToken: () => token, saveToken: (x) => { token = x; }, saveHost: () => {} });
    const live = useLive.getState();
    t.onMessage((m) => live.apply(m));
    t.onStatus((s, via) => live.setStatus(s, via));
    await t.connect();
    await flush();
    expect(useLive.getState().status).toBe('connected');
    sockets[0].serve({ v: 1, t: 'stats', stats: { cpu: 42, gpu: null, ram: 50, cpuTemp: null, gpuTemp: null, netDown: null, netUp: null, disk: null, fanRpm: null, cpuName: null, gpuName: null } });
    up = false;
    sockets[0].close();
    await flush();
    expect(useLive.getState().status).toBe('reconnecting');
    expect(useLive.getState().stats?.cpu).toBe(42);
    const attempts: number[] = [];
    const before = sockets.length;
    d.tryWs = async (url) => { attempts.push(Date.now()); if (!up || url !== 'ws://127.0.0.1:47800') return null; const s = new FakeSocket(url); sockets.push(s); return s; };
    const start = Date.now();
    for (let i = 0; i < 60; i++) { await vi.advanceTimersByTimeAsync(1000); }
    const gaps = attempts.map((a, i) => a - (i ? attempts[i - 1] : start));
    expect(gaps.slice(0, 6)).toEqual([1000, 2000, 4000, 8000, 15000, 15000]);
    expect(sockets.length).toBe(before);
    up = true;
    await vi.advanceTimersByTimeAsync(15000);
    await flush();
    expect(useLive.getState().status).toBe('connected');
    expect(useLive.getState().stats?.cpu).toBe(42);
    t.close();
  });

  it('authenticatesWithTokenOnConnect', async () => {
    const { d, sockets } = deps(['ws://127.0.0.1:47800']);
    const t = createWsTransport({ deps: d, getToken: () => 'tok', saveToken: () => {}, saveHost: () => {} });
    await t.connect();
    await flush();
    expect(sockets[0].last()).toEqual({ v: 1, token: 'tok', t: 'ping' });
    t.send({ t: 'action.run', keyId: 'k1' });
    expect(sockets[0].last()).toEqual({ v: 1, token: 'tok', t: 'action.run', keyId: 'k1' });
    t.close();
  });

  it('heartbeatDeclaresDeadAfter12sOfSilence', async () => {
    const { d, sockets } = deps(['ws://127.0.0.1:47800']);
    const statuses: string[] = [];
    const t = createWsTransport({ deps: d, getToken: () => 'tok', saveToken: () => {}, saveHost: () => {} });
    t.onStatus((s) => statuses.push(s));
    await t.connect();
    await flush();
    await vi.advanceTimersByTimeAsync(5000);
    expect(sockets[0].sent.filter((x) => x.includes('"ping"')).length).toBeGreaterThanOrEqual(2);
    await vi.advanceTimersByTimeAsync(8000);
    expect(sockets[0].closed).toBe(true);
    expect(statuses).toContain('reconnecting');
    t.close();
  });

  it('pairingStoresToken', async () => {
    const { d, sockets } = deps(['ws://192.168.1.20:47800'], { lastHost: () => null, mdns: async () => ['192.168.1.20'] });
    let token: string | null = null;
    let host: string | null = null;
    const statuses: string[] = [];
    const t = createWsTransport({ deps: d, getToken: () => token, saveToken: (x) => { token = x; }, saveHost: (h) => { host = h; } });
    t.onStatus((s) => statuses.push(s));
    await t.connect();
    await flush();
    expect(statuses.at(-1)).toBe('pairing');
    t.pair('123456');
    expect(sockets[0].last()).toEqual({ v: 1, token: '', t: 'pair', code: '123456' });
    sockets[0].serve({ v: 1, t: 'paired', token: 'new-token', pcName: 'DODZ' });
    expect(token).toBe('new-token');
    expect(host).toBe('192.168.1.20');
    expect(sockets[0].last()).toEqual({ v: 1, token: 'new-token', t: 'ping' });
    expect(statuses.at(-1)).toBe('connected');
    t.close();
  });

  it('unauthorizedReturnsToPair', async () => {
    const { d, sockets } = deps(['ws://127.0.0.1:47800']);
    let token: string | null = 'stale';
    const statuses: string[] = [];
    const t = createWsTransport({ deps: d, getToken: () => token, saveToken: (x) => { token = x; }, saveHost: () => {} });
    t.onStatus((s) => statuses.push(s));
    await t.connect();
    await flush();
    sockets[0].serve({ v: 1, t: 'error', code: 'unauthorized' });
    expect(token).toBeNull();
    expect(statuses.at(-1)).toBe('pairing');
    expect(sockets[0].closed).toBe(false);
    t.close();
  });
});
