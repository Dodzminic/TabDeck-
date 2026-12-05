import type { ClientBody } from '@tabdeck/protocol';
import { useLive } from '../state/live';
import type { Transport } from '../transport/types';
import { createMockTransport } from '../transport/mock';

let current: Transport | null = null;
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
}
export function send(m: ClientBody) {
  current?.send(m);
}
export function startDemo() {
  useTransport(createMockTransport(Date.now() % 1000));
}
/** The website demo and `?demo` always use demo data. */
export const isDemoBuild = () =>
  import.meta.env.VITE_DEMO === '1' || new URLSearchParams(location.search).has('demo');
