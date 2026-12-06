const { test, expect } = require('@playwright/test');
const { openAt } = require('./helpers');

const WED_11AM = '2026-12-02T11:00:00';

test.describe('With a rate from the rate service', () => {
  test.beforeEach(async ({ page }) => { await openAt(page, WED_11AM); });

  test("shows today's 22K rate per gram and per sovereign", async ({ page }) => {
    await expect(page.getByTestId('rate-k22')).toHaveText('₹11,900');
    await expect(page.getByTestId('rate-sovereign')).toHaveText('₹95,200');
    await expect(page.getByTestId('rates-as-of')).toContainText("Today's Chennai gold rate, updated Wed 2 Dec, 9:30 am.");
    // no 24K from the service, so it follows from 22K by fineness: 11,900 x 24/22
    await expect(page.getByTestId('rate-k24')).toHaveText('₹12,982');
  });

  test('price calculator shows gold, making and GST', async ({ page }) => {
    // 10 g x 11,900 = 1,19,000; 12% making = 14,280; 3% GST on 1,33,280 = 3,998
    const out = page.getByTestId('calc-breakdown');
    await expect(out).toContainText('₹1,19,000');
    await expect(out).toContainText('₹14,280');
    await expect(out).toContainText('₹3,998');
    await expect(out.getByTestId('breakdown-total')).toHaveText('₹1,37,278');
  });

  test('price calculator updates as you type', async ({ page }) => {
    await page.getByTestId('calc-weight').fill('8');
    await page.getByTestId('calc-making').selectOption('0.08');
    // 8 x 11,900 = 95,200; 8% = 7,616; GST 3% of 1,02,816 = 3,084
    await expect(page.getByTestId('calc-breakdown').getByTestId('breakdown-total')).toHaveText('₹1,05,900');
  });

  test('price calculator rejects an empty weight', async ({ page }) => {
    await page.getByTestId('calc-weight').fill('');
    await expect(page.getByTestId('calc-breakdown')).toContainText('Enter a weight');
  });
});

test('shows the Chennai 22K and 24K rates from the rate service', async ({ page }) => {
  await openAt(page, WED_11AM, { rate: { k22: 11720, k24: 12786, updated: '2026-12-02T09:30:00+05:30', source: 'chennai' } });
  await expect(page.getByTestId('rate-k22')).toHaveText('₹11,720');
  await expect(page.getByTestId('rate-k24')).toHaveText('₹12,786');
  await expect(page.getByTestId('rates-as-of')).toContainText("Today's Chennai gold rate, updated Wed 2 Dec, 9:30 am.");
});

test('a market estimate is labelled as one when the shop has not set the Chennai rate', async ({ page }) => {
  await openAt(page, WED_11AM, { rate: { k22: 12000, updated: '2026-12-02T09:30:00+05:30', source: 'market' } });
  await expect(page.getByTestId('rates-as-of')).toContainText("Estimated market gold rate, updated Wed 2 Dec, 9:30 am. Today's Chennai rate may differ slightly.");
  await expect(page.getByTestId('rates-as-of')).not.toContainText("Today's Chennai gold rate");
});

test("a rate from an earlier day is not called today's rate", async ({ page }) => {
  await openAt(page, WED_11AM, { rate: { k22: 11800, updated: '2026-11-30T09:30:00+05:30', source: 'market', stale: true } });
  await expect(page.getByTestId('rate-k22')).toHaveText('₹11,800');
  await expect(page.getByTestId('rates-as-of')).toContainText("Gold rate from Mon 30 Nov, 9:30 am. Today's rate may be different, so please check with the shop.");
});

test('a different rate changes every price on the page', async ({ page }) => {
  await openAt(page, WED_11AM, { rate: { k22: 12000, updated: '2026-12-02T09:30:00+05:30', source: 'market' } });
  await expect(page.getByTestId('rate-k22')).toHaveText('₹12,000');
  // 1 g coin: 12,000 + 5% = 12,600 + 3% GST (378) = 12,978
  await expect(page.locator('[data-id="coin-1g"]').getByTestId('price')).toHaveText('₹12,978');
});

test('falls back to the saved rate file when the rate service is down', async ({ page }) => {
  await page.route('**/rates.json', route => route.fulfill({ json: { k22: 11635, updated: '2026-12-02T08:00:00+05:30' } }));
  await openAt(page, WED_11AM, { rate: null });
  await expect(page.getByTestId('rate-k22')).toHaveText('₹11,635');
  await expect(page.getByTestId('rates-as-of')).toContainText("Today's gold rate, updated Wed 2 Dec, 8:00 am.");
});

test('shows "price on request" when no rate is available at all', async ({ page }) => {
  await page.route('**/rates.json', route => route.fulfill({ status: 404, body: '' }));
  await openAt(page, WED_11AM, { rate: null });
  await expect(page.getByTestId('rate-unavailable')).toBeVisible();
  await expect(page.getByTestId('price').first()).toHaveText('Price on request');
  await page.getByTestId('old-weight').fill('10');
  await expect(page.getByTestId('old-estimate')).toContainText("isn't available");
});
