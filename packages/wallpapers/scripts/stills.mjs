// Renders fallbacks (src/fallbacks/*.webp, 1280×800) and 4K/phone stills for the website.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openHarness, IDS } from './lib.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const fallbacks = path.resolve(here, '../src/fallbacks');
const web = path.resolve(here, '../../../apps/web/public/wallpapers');
const only = process.argv.includes('--fallbacks-only');
fs.mkdirSync(fallbacks, { recursive: true });
fs.mkdirSync(web, { recursive: true });
const save = (file, url) => fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
const hz = await openHarness();
for (const id of IDS) {
  save(path.join(fallbacks, `${id}.webp`), await hz.render(id, 1280, 800, 20, 'image/webp', 0.82));
  if (!only) {
    save(path.join(web, `${id}-3840x2160.jpg`), await hz.render(id, 3840, 2160, 20, 'image/jpeg', 0.92));
    save(path.join(web, `${id}-2160x3840.jpg`), await hz.render(id, 2160, 3840, 20, 'image/jpeg', 0.92));
    save(path.join(web, `${id}-thumb.webp`), await hz.render(id, 640, 400, 20, 'image/webp', 0.8));
  }
  console.log('rendered', id);
}
await hz.close();
