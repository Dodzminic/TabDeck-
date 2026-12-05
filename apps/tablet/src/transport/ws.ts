import { parseServerMsg, type ClientBody, type ServerMsg } from '@tabdeck/protocol';
import { backoffMs, connect, type ConnectDeps, type Socket } from './connect';
import { hub, type Status, type Transport, type Via } from './types';

export type WsTransport = Transport & { pair(code: string): void; forget(): void };

type Opts = {
  deps: ConnectDeps;
  getToken(): string | null;
  saveToken(t: string | null): void;
  saveHost(h: string): void;
  onPcName?(name: string): void;
};

const PING_EVERY = 5000;
const DEAD_AFTER = 12000;

/**
 * The real laptop connection. Authenticates with the stored pairing token (a `ping` carrying it), keeps a heartbeat,
 * and reconnects with backoff when the laptop goes away. Last values stay in the live store meanwhile.
 */
export function createWsTransport(o: Opts): WsTransport {
  const msgs = hub<[ServerMsg]>();
  const status = hub<[Status, Via | undefined]>();
  let sock: Socket | null = null;
  let url = '';
  let via: Via = 'wifi';
  let attempt = 0;
  let everConnected = false;
  let stopped = true;
  let busy = false;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let beat: ReturnType<typeof setInterval> | null = null;
  let lastSeen = 0;
  let lastPing = 0;

  const raw = (token: string, body: ClientBody) => sock?.send(JSON.stringify({ v: 1, token, ...body }));
  const ping = () => { const t = o.getToken(); if (t) { raw(t, { t: 'ping' }); lastPing = Date.now(); } };

  const stopBeat = () => { if (beat) clearInterval(beat); beat = null; };
  const startBeat = () => {
    stopBeat();
    beat = setInterval(() => {
      const now = Date.now();
      if (now - lastSeen > DEAD_AFTER) { sock?.close(); return; }
      if (now - lastPing >= PING_EVERY) ping();
    }, 1000);
  };

  const scheduleRetry = () => {
    if (stopped) return;
    if (retry) clearTimeout(retry);
    retry = setTimeout(() => { retry = null; void tryOnce(); }, backoffMs(attempt++));
  };

  const onMessage = (data: string) => {
    lastSeen = Date.now();
    const m = parseServerMsg(data);
    if (!m) return;
    if (m.t === 'paired') {
      o.saveToken(m.token);
      const host = new URL(url.replace(/^ws/, 'http')).hostname;
      if (host !== '127.0.0.1') o.saveHost(host);
      o.onPcName?.(m.pcName);
      ping();
      everConnected = true;
      status.emit('connected', via);
    } else if (m.t === 'error' && m.code === 'unauthorized') {
      o.saveToken(null);
      status.emit('pairing', via);
    }
    msgs.emit(m);
  };

  const attach = (s: Socket, u: string, v: Via) => {
    sock = s;
    url = u;
    via = v;
    attempt = 0;
    lastSeen = Date.now();
    s.onmessage = onMessage;
    s.onclose = () => {
      if (sock !== s) return;
      sock = null;
      stopBeat();
      if (stopped) return;
      status.emit(everConnected ? 'reconnecting' : 'offline', undefined);
      scheduleRetry();
    };
    startBeat();
    if (o.getToken()) {
      ping();
      everConnected = true;
      status.emit('connected', via);
    } else {
      status.emit('pairing', via);
    }
  };

  const tryOnce = async () => {
    if (stopped || busy || sock) return;
    busy = true;
    try {
      const r = await connect(o.deps);
      if (stopped) { r?.socket.close(); return; }
      if (r) attach(r.socket, r.url, r.via);
      else {
        status.emit(everConnected ? 'reconnecting' : 'offline', undefined);
        scheduleRetry();
      }
    } finally {
      busy = false;
    }
  };

  return {
    async connect() {
      stopped = false;
      attempt = 0;
      if (retry) { clearTimeout(retry); retry = null; }
      if (sock) return;
      status.emit(everConnected ? 'reconnecting' : 'connecting', undefined);
      await tryOnce();
    },
    close() {
      stopped = true;
      if (retry) clearTimeout(retry);
      retry = null;
      stopBeat();
      const s = sock;
      sock = null;
      s?.close();
      status.emit('offline', undefined);
    },
    send(body) {
      const t = o.getToken();
      if (t) raw(t, body);
    },
    pair(code) {
      raw('', { t: 'pair', code });
    },
    forget() {
      o.saveToken(null);
      this.close();
    },
    onMessage: (cb) => msgs.on(cb),
    onStatus: (cb) => status.on(cb),
  };
}
