/**
 * Wi-Fi discovery through the app's native TabDeckNet plugin (Android NsdManager for mDNS, and a UDP broadcast
 * probe). In a plain browser there is no plugin and both return nothing.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

type NetPlugin = {
  discover(o: { timeoutMs: number }): Promise<{ hosts: string[] }>;
  probe(o: { timeoutMs: number }): Promise<{ hosts: string[] }>;
};
const TabDeckNet = registerPlugin<NetPlugin>('TabDeckNet');
const native = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('TabDeckNet');

const clean = (hosts: unknown): string[] =>
  Array.isArray(hosts) ? hosts.filter((h): h is string => typeof h === 'string' && /^[\w.:-]+$/.test(h)) : [];

export async function mdns(): Promise<string[]> {
  if (!native()) return [];
  try { return clean((await TabDeckNet.discover({ timeoutMs: 2500 })).hosts); } catch { return []; }
}
export async function udp(): Promise<string[]> {
  if (!native()) return [];
  try { return clean((await TabDeckNet.probe({ timeoutMs: 1500 })).hosts); } catch { return []; }
}
