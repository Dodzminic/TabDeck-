import { expect, test } from '@playwright/test';
import { deflateSync } from 'node:zlib';

/** A real 64×40 PNG (orange), made here so the test needs no fixture file. */
function png(w: number, h: number): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const t = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(t));
    return Buffer.concat([len, t, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, Buffer.from([255, 140, 0]))]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('the key editor sits above the tab bar, takes a picture, and saves the key', async ({ page }) => {
  await page.goto('/?demo');
  await page.getByRole('button', { name: 'Deck', exact: true }).click();
  // Pages slide in with a transform, and some Android WebViews keep it afterwards. Hold it here: the editor
  // must still open above the tab bar, not trapped inside the page.
  await page.addStyleTag({ content: '.stage-page { transform: translateX(0) !important; }' });
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  // The demo's first page is full (15 keys), so the add button is on a new page.
  await page.getByRole('button', { name: 'New deck page' }).click();
  await page.getByRole('button', { name: 'Add a key' }).click();
  const sheet = page.getByRole('dialog', { name: 'Edit key' });
  await expect(sheet).toBeVisible();

  // Scrolled to the very end, the last options sit where the tab bar is: they must be on top, not under it.
  await sheet.getByRole('button', { name: /^Game/ }).click();
  await sheet.locator('.body').evaluate((b) => { b.scrollTop = b.scrollHeight; });
  const onTop = await sheet.locator('.ke-games button').last().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && el.closest('[role="dialog"]')!.contains(hit);
  });
  expect(onTop, 'the bottom of the key editor is covered by the tab bar').toBe(true);
  await sheet.getByRole('button', { name: /Mute mic/ }).click();
  await expect(sheet.getByRole('button', { name: /Mute mic/ })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('button', { name: /Run script/ }).click();
  await sheet.getByRole('button', { name: /Mute mic/ }).click();

  await sheet.getByLabel('Picture file').setInputFiles({ name: 'mic.png', mimeType: 'image/png', buffer: png(64, 40) });
  const preview = sheet.locator('.ke-preview img.key-img');
  await expect(preview).toBeVisible();
  expect(await preview.getAttribute('src')).toMatch(/^data:image\/(webp|png);base64,/);
  await page.screenshot({ path: 'test-results/key-editor.png' });

  await sheet.getByLabel('Label').fill('Mic off');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toHaveCount(0);
  const key = page.locator('.deck-grid').getByRole('button', { name: 'Mic off' });
  await expect(key.locator('img.key-img')).toBeVisible();

  // Choosing a built-in icon again drops the picture.
  await key.click();
  await page.getByRole('dialog', { name: 'Edit key' }).getByRole('button', { name: 'mic', exact: true }).click();
  await expect(page.locator('.ke-preview img')).toHaveCount(0);
});
