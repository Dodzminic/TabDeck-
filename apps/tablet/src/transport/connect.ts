import { PORT } from '@tabdeck/protocol';

/** The minimal socket the transport needs; real WebSockets are wrapped to fit. */
export interface Socket {
  send(data: string): void;
  close(): void;
  onmessage: ((data: string) => void) | null;
  onclose: (() => void) | null;
}

export type ConnectDeps = {
  /** Opens a socket and resolves when it's open, or null if nothing answers in time. */
  tryWs(url: string): Promise<Socket | null>;
  lastHost(): string | null;
  mdns(): Promise<string[]>;
  udp(): Promise<string[]>;
};

export type Found = { url: string; via: 'usb' | 'wifi'; socket: Socket };

export const wsUrl = (host: string) => `ws://${host}:${PORT}`;
export const USB_URL = wsUrl('127.0.0.1');

/**
 * One-tap connect, in order: USB (the laptop runs `adb reverse`, so the tablet's own loopback reaches it), the last
 * laptop that worked, then laptops found on Wi-Fi by mDNS, then by a UDP broadcast.
 */
export async function connect(d: ConnectDeps): Promise<Found | null> {
  const usb = await d.tryWs(USB_URL);
  if (usb) return { url: USB_URL, via: 'usb', socket: usb };
  const tried = new Set<string>();
  const attempt = async (host: string): Promise<Found | null> => {
    if (tried.has(host)) return null;
    tried.add(host);
    const url = wsUrl(host);
    const s = await d.tryWs(url);
    return s ? { url, via: 'wifi', socket: s } : null;
  };
  const last = d.lastHost();
  if (last) { const r = await attempt(last); if (r) return r; }
  for (const h of await d.mdns().catch(() => [])) { const r = await attempt(h); if (r) return r; }
  for (const h of await d.udp().catch(() => [])) { const r = await attempt(h); if (r) return r; }
  return null;
}

/** Reconnect delays: 1, 2, 4, 8, then 15 s forever. */
export function backoffMs(attempt: number): number {
  return Math.min(15, 2 ** Math.max(0, attempt)) * 1000;
}

/** Wraps a browser WebSocket: resolves once open, or null after `timeoutMs` or an error. */
export function browserTryWs(timeoutMs = 1800) {
  return (url: string) =>
    new Promise<Socket | null>((resolve) => {
      let done = false;
      let ws: WebSocket;
      try { ws = new WebSocket(url); } catch { resolve(null); return; }
      const finish = (v: Socket | null) => { if (!done) { done = true; clearTimeout(t); resolve(v); } };
      const t = setTimeout(() => { try { ws.close(); } catch { /* closing a half-open socket */ } finish(null); }, timeoutMs);
      ws.onerror = () => finish(null);
      ws.onopen = () => {
        const sock: Socket = {
          send: (d) => { if (ws.readyState === WebSocket.OPEN) ws.send(d); },
          close: () => ws.close(),
          onmessage: null,
          onclose: null,
        };
        ws.onmessage = (e) => sock.onmessage?.(typeof e.data === 'string' ? e.data : '');
        ws.onclose = () => sock.onclose?.();
        finish(sock);
      };
    });
}
