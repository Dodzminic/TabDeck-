import { expect, test } from '@playwright/test';

test('long-press → wiggle → remove a widget → Done → still removed after reload', async ({ page }) => {
  await page.goto('/?demo');
  const music = page.locator('[data-widget="music"]').first();
  await expect(music).toBeVisible();
  const box = (await music.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect(page.locator('.home.editing')).toBeVisible();
  await page.getByRole('button', { name: 'Remove Now playing' }).click();
  await expect(page.locator('[data-widget="music"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.home.editing')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-widget="clock"]').first()).toBeVisible();
  await expect(page.locator('[data-widget="music"]')).toHaveCount(0);
});

test('the gallery adds a widget', async ({ page }) => {
  await page.goto('/?demo');
  const clock = page.locator('[data-widget="clock"]').first();
  const box = (await clock.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await page.getByRole('button', { name: 'Add widget' }).click();
  await page.getByRole('dialog', { name: 'Add a widget' }).getByRole('button', { name: /Network/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add widget' }).click();
  await expect(page.locator('[data-widget="network"]')).toHaveCount(1);
});
