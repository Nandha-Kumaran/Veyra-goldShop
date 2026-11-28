const { test, expect } = require('@playwright/test');
const { openAt } = require('./helpers');

const WED_11AM = '2026-12-02T11:00:00';

test('saving pieces updates the count and survives a reload', async ({ page }) => {
  await openAt(page, WED_11AM);
  await page.getByTestId('save-jhumka').click();
  await page.getByTestId('save-coin-1g').click();
  await expect(page.getByTestId('save-jhumka')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('wishlist-count')).toHaveText('2');
  await page.reload();
  await expect(page.getByTestId('wishlist-count')).toHaveText('2');
  await page.getByTestId('wishlist-button').click();
  await expect(page.getByTestId('saved-line')).toHaveCount(2);
  // 1,34,141 + 12,870
  await expect(page.getByTestId('wishlist-total')).toHaveText('₹1,47,011');
});

test('tapping the heart again removes a piece', async ({ page }) => {
  await openAt(page, WED_11AM);
  await page.getByTestId('save-studs').click();
  await page.getByTestId('save-studs').click();
  await expect(page.getByTestId('wishlist-count')).toHaveText('0');
});

test('removing from the drawer empties it', async ({ page }) => {
  await openAt(page, WED_11AM);
  await page.getByTestId('save-studs').click();
  await page.getByTestId('wishlist-button').click();
  await page.getByRole('button', { name: 'Remove Everyday studs' }).click();
  await expect(page.getByTestId('wishlist-empty')).toBeVisible();
  await expect(page.getByTestId('hold-form')).toBeHidden();
  await expect(page.getByTestId('save-studs')).toHaveAttribute('aria-pressed', 'false');
});

test('visit times start an hour ahead and cover three open days', async ({ page }) => {
  await openAt(page, WED_11AM);
  await page.getByTestId('save-studs').click();
  await page.getByTestId('wishlist-button').click();
  const slot = page.getByTestId('hold-slot');
  await expect(slot.locator('option').nth(1)).toHaveText('Today, 12:00 pm');
  await expect(slot.locator('optgroup')).toHaveCount(3);
});

test("after Sunday's early close, visits start tomorrow morning", async ({ page }) => {
  await openAt(page, '2026-12-06T15:00:00');
  await page.getByTestId('save-studs').click();
  await page.getByTestId('wishlist-button').click();
  await expect(page.getByTestId('hold-slot').locator('option').nth(1)).toHaveText('Tomorrow, 10:00 am');
});

test('hold form explains what is missing', async ({ page }) => {
  await openAt(page, WED_11AM);
  await page.getByTestId('save-studs').click();
  await page.getByTestId('wishlist-button').click();
  await page.getByTestId('hold-submit').click();
  await expect(page.locator('#hSlotErr')).toHaveText('Please choose a visit time.');
  await expect(page.locator('#hNameErr')).toHaveText('Please enter your name.');
  await expect(page.getByTestId('hold-slot')).toBeFocused();
  await page.getByTestId('hold-phone').fill('12345');
  await page.getByTestId('hold-submit').click();
  await expect(page.locator('#hPhoneErr')).toContainText('10-digit Indian mobile number');
});

test('holding pieces shows a confirmation', async ({ page }) => {
  await openAt(page, WED_11AM);
  await page.getByTestId('save-jhumka').click();
  await page.getByTestId('save-band-ring').click();
  await page.getByTestId('wishlist-button').click();
  await page.getByTestId('hold-slot').selectOption({ label: 'Today, 4:30 pm' });
  await page.getByTestId('hold-name').fill('Meena');
  await page.getByTestId('hold-phone').fill('+91 98765 43210');
  await page.getByTestId('hold-submit').click();
  await expect(page.getByTestId('hold-confirmation')).toContainText('Thanks, Meena. 2 pieces will be kept ready for your visit today, 4:30 pm.');
  await expect(page.getByTestId('send-pending')).toBeVisible();
});

test('with a WhatsApp number, the request opens WhatsApp with the details filled in', async ({ page }) => {
  await page.route('**/shop.js', async route => {
    const res = await route.fetch();
    const body = (await res.text()).replace('whatsapp: null', "whatsapp: '919876543210'");
    await route.fulfill({ response: res, body });
  });
  await openAt(page, WED_11AM);
  await page.getByTestId('save-jhumka').click();
  await page.getByTestId('wishlist-button').click();
  await page.getByTestId('hold-slot').selectOption({ label: 'Today, 4:30 pm' });
  await page.getByTestId('hold-name').fill('Meena');
  await page.getByTestId('hold-phone').fill('98765 43210');
  await page.getByTestId('hold-submit').click();
  const link = page.getByTestId('send-whatsapp');
  const href = await link.getAttribute('href');
  expect(href).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
  const text = decodeURIComponent(href.split('text=')[1]);
  expect(text).toContain('Classic jhumkas (9.60 g)');
  expect(text).toContain('Name: Meena');
  await expect(page.locator('#contact').getByRole('link', { name: 'WhatsApp us' })).toHaveAttribute('href', 'https://wa.me/919876543210');
});

test('Escape closes the drawer and returns focus', async ({ page }) => {
  await openAt(page, WED_11AM);
  await page.getByTestId('wishlist-button').click();
  await expect(page.getByTestId('wishlist')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('wishlist')).toBeHidden();
  await expect(page.getByTestId('wishlist-button')).toBeFocused();
});
