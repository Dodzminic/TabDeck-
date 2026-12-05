import { expect, test } from '@playwright/test';

test('StandBy appears after 30 s idle and a tap returns Home', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?demo');
  await expect(page.locator('[data-widget="clock"]').first()).toBeVisible();
  await page.clock.fastForward(29_000);
  await expect(page.getByRole('dialog', { name: 'StandBy clock' })).toHaveCount(0);
  await page.clock.fastForward(2_000);
  const sb = page.getByRole('dialog', { name: 'StandBy clock' });
  await expect(sb).toBeVisible();
  await page.mouse.click(640, 400);
  await expect(sb).toHaveCount(0);
  await expect(page.locator('[data-widget="clock"]').first()).toBeVisible();
});

test('long-press on StandBy opens Customize and Done keeps the new clock style', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?demo');
  await page.clock.fastForward(31_000);
  await expect(page.getByRole('dialog', { name: 'StandBy clock' })).toBeVisible();
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await page.clock.runFor(700);
  await page.mouse.up();
  const cz = page.getByRole('dialog', { name: 'Customize StandBy' });
  await expect(cz).toBeVisible();
  await cz.getByRole('button', { name: /Analog/ }).click();
  await cz.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.standby .clk-analog')).toBeVisible();
});
