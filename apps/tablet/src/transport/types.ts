import type { ClientBody, ServerMsg } from '@tabdeck/protocol';

export type Status = 'connecting' | 'connected' | 'reconnecting' | 'offline' | 'pairing';
export type Via = 'usb' | 'wifi' | 'demo';

export interface Transport {
  connect(): Promise<void>;
  close(): void;
  send(m: ClientBody): void;
  onMessage(cb: (m: ServerMsg) => void): () => void;
  onStatus(cb: (s: Status, via?: Via) => void): () => void;
}

/** Tiny event hub shared by transports. */
export function hub<T extends unknown[]>() {
  const subs = new Set<(...a: T) => void>();
  return {
    on(cb: (...a: T) => void) { subs.add(cb); return () => void subs.delete(cb); },
    emit(...a: T) { for (const s of [...subs]) s(...a); },
  };
}
