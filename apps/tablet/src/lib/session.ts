import type { ClientBody } from '@tabdeck/protocol';
import { useLive } from '../state/live';
import { useSettings } from '../state/settings';
import type { Transport } from '../transport/types';
import { createMockTransport } from '../transport/mock';
import { createWsTransport, type WsTransport } from '../transport/ws';
import { browserTryWs } from '../transport/connect';
import { mdns, udp } from '../transport/discovery';

let current: Transport | null = null;
let real: WsTransport | null = null;
let offs: (() => void)[] = [];

/** Swap the active transport (demo or a real laptop) and route its messages into the live store. */
export function useTransport(t: Transport) {
  stop();
  current = t;
  const live = useLive.getState();
  offs = [t.onMessage((m) => live.apply(m)), t.onStatus((s, via) => live.setStatus(s, via))];
  void t.connect();
}
export function stop() {
  for (const o of offs) o();
  offs = [];
  current?.close();
  current = null;
  real = null;
}
export function send(m: ClientBody) {
  current?.send(m);
}
export function startDemo() {
  useTransport(createMockTransport(Date.now() % 1000));
}

/** Connect to the real laptop: USB first, then the last laptop, then Wi-Fi discovery. */
export function startReal() {
  const settings = useSettings.getState;
  real = createWsTransport({
    deps: { tryWs: browserTryWs(), lastHost: () => settings().lastHost, mdns, udp },
    getToken: () => settings().token,
    saveToken: (token) => settings().set({ token }),
    saveHost: (lastHost) => settings().set({ lastHost }),
    onPcName: (pcName) => settings().set({ pcName }),
  });
  const r = real;
  useTransport(r);
  real = r;
}
export function connectNow() {
  if (real) void real.connect();
  else startReal();
}
/** Manual fallback: connect to a laptop by its IP address. */
export function connectTo(host: string) {
  useSettings.getState().set({ lastHost: host.trim() });
  startReal();
}
export function pair(code: string) {
  real?.pair(code);
}
export function forgetLaptop() {
  useSettings.getState().set({ token: null, lastHost: null, pcName: null });
  real?.forget();
  useLive.getState().reset();
}

/** The website demo and `?demo` always use demo data. */
export const isDemoBuild = () =>
  import.meta.env.VITE_DEMO === '1' || new URLSearchParams(location.search).has('demo');
