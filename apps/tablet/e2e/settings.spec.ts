import { expect, test } from '@playwright/test';

test('theme and accent changes apply at once and survive a reload', async ({ page }) => {
  await page.goto('/?demo');
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByRole('button', { name: /Pixel Arcade/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'pixel-arcade');
  await page.getByRole('button', { name: /Liquid Glass/ }).click();
  await page.getByRole('button', { name: 'Accent #64d2ff' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'glass-dark');
  const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  expect(accent).toBe('#64d2ff');
});

test('the Pixel Arcade home shows segmented system bars', async ({ page }) => {
  await page.goto('/?demo');
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('tabdeck.settings') ?? '{"state":{},"version":1}');
    raw.state.theme = 'pixel-arcade';
    localStorage.setItem('tabdeck.settings', JSON.stringify(raw));
  });
  await page.reload();
  await expect(page.getByText('SYSTEM STATUS')).toBeVisible();
  await expect(page.getByRole('img', { name: /^CPU \d+%$/ })).toBeVisible();
});
