const { test, expect } = require('@playwright/test');
const { openAt } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await openAt(page, '2026-12-02T11:00:00'); // Wednesday
});

test.describe('Old gold estimate', () => {
  test('exchange pays full value at the 22K rate', async ({ page }) => {
    await page.getByTestId('old-weight').fill('10');
    await expect(page.getByTestId('estimate-value')).toHaveText('₹1,19,000');
  });

  test('cash sale pays 3% less', async ({ page }) => {
    await page.getByTestId('old-weight').fill('10');
    await page.getByTestId('mode-cash').check();
    await expect(page.getByTestId('estimate-value')).toHaveText('₹1,15,430');
  });

  test('unknown purity shows a range from 18K to 22K', async ({ page }) => {
    await page.getByTestId('old-weight').fill('5');
    await page.getByTestId('old-purity').selectOption('unknown');
    await expect(page.getByTestId('estimate-value')).toHaveText('₹48,720 to ₹59,500');
  });

  test('rejects impossible weights', async ({ page }) => {
    await page.getByTestId('old-weight').fill('5000');
    await expect(page.locator('#gWeightErr')).toHaveText('Enter a weight between 0.1 g and 2,000 g.');
    await expect(page.getByTestId('estimate-value')).toHaveCount(0);
  });
});

test.describe('Visit booking', () => {
  const times = page => page.getByTestId('booking-time').locator('option');

  test('today only offers times from an hour ahead', async ({ page }) => {
    await page.getByTestId('booking-date').fill('2026-12-02');
    await expect(times(page).nth(1)).toHaveText('12:00 pm');
    await expect(times(page).last()).toHaveText('6:30 pm');
  });

  test('Sunday has shorter hours', async ({ page }) => {
    await page.getByTestId('booking-date').fill('2026-12-06');
    await expect(times(page).nth(1)).toHaveText('10:00 am');
    await expect(times(page).last()).toHaveText('5:30 pm');
  });

  test('past dates and dates over 30 days ahead are refused', async ({ page }) => {
    await page.getByTestId('booking-date').fill('2026-11-30');
    await expect(page.locator('#bDateErr')).toHaveText('That date has passed. Please pick another.');
    await page.getByTestId('booking-date').fill('2027-01-06');
    await expect(page.locator('#bDateErr')).toHaveText('We take bookings up to 30 days ahead.');
  });

  test('submitting an empty form shows every error', async ({ page }) => {
    await page.getByTestId('booking-submit').click();
    await expect(page.locator('#bDateErr')).toHaveText('Please pick a date.');
    await expect(page.locator('#bNameErr')).toHaveText('Please enter your name.');
    await expect(page.locator('#bPhoneErr')).toHaveText('Please enter your mobile number.');
    await expect(page.getByTestId('booking-date')).toHaveAttribute('aria-invalid', 'true');
  });

  test('a valid booking shows a confirmation', async ({ page }) => {
    await page.getByTestId('booking-reason').selectOption('exchange');
    await page.getByTestId('booking-date').fill('2026-12-05');
    await page.getByTestId('booking-time').selectOption('17:30');
    await page.getByTestId('booking-name').fill('Arjun');
    await page.getByTestId('booking-phone').fill('98765 43210');
    await page.getByTestId('booking-submit').click();
    await expect(page.getByTestId('booking-confirmation')).toContainText("We'll see you on Sat 5 Dec at 5:30 pm to exchange old gold for new.");
    await expect(page.getByTestId('send-whatsapp')).toHaveAttribute('href', /^https:\/\/wa\.me\/919043888938\?text=.*Sat%205%20Dec/);
    await page.getByRole('button', { name: 'Book another visit' }).click();
    await expect(page.getByTestId('booking-form')).toBeVisible();
  });
});
