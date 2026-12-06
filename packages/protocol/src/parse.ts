import { DECK_KINDS, type ClientMsg, type DeckKey, type ServerMsg } from './messages';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === 'string';
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
const numOrNull = (x: unknown) => x === null || isNum(x);
const strOrNull = (x: unknown) => x === null || isStr(x);

function json(raw: string): Obj | null {
  try {
    const v: unknown = JSON.parse(raw);
    return isObj(v) && v.v === 1 && isStr(v.t) ? v : null;
  } catch {
    return null;
  }
}

const STAT_NUMS = ['cpu', 'gpu', 'ram', 'cpuTemp', 'gpuTemp', 'netDown', 'netUp', 'disk', 'fanRpm'] as const;
function isStats(s: unknown): boolean {
  return isObj(s) && STAT_NUMS.every((k) => numOrNull(s[k])) && strOrNull(s.cpuName) && strOrNull(s.gpuName);
}
function isClaude(c: unknown): boolean {
  if (c === null) return true;
  return (
    isObj(c) && isBool(c.working) && isStr(c.project) && isStr(c.title) && strOrNull(c.model) &&
    isNum(c.tokensToday) && isNum(c.blockTokens) && strOrNull(c.blockResetsAt)
  );
}
function isMedia(m: unknown): boolean {
  if (m === null) return true;
  return (
    isObj(m) && isStr(m.title) && isStr(m.artist) && strOrNull(m.artworkDataUrl) && isBool(m.playing) &&
    isNum(m.position) && isNum(m.duration)
  );
}
function isGame(g: unknown): boolean {
  return (
    isObj(g) && isStr(g.id) && isStr(g.name) && (g.store === 'steam' || g.store === 'epic' || g.store === 'custom') &&
    strOrNull(g.coverUrl) && strOrNull(g.lastPlayed)
  );
}
/** Same limit and rules as the laptop: raster only (no SVG, which can carry script), base64, nothing remote. */
export const MAX_KEY_IMAGE_CHARS = 32000;
/** All of a deck's pictures together (the laptop refuses a bigger deck). */
export const MAX_DECK_IMAGE_CHARS = 600000;
export function isKeyImage(s: unknown): s is string {
  return isStr(s) && s.length <= MAX_KEY_IMAGE_CHARS && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
}
export function isDeckKey(k: unknown): k is DeckKey {
  return (
    isObj(k) && isStr(k.id) && isStr(k.label) && isStr(k.icon) && isStr(k.color) &&
    (DECK_KINDS as readonly unknown[]).includes(k.kind) && (k.arg === undefined || isStr(k.arg)) &&
    (k.image === undefined || isKeyImage(k.image))
  );
}
const isPages = (p: unknown) => Array.isArray(p) && p.every((page) => Array.isArray(page) && page.every(isDeckKey));

export function parseServerMsg(raw: string): ServerMsg | null {
  const m = json(raw);
  if (!m) return null;
  let ok = false;
  switch (m.t) {
    case 'hello': ok = isStr(m.pcName); break;
    case 'stats': ok = isStats(m.stats); break;
    case 'claude': ok = 'claude' in m && isClaude(m.claude); break;
    case 'media': ok = 'media' in m && isMedia(m.media); break;
    case 'games': ok = Array.isArray(m.games) && m.games.every(isGame); break;
    case 'deck': ok = isPages(m.pages); break;
    case 'paired': ok = isStr(m.token) && isStr(m.pcName); break;
    case 'pong': ok = true; break;
    case 'error': ok = m.code === 'unauthorized' || m.code === 'unknown_key' || m.code === 'bad_request'; break;
  }
  return ok ? (m as ServerMsg) : null;
}

export function parseClientMsg(raw: string): ClientMsg | null {
  const m = json(raw);
  if (!m || !isStr(m.token)) return null;
  let ok = false;
  switch (m.t) {
    case 'action.run': ok = isStr(m.keyId); break;
    case 'games.launch': ok = isStr(m.id); break;
    case 'media.control': ok = m.cmd === 'play' || m.cmd === 'pause' || m.cmd === 'next' || m.cmd === 'prev'; break;
    case 'deck.save': ok = isPages(m.pages); break;
    case 'games.list': case 'ping': ok = true; break;
    case 'pair': ok = isStr(m.code) && /^\d{6}$/.test(m.code); break;
  }
  return ok ? (m as ClientMsg) : null;
}
