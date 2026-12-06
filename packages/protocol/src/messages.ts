export const PROTOCOL_VERSION = 1 as const;
export const PORT = 47800;
export const DISCOVERY_PORT = 47801;
export const MDNS_SERVICE = '_tabdeck._tcp.local.';

/** Laptop stats. Anything the laptop can't read is null and shows as "—". */
export type Stats = {
  cpu: number | null;
  gpu: number | null;
  ram: number | null;
  cpuTemp: number | null;
  gpuTemp: number | null;
  netDown: number | null;
  netUp: number | null;
  disk: number | null;
  fanRpm: number | null;
  cpuName: string | null;
  gpuName: string | null;
};

export type Claude = {
  working: boolean;
  project: string;
  title: string;
  model: string | null;
  tokensToday: number;
  blockTokens: number;
  blockResetsAt: string | null;
} | null;

export type Media = {
  title: string;
  artist: string;
  artworkDataUrl: string | null;
  playing: boolean;
  position: number;
  duration: number;
} | null;

export type GameStore = 'steam' | 'epic' | 'custom';
export type Game = { id: string; name: string; store: GameStore; coverUrl: string | null; lastPlayed: string | null };

export const DECK_KINDS = ['app', 'url', 'hotkey', 'media', 'volume', 'mic', 'lock', 'script', 'game', 'claude'] as const;
export type DeckKind = (typeof DECK_KINDS)[number];
/** What the tablet knows about a key. The action itself lives only on the laptop. */
export type DeckKey = {
  id: string;
  label: string;
  icon: string;
  color: string;
  kind: DeckKind;
  /**
   * Optional target the tablet may set for safe kinds only (url, media, volume, game, claude). The laptop validates
   * it; app paths, hotkeys and scripts are only ever set on the laptop.
   */
  arg?: string;
  /** Optional picture shown instead of the icon: a small PNG, JPEG or WebP as a base64 data URL (see isKeyImage). */
  image?: string;
};

export type ErrorCode = 'unauthorized' | 'unknown_key' | 'bad_request';

export type ServerBody =
  | { t: 'hello'; pcName: string }
  | { t: 'stats'; stats: Stats }
  | { t: 'claude'; claude: Claude }
  | { t: 'media'; media: Media }
  | { t: 'games'; games: Game[] }
  | { t: 'deck'; pages: DeckKey[][] }
  | { t: 'paired'; token: string; pcName: string }
  | { t: 'pong' }
  | { t: 'error'; code: ErrorCode };
export type ServerMsg = { v: 1 } & ServerBody;

export type MediaCmd = 'play' | 'pause' | 'next' | 'prev';
export type ClientBody =
  | { t: 'action.run'; keyId: string }
  | { t: 'games.launch'; id: string }
  | { t: 'media.control'; cmd: MediaCmd }
  | { t: 'deck.save'; pages: DeckKey[][] }
  | { t: 'games.list' }
  | { t: 'pair'; code: string }
  | { t: 'ping' };
export type ClientMsg = { v: 1; token: string } & ClientBody;
