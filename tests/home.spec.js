const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { openAt } = require('./helpers');

// 2 December 2026 is a Wednesday. 6 December 2026 is a Sunday (short hours).
const WED_11AM = '2026-12-02T11:00:00';

test.describe('Branding', () => {
  test('shows the shop name and logo', async ({ page }) => {
    await openAt(page, WED_11AM);
    await expect(page).toHaveTitle(/EN Mathura Gold Jewellery/);
    await expect(page.getByRole('img', { name: 'EN Mathura Gold Jewellery logo' })).toBeVisible();
    await expect(page.getByText('Ponnolir')).toHaveCount(0);
  });

  test('links to the VEYRA site in the footer', async ({ page }) => {
    await openAt(page, WED_11AM);
    await expect(page.locator('footer').getByRole('link', { name: 'VEYRA' })).toHaveAttribute('href', /veyra-automation\.pages\.dev/);
  });
});

test.describe('Opening hours', () => {
  test('shows open now during opening hours', async ({ page }) => {
    await openAt(page, WED_11AM);
    await expect(page.getByTestId('open-status')).toHaveText('Open now · closes at 7:00 pm');
    await expect(page.locator('#hours tr.today th')).toContainText('Wednesday');
  });

  test('shows when it opens later today before opening time', async ({ page }) => {
    await openAt(page, '2026-12-02T08:15:00');
    await expect(page.getByTestId('open-status')).toHaveText('Closed · opens today at 9:00 am');
  });

  test("shows tomorrow's opening after Sunday's early close", async ({ page }) => {
    await openAt(page, '2026-12-06T18:30:00');
    await expect(page.getByTestId('open-status')).toHaveText('Closed · opens tomorrow at 9:00 am');
    await expect(page.locator('#hours tr.today td')).toHaveText('10:00 am – 6:00 pm');
  });

  test('uses shop time even when the visitor is in another time zone', async ({ browser }) => {
    const ctx = await browser.newContext({ timezoneId: 'America/New_York' });
    const page = await ctx.newPage();
    await openAt(page, WED_11AM); // 00:30 in New York, but 11:00 in Chennai
    await expect(page.getByTestId('open-status')).toHaveText('Open now · closes at 7:00 pm');
    await ctx.close();
  });
});

test.describe('Contact', () => {
  test('shows the shop address and a phone link', async ({ page }) => {
    await openAt(page, WED_11AM);
    await expect(page.getByTestId('address')).toHaveText('18, Forest Rd, NRT Nagar, Theni, Tamil Nadu 625531');
    await expect(page.getByTestId('contact').getByRole('link', { name: 'Call +91 90438 88938' })).toHaveAttribute('href', 'tel:+919043888938');
  });
});

test.describe('Quality', () => {
  test('home page has no serious accessibility violations', async ({ page }) => {
    await openAt(page, WED_11AM);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const serious = results.violations.filter(v => ['serious', 'critical'].includes(v.impact));
    expect(serious.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });

  test('page does not scroll sideways', async ({ page }) => {
    await openAt(page, WED_11AM);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('no errors in the browser console', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
    await openAt(page, WED_11AM);
    expect(errors).toEqual([]);
  });

  test('unknown pages show the custom 404', async ({ page }) => {
    const res = await page.goto('/no-such-page');
    expect(res.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page is missing.');
  });
});

test.describe('Colour themes', () => {
  for (const theme of ['blush', 'classic', 'maroon', 'emerald', 'peacock', 'shyam', 'pitambar', 'yamuna']) {
    test(`${theme} theme has no serious accessibility violations`, async ({ page }) => {
      await openAt(page, WED_11AM, { path: `/?theme=${theme}` });
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const serious = results.violations.filter(v => ['serious', 'critical'].includes(v.impact));
      expect(serious.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target).join(', ')}`)).toEqual([]);
    });
  }
});
