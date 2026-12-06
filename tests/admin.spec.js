const { test, expect } = require('@playwright/test');

const current = { k22: 11635, updated: '2026-12-02T08:00:00+05:30', source: 'market' };

test.beforeEach(async ({ page }) => {
  await page.route('**/api/rate', route => route.fulfill({ json: current }));
  await page.route('**/api/admin-rate', async route => {
    const body = route.request().postDataJSON();
    if (body.pin !== '2468') return route.fulfill({ status: 401, json: { error: 'Wrong PIN.' } });
    if (body.action === 'set') return route.fulfill({ json: { k22: body.k22, k24: body.k24, updated: '2026-12-02T10:05:00+05:30', source: 'shop' } });
    return route.fulfill({ json: current });
  });
  await page.goto('/admin.html');
});

test('shows the rate the website is using', async ({ page }) => {
  await expect(page.getByTestId('admin-current')).toHaveText("You haven't set today's Chennai rate yet. The website shows an estimate from the market rate: ₹11,635 a gram for 22K, updated 2 Dec, 8:00 am.");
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

test("sets today's Chennai rate", async ({ page }) => {
  await page.getByTestId('admin-pin').fill('2468');
  await page.getByTestId('admin-rate').fill('11700');
  await page.getByTestId('admin-set').click();
  await expect(page.getByTestId('admin-msg')).toHaveText('Saved. The website now shows your Chennai rate.');
  await expect(page.getByTestId('admin-current')).toHaveText('The website shows your Chennai rate for today: ₹11,700 a gram for 22K, saved 2 Dec, 10:05 am.');
});

test("sets today's Chennai 22K and 24K rates together", async ({ page }) => {
  let sent;
  page.on('request', r => { if (r.url().endsWith('/api/admin-rate')) sent = r.postDataJSON(); });
  await page.getByTestId('admin-pin').fill('2468');
  await page.getByTestId('admin-rate').fill('11720');
  await page.getByTestId('admin-rate-24').fill('12786');
  await page.getByTestId('admin-set').click();
  await expect(page.getByTestId('admin-current')).toContainText('₹11,720 a gram for 22K and ₹12,786 for 24K');
  expect(sent).toMatchObject({ action: 'set', k22: 11720, k24: 12786 });
});

test('rejects an impossible 24K rate before sending it', async ({ page }) => {
  await page.getByTestId('admin-pin').fill('2468');
  await page.getByTestId('admin-rate').fill('11720');
  await page.getByTestId('admin-rate-24').fill('127');
  await page.getByTestId('admin-set').click();
  await expect(page.getByTestId('admin-msg')).toContainText('24K rate between');
});

test('can go back to the market rate', async ({ page }) => {
  await page.getByTestId('admin-pin').fill('2468');
  await page.getByTestId('admin-clear').click();
  await expect(page.getByTestId('admin-msg')).toHaveText('Done. Your rate for today is cleared.');
  await expect(page.getByTestId('admin-current')).toContainText("You haven't set today's Chennai rate yet.");
});
