/**
 * Wi-Fi discovery through the app's native TabDeckNet plugin (Android NsdManager for mDNS, and a UDP broadcast
 * probe). In a plain browser there is no plugin and both return nothing.
 */
type NetPlugin = {
  discover(o: { timeoutMs: number }): Promise<{ hosts: string[] }>;
  probe(o: { timeoutMs: number }): Promise<{ hosts: string[] }>;
};
const plugin = (): NetPlugin | undefined =>
  (globalThis as { Capacitor?: { Plugins?: { TabDeckNet?: NetPlugin } } }).Capacitor?.Plugins?.TabDeckNet;

const clean = (hosts: unknown): string[] =>
  Array.isArray(hosts) ? hosts.filter((h): h is string => typeof h === 'string' && /^[\w.:-]+$/.test(h)) : [];

export async function mdns(): Promise<string[]> {
  try { return clean((await plugin()?.discover({ timeoutMs: 2500 }))?.hosts); } catch { return []; }
}
export async function udp(): Promise<string[]> {
  try { return clean((await plugin()?.probe({ timeoutMs: 1500 }))?.hosts); } catch { return []; }
}
