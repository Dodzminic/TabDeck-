// Visual smoke test: every wallpaper renders at 1280×800 and at least 20% of its pixels are not black.
import { chromium } from 'playwright';
import { openHarness, IDS } from './lib.mjs';
const hz = await openHarness();
const browser = await chromium.launch();
const page = await browser.newPage();
let failed = 0;
for (const id of IDS) {
  const url = await hz.render(id, 1280, 800, 20);
  const share = await page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let lit = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) > 6) lit++;
    return lit / (d.length / 4);
  }, url);
  const ok = share >= 0.2;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${id.padEnd(13)} ${(share * 100).toFixed(1)}% lit`);
}
await browser.close();
await hz.close();
process.exit(failed ? 1 : 0);
