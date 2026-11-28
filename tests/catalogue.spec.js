const { test, expect } = require('@playwright/test');
const { openAt } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await openAt(page, '2026-12-02T11:00:00');
});

const pieces = page => page.getByTestId('piece');
const priceOf = s => Number(s.replace(/[^\d]/g, ''));

test('shows the whole collection by default', async ({ page }) => {
  await expect(pieces(page)).toHaveCount(15);
});

test('every price matches its own breakdown', async ({ page }) => {
  for (const piece of await pieces(page).all()) {
    const price = await piece.getByTestId('price').textContent();
    const total = await piece.getByTestId('breakdown-total').textContent();
    expect(price).toBe(total);
  }
});

test('a piece with stones shows the stone charge', async ({ page }) => {
  const choker = page.locator('[data-id="kemp-choker"]');
  await choker.getByText('How this price is made').click();
  await expect(choker.locator('dl')).toContainText('Stones');
  await expect(choker.locator('dl')).toContainText('₹6,500');
  // 24.8 g x 11,900 = 2,95,120; 15% = 44,268; + 6,500; GST 3% = 10,377
  await expect(choker.getByTestId('price')).toHaveText('₹3,56,265');
});

test('filters by type', async ({ page }) => {
  await page.getByRole('tab', { name: 'Coins' }).click();
  await expect(page.getByRole('tab', { name: 'Coins' })).toHaveAttribute('aria-selected', 'true');
  await expect(pieces(page)).toHaveCount(2);
});

test('type tabs work with arrow keys', async ({ page }) => {
  await page.getByRole('tab', { name: 'All' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Necklaces' })).toBeFocused();
  await expect(pieces(page)).toHaveCount(4);
});

test('every piece is 22K', async ({ page }) => {
  for (const spec of await page.locator('.piece p.spec').filter({ hasText: ' g' }).allTextContents()) expect(spec).toContain('22K (916)');
});

test('sorts by price both ways', async ({ page }) => {
  await page.getByTestId('sort').selectOption('price-asc');
  let prices = (await page.getByTestId('price').allTextContents()).map(priceOf);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  await page.getByTestId('sort').selectOption('price-desc');
  prices = (await page.getByTestId('price').allTextContents()).map(priceOf);
  expect(prices).toEqual([...prices].sort((a, b) => b - a));
});

test('search finds pieces by name or type', async ({ page }) => {
  await page.getByTestId('search').fill('jhumka');
  await expect(pieces(page)).toHaveCount(1);
  await page.getByTestId('search').fill('bangles');
  await expect(pieces(page)).toHaveCount(3);
  await page.getByTestId('search').fill('pizza');
  await expect(page.getByTestId('catalogue-empty')).toBeVisible();
});

test('filter chips narrow the collection and combine', async ({ page }) => {
  await page.getByTestId('chip-bridal').click();
  await expect(page.getByTestId('chip-bridal')).toHaveAttribute('aria-pressed', 'true');
  await expect(pieces(page)).toHaveCount(4);
  await page.getByTestId('chip-bridal').click();
  await page.getByTestId('chip-stones').click();
  await expect(pieces(page)).toHaveCount(2);
});

test('choosing a type updates the address bar and heading', async ({ page }) => {
  await page.getByRole('tab', { name: 'Bangles' }).click();
  await expect(page).toHaveURL(/\/jewellery\/bangles$/);
  await expect(page.getByTestId('shop-heading')).toHaveText('Bangles');
  await page.goBack();
  await expect(pieces(page)).toHaveCount(15);
});
