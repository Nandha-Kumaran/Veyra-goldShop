const { test, expect } = require('@playwright/test');

const current = { k22: 11635, updated: '2026-12-02T08:00:00+05:30', source: 'market' };

test.beforeEach(async ({ page }) => {
  await page.route('**/api/rate', route => route.fulfill({ json: current }));
  await page.route('**/api/admin-rate', async route => {
    const body = route.request().postDataJSON();
    if (body.pin !== '2468') return route.fulfill({ status: 401, json: { error: 'Wrong PIN.' } });
    if (body.action === 'set') return route.fulfill({ json: { k22: body.k22, updated: '2026-12-02T10:05:00+05:30', source: 'shop' } });
    return route.fulfill({ json: current });
  });
  await page.goto('/admin.html');
});

test('shows the rate the website is using', async ({ page }) => {
  await expect(page.getByTestId('admin-current')).toContainText('₹11,635 a gram for 22K, the market rate');
});

test('is hidden from search engines', async ({ page }) => {
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('asks for the PIN', async ({ page }) => {
  await page.getByTestId('admin-rate').fill('11700');
  await page.getByTestId('admin-set').click();
  await expect(page.getByTestId('admin-msg')).toHaveText('Enter the shop PIN.');
});

test('rejects a wrong PIN', async ({ page }) => {
  await page.getByTestId('admin-pin').fill('0000');
  await page.getByTestId('admin-rate').fill('11700');
  await page.getByTestId('admin-set').click();
  await expect(page.getByTestId('admin-msg')).toHaveText('Wrong PIN.');
});

test('rejects an impossible rate before sending it', async ({ page }) => {
  await page.getByTestId('admin-pin').fill('2468');
  await page.getByTestId('admin-rate').fill('116');
  await page.getByTestId('admin-set').click();
  await expect(page.getByTestId('admin-msg')).toContainText('between ₹1,000 and ₹1,00,000');
});

test("sets the shop's own rate for today", async ({ page }) => {
  await page.getByTestId('admin-pin').fill('2468');
  await page.getByTestId('admin-rate').fill('11700');
  await page.getByTestId('admin-set').click();
  await expect(page.getByTestId('admin-msg')).toHaveText('Saved. The website now shows your rate.');
  await expect(page.getByTestId('admin-current')).toContainText('₹11,700 a gram for 22K, your rate for today');
});

test('can go back to the market rate', async ({ page }) => {
  await page.getByTestId('admin-pin').fill('2468');
  await page.getByTestId('admin-clear').click();
  await expect(page.getByTestId('admin-msg')).toHaveText('Done. The website now shows the feed rate again.');
});
