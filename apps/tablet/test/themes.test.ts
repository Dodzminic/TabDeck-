import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { REQUIRED_TOKENS, THEMES, themeRuntime } from '../src/theme/themes';

const css = readFileSync(resolve(__dirname, '../../../packages/ui/src/tokens.css'), 'utf8');
function block(selector: string): Set<string> {
  const re = new RegExp(`${selector.replace(/[[\]'=-]/g, (c) => `\\${c}`)}[^{]*\\{([^}]*)\\}`);
  const m = css.match(re);
  return new Set([...(m?.[1] ?? '').matchAll(/(--[\w-]+)\s*:/g)].map((x) => x[1]));
}

describe('themes', () => {
  it('pixelThemeDisablesBlurAndCaps10fps', () => {
    const r = themeRuntime('pixel-arcade');
    expect(r.blur).toBe(false);
    expect(r.maxFps).toBe(10);
    expect(themeRuntime('glass-dark').blur).toBe(true);
    expect(themeRuntime('glass-dark').maxFps).toBeGreaterThanOrEqual(30);
  });

  it('everyThemeDefinesAllTokens', () => {
    const root = block(":root,\n[data-theme='glass-dark']");
    expect(root.size).toBeGreaterThan(10);
    for (const t of THEMES) {
      const own = t.id === 'glass-dark' ? root : block(`[data-theme='${t.id}']`);
      expect(own.size, t.id).toBeGreaterThan(5);
      const effective = new Set([...root, ...own]);
      for (const k of REQUIRED_TOKENS) expect(effective.has(k), `${t.id} ${k}`).toBe(true);
    }
  });
});
