import { expect, test } from '@playwright/test';
import { WebSocketServer, type WebSocket } from 'ws';

/** A stand-in laptop on the USB loopback port: pairs with code 123456, then streams stats to the paired tablet only. */
function fakeLaptop() {
  const wss = new WebSocketServer({ host: '127.0.0.1', port: 47800 });
  const got: Record<string, unknown>[] = [];
  const send = (ws: WebSocket, m: object) => ws.send(JSON.stringify({ v: 1, ...m }));
  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      got.push(m);
      if (m.t === 'pair') return m.code === '123456' ? send(ws, { t: 'paired', token: 'tok_e2e', pcName: 'DESK-PC' }) : send(ws, { t: 'error', code: 'unauthorized' });
      if (m.token !== 'tok_e2e') return send(ws, { t: 'error', code: 'unauthorized' });
      if (m.t === 'ping') {
        send(ws, { t: 'pong' });
        send(ws, { t: 'stats', stats: { cpu: 42, gpu: 17, ram: 63, cpuTemp: 55, gpuTemp: null, netDown: 0, netUp: 0, disk: 50, fanRpm: null, cpuName: null, gpuName: null } });
      }
    });
  });
  return { got, close: () => new Promise<void>((r) => { for (const c of wss.clients) c.terminate(); wss.close(() => r()); }) };
}

test('connects over USB, pairs with the 6-digit code and shows live stats', async ({ page }) => {
  const laptop = fakeLaptop();
  try {
    await page.goto('/');
    const sheet = page.getByRole('dialog', { name: 'Pair with your laptop' });
    await expect(sheet).toBeVisible();
    await page.getByLabel('Pairing code').fill('111111');
    await expect(sheet.getByText('That code didn’t work')).toBeVisible();
    await page.getByLabel('Pairing code').fill('123456');
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole('img', { name: 'CPU 42%' })).toBeVisible();
    await expect(page.locator('.conn-pill')).toContainText('USB · DESK-PC');
    // Every authenticated message carries the token; the pairing message never does.
    expect(laptop.got.filter((m) => m.t === 'pair').every((m) => m.token === '')).toBe(true);
    // The token survives a reload, so no second pairing is needed.
    await page.reload();
    await expect(page.getByRole('img', { name: 'CPU 42%' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Pair with your laptop' })).toHaveCount(0);
  } finally {
    await laptop.close();
  }
});
