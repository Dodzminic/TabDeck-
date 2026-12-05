// Dev helper: node scripts/shot.mjs <outDir> [w] [h] [t] [ids...]
import fs from 'node:fs';
import path from 'node:path';
import { openHarness, IDS } from './lib.mjs';
const [out = 'shots', w = '1280', h = '800', t = '12', ...ids] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const hz = await openHarness();
for (const id of ids.length ? ids : IDS) {
  const url = await hz.render(id, +w, +h, +t);
  fs.writeFileSync(path.join(out, `${id}-${t}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', id);
}
await hz.close();
