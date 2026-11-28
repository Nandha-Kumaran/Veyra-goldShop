const { test, expect } = require('@playwright/test');
const { openAt } = require('./helpers');

const WED_11AM = '2026-12-02T11:00:00';

test('a category link opens straight on that category', async ({ page }) => {
  await openAt(page, WED_11AM, { path: '/jewellery/earrings' });
  await expect(page.getByRole('tab', { name: 'Earrings' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('piece')).toHaveCount(2);
  await expect(page).toHaveTitle('Earrings · EN Mathura Gold Jewellery');
});

test('an unknown category falls back to the whole collection', async ({ page }) => {
  await openAt(page, WED_11AM, { path: '/jewellery/tiaras' });
  await expect(page.getByTestId('piece')).toHaveCount(15);
});

test('the top bar shows today\'s 22K rate', async ({ page }) => {
  await openAt(page, WED_11AM);
  await expect(page.getByTestId('rate-pill')).toContainText('₹11,900');
});

test('the category menu links to category pages', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the category menu is shown on wider screens');
  await openAt(page, WED_11AM);
  await page.getByRole('navigation', { name: 'Shop by category' }).getByRole('link', { name: 'Chains' }).click();
  await expect(page).toHaveURL(/\/jewellery\/chains$/);
  await expect(page.getByTestId('piece')).toHaveCount(2);
});
