import { expect, test } from '@playwright/test';

test('home loads with demo data and the CPU ring shows a percentage', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?demo');
  await expect(page.getByText('Demo data')).toBeVisible();
  const cpu = page.getByRole('img', { name: /^CPU \d+%$/ });
  await expect(cpu).toBeVisible();
  await expect(page.getByText('Claude Code').first()).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Pages' })).toBeVisible();
  expect(errors).toEqual([]);
});
