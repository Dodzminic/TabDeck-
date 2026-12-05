import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Starts a Vite server for the harness and returns a function that renders one wallpaper to a data URL. */
export async function openHarness() {
  const server = await createServer({ root, logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
  await server.listen();
  const url = server.resolvedUrls.local[0] + 'scripts/harness.html';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pages = new Map();
  async function page(w, h) {
    const key = `${w}x${h}`;
    if (!pages.has(key)) {
      const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      p.on('pageerror', (e) => console.error('pageerror', e.message));
      await p.goto(url);
      await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
      pages.set(key, p);
    }
    return pages.get(key);
  }
  return {
    async render(id, w, h, t = 12, type = 'image/png', q = 0.92) {
      const p = await page(w, h);
      return p.evaluate(([id, t, type, q]) => window.__render(id, t, type, q), [id, t, type, q]);
    },
    async close() { await browser.close(); await server.close(); },
  };
}
export const IDS = ['prism', 'chrome', 'glass-pills', 'eclipse', 'eclipse-mono', 'contour', 'tubes', 'aurora'];
