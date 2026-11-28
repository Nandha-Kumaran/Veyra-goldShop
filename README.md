# EN Mathura Gold Jewellery · website

The website for **EN Mathura Gold Jewellery**. Every price on the site follows today's 22K (916) gold rate.

> **Status: preview.** The shop's address, phone, WhatsApp number, hours and real catalogue are still to come. Placeholders are marked `TODO` in [`public/shop.js`](public/shop.js).

## What it does

| Feature | What the visitor gets |
| --- | --- |
| Today's gold rate | The 22K rate per gram and per sovereign (8 g), with the time it was updated. |
| Price calculator | Enter a weight and making charge to see the gold value, making charge, GST and total. |
| Collection | 22K pieces filtered by type and sorted by price or weight. Each price is worked out from today's rate and opens into a breakdown, line by line. |
| Saved pieces | Visitors tap the heart to save pieces, then ask the shop to keep them ready for a visit. |
| Old gold | An instant estimate for exchanging old gold or selling it for cash. |
| Visit booking | Visits for valuation, exchange, viewing or bridal consultations, offered only within opening hours. |
| Enquiries | Requests open WhatsApp with the details filled in, addressed to the shop's number. |

## How today's rate works

`GET /api/rate` (a Cloudflare Pages Function) decides the rate in this order:

1. **The shop's own rate**, if the owner set one today on `/admin.html` with the shop PIN. It lapses at midnight IST.
2. **The market rate** from [goldapi.io](https://www.goldapi.io), with `RATE_PREMIUM_PCT` added to bring the spot price up to local board rates. It's cached for 8 hours, so the feed is called about 90 times a month, inside the free plan.
3. **The last market rate** fetched, if the feed is down.

If the whole service is unreachable, the page falls back to `public/rates.json`. If even that fails, prices show "Price on request".

## Project layout

- `public/`: the site (plain HTML, CSS and JavaScript with no build step) and the rate admin page
- `functions/api/`: `rate.js` and `admin-rate.js`, the Pages Functions
- `lib/rate.js`: the rate logic, shared by the functions and unit-tested
- `unit/`: unit tests for the rate logic (Node's built-in test runner)
- `tests/`: Playwright end-to-end tests
- `.github/workflows/tests.yml`: runs every test on each push and pull request

## Deploy on Cloudflare Pages

1. Create a Pages project connected to this repository. Set the framework preset to **None**, leave the build command empty, and set the build output directory to `public`.
2. Create a KV namespace (for example `en-mathura-rates`) and bind it to the project as **`RATES`**.
3. Under **Settings > Variables and secrets**, add:
   - `ADMIN_PIN` (secret): the PIN the shop uses on `/admin.html`
   - `GOLDAPI_KEY` (secret): a free API key from goldapi.io
   - `RATE_PREMIUM_PCT` (optional, default `6`): the percentage added to spot. Adjust it once so the market rate matches the shop's usual board rate.
4. Add the shop's domain under **Custom domains**.

## Run locally

```sh
npm install
npm start                      # static site only, at http://localhost:4173
echo "ADMIN_PIN=1234" > .dev.vars
npm run dev                    # site plus rate API, with a local KV store
```

## Tests

```sh
npx playwright install chromium webkit
npm test                       # unit tests, then Playwright on desktop Chrome, Android and iPhone
```

The Playwright suite checks price maths at different rates, the rate fallbacks, filters and sorting, saved pieces, WhatsApp enquiry links, form validation, opening hours in IST from any time zone, the admin page, accessibility (axe, WCAG 2.1 AA), console errors and horizontal overflow.

## Author

Designed, built and tested by Nandha Kumar, Founder of [VEYRA](https://veyra-automation.pages.dev) ([@Nandha-Kumaran](https://github.com/Nandha-Kumaran)).
