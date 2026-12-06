/** Talks to the Rust side. Outside the app (a plain browser) it uses sample data so the window can be previewed. */
import type { DeckKey } from '@tabdeck/protocol';

export type Action =
  | { type: 'app'; path: string; args: string[] }
  | { type: 'hotkey'; keys: string[] }
  | { type: 'script'; program: string; args: string[] }
  | { type: 'url'; url: string }
  | { type: 'media'; key: string }
  | { type: 'volume'; op: string }
  | { type: 'mic' }
  | { type: 'lock' }
  | { type: 'game'; id: string }
  | { type: 'claude'; project: string | null };
export type KeyDef = DeckKey & { action?: Action };
export type Status = {
  pcName: string;
  port: number;
  addresses: string[];
  adb: boolean;
  usbDevices: string[];
  mdns: boolean;
  paired: number;
  connected: number;
  code: string | null;
  secondsLeft: number;
  version: string;
};

const inApp = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (inApp) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke<T>(cmd, args);
  }
  return sample(cmd, args) as T;
}

export const api = {
  status: () => call<Status>('status'),
  startPairing: () => call<string>('start_pairing'),
  cancelPairing: () => call<void>('cancel_pairing'),
  forgetTablets: () => call<void>('forget_tablets'),
  deck: () => call<KeyDef[][]>('deck'),
  setKeyAction: (keyId: string, action: Action | null) => call<void>('set_key_action', { keyId, action }),
  testKey: (keyId: string) => call<void>('test_key', { keyId }),
  installUsbTools: () => call<string>('install_usb_tools'),
};

export async function pickProgram(): Promise<string | null> {
  if (!inApp) return 'C:\\Program Files\\Example\\example.exe';
  const { open } = await import('@tauri-apps/plugin-dialog');
  const p = await open({ multiple: false, directory: false, filters: [{ name: 'Programs and shortcuts', extensions: ['exe', 'lnk', 'bat', 'cmd', 'url'] }] });
  return typeof p === 'string' ? p : null;
}

export const autostart = {
  async get(): Promise<boolean> {
    if (!inApp) return demo.autostart;
    const { isEnabled } = await import('@tauri-apps/plugin-autostart');
    return isEnabled();
  },
  async set(on: boolean) {
    if (!inApp) { demo.autostart = on; return; }
    const m = await import('@tauri-apps/plugin-autostart');
    await (on ? m.enable() : m.disable());
  },
};

// ── Preview data (browser only) ─────────────────────────────
const demo = {
  autostart: true,
  code: null as string | null,
  until: 0,
  paired: 1,
  deck: [[
    { id: 'k1', label: 'Spotify', icon: 'music', color: '#30d158', kind: 'app', action: { type: 'app', path: 'C:\\Users\\me\\AppData\\Roaming\\Spotify\\Spotify.exe', args: [] } },
    { id: 'k2', label: 'Mute Discord', icon: 'mic', color: '#5e5ce6', kind: 'hotkey', action: { type: 'hotkey', keys: ['ctrl', 'shift', 'm'] } },
    { id: 'k3', label: 'Backup', icon: 'terminal', color: '#ff9f0a', kind: 'script' },
    { id: 'k4', label: 'Louder', icon: 'volume', color: '#0a84ff', kind: 'volume', action: { type: 'volume', op: 'up' } },
    { id: 'k5', label: 'Docs', icon: 'globe', color: '#64d2ff', kind: 'url', arg: 'https://example.com', action: { type: 'url', url: 'https://example.com' } },
  ]] as KeyDef[][],
};

function sample(cmd: string, args?: Record<string, unknown>): unknown {
  const left = Math.max(0, Math.round((demo.until - Date.now()) / 1000));
  if (left === 0) demo.code = null;
  switch (cmd) {
    case 'status':
      return { pcName: 'DESK-LAPTOP', port: 47800, addresses: ['192.168.1.20'], adb: false, usbDevices: [], mdns: true, paired: demo.paired, connected: demo.paired ? 1 : 0, code: demo.code, secondsLeft: left, version: '2.0.0' } satisfies Status;
    case 'start_pairing':
      demo.code = String(Math.floor(100000 + Math.random() * 900000));
      demo.until = Date.now() + 120_000;
      return demo.code;
    case 'cancel_pairing':
      demo.code = null;
      return null;
    case 'forget_tablets':
      demo.paired = 0;
      return null;
    case 'deck':
      return structuredClone(demo.deck);
    case 'set_key_action': {
      const k = demo.deck.flat().find((x) => x.id === args?.keyId);
      if (k) k.action = (args?.action as Action | null) ?? undefined;
      return null;
    }
    case 'install_usb_tools':
      return new Promise((r) => setTimeout(() => r('C:\\Users\\me\\AppData\\Local\\TabDeck\\platform-tools\\adb.exe'), 1200));
    default:
      return null;
  }
}
