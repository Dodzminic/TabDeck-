import { describe, expect, it } from 'vitest';
import fixture from '../../../fixtures/protocol.json';
import { isDeckKey, isKeyImage, parseClientMsg, parseServerMsg, PORT, PROTOCOL_VERSION } from '../src/index';

describe('protocol', () => {
  it('parsesEveryServerMessageKind', () => {
    const kinds = new Set<string>();
    for (const m of fixture.server) {
      const parsed = parseServerMsg(JSON.stringify(m));
      expect(parsed, JSON.stringify(m)).toEqual(m);
      kinds.add(parsed!.t);
    }
    expect([...kinds].sort()).toEqual(['claude', 'deck', 'error', 'games', 'hello', 'media', 'paired', 'pong', 'stats']);
  });

  it('parsesEveryClientMessageKind', () => {
    for (const m of fixture.client) expect(parseClientMsg(JSON.stringify(m)), JSON.stringify(m)).toEqual(m);
  });

  it('rejectsWrongVersion', () => {
    expect(parseServerMsg(JSON.stringify({ v: 2, t: 'hello', pcName: 'x' }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ v: 2, token: 'a', t: 'games.list' }))).toBeNull();
  });

  it('rejectsMalformedJson', () => {
    expect(parseServerMsg('{"v":1,')).toBeNull();
    expect(parseServerMsg('null')).toBeNull();
    expect(parseServerMsg('[]')).toBeNull();
    expect(parseClientMsg('nope')).toBeNull();
  });

  it('keepsNullStats', () => {
    const m = parseServerMsg(JSON.stringify(fixture.server[1]));
    expect(m && m.t === 'stats' && m.stats.cpu).toBe(34.5);
    expect(m && m.t === 'stats' && m.stats.gpu).toBeNull();
  });

  it('rejectsUnknownType', () => {
    expect(parseServerMsg(JSON.stringify({ v: 1, t: 'shell', cmd: 'rm -rf /' }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ v: 1, token: 'a', t: 'exec', cmd: 'calc.exe' }))).toBeNull();
  });

  it('rejectsWrongFieldTypes', () => {
    expect(parseServerMsg(JSON.stringify({ v: 1, t: 'stats', stats: { ...fixture.server[1].stats, cpu: '34' } }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ v: 1, token: 'a', t: 'action.run', keyId: 5 }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ v: 1, token: 'a', t: 'media.control', cmd: 'format-c' }))).toBeNull();
    expect(parseClientMsg(JSON.stringify({ v: 1, t: 'games.list' }))).toBeNull();
  });

  it('exportsConstants', () => {
    expect(PROTOCOL_VERSION).toBe(1);
    expect(PORT).toBe(47800);
  });
});

describe('deck key arg', () => {
  const key = { id: 'k', label: 'Docs', icon: 'link', color: '#fff', kind: 'url' };
  it('deckKeyArgIsOptionalString', () => {
    const ok = { v: 1, token: 't', t: 'deck.save', pages: [[{ ...key, arg: 'https://example.com' }]] };
    expect(parseClientMsg(JSON.stringify(ok))).toEqual(ok);
    const bad = { v: 1, token: 't', t: 'deck.save', pages: [[{ ...key, arg: 5 }]] };
    expect(parseClientMsg(JSON.stringify(bad))).toBeNull();
  });
});

describe('key pictures', () => {
  const key = { id: 'k', label: 'Mic', icon: 'mic', color: '#fff', kind: 'mic' };
  it('accepts small raster data URLs and keys without one', () => {
    expect(isKeyImage('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isKeyImage('data:image/webp;base64,UklGRg==')).toBe(true);
    expect(isDeckKey({ ...key, image: 'data:image/jpeg;base64,/9j/4AAQ' })).toBe(true);
    expect(isDeckKey(key)).toBe(true);
  });
  it('rejects SVG, other types, links, non-base64 and huge pictures', () => {
    for (const bad of ['data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGgxPg==', 'https://x.test/a.png', 'data:image/png;base64,<b>', `data:image/png;base64,${'A'.repeat(40000)}`]) {
      expect(isKeyImage(bad), bad).toBe(false);
      expect(isDeckKey({ ...key, image: bad }), bad).toBe(false);
    }
  });
});
