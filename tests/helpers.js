// Shop times are in India Standard Time (UTC+5:30).
const ist = (isoLocal) => new Date(`${isoLocal}+05:30`);

const RATE = { k22: 11900, updated: '2026-12-02T09:30:00+05:30', source: 'shop' };

// Fix the clock to a moment in Chennai, serve a known 22K rate, then open the page.
async function openAt(page, isoLocal, { path = '/', rate = RATE } = {}) {
  await page.clock.setFixedTime(ist(isoLocal));
  await page.route('**/api/rate', route => rate
    ? route.fulfill({ json: rate })
    : route.fulfill({ status: 503, json: { error: 'rate unavailable' } }));
  await page.goto(path);
  await page.waitForFunction(() => document.body.dataset.rates);
}

module.exports = { ist, openAt, RATE };
