# EN Mathura Gold Jewellery · website

The website for **EN Mathura Gold Jewellery**. Every price on the site follows today's Chennai 22K (916) gold rate.

> **Status: preview.** The shop's address, phone, WhatsApp number, hours and real catalogue are still to come. Placeholders are marked `TODO` in [`public/shop.js`](public/shop.js).

## What it does

| Feature | What the visitor gets |
| --- | --- |
| Today's gold rate | The Chennai 22K and 24K rates per gram and the 22K price of a sovereign (8 g), with the time they were updated. |
| Price calculator | Enter a weight and making charge to see the gold value, making charge, GST and total. |
| Collection | 22K pieces filtered by type and sorted by price or weight. Each price is worked out from today's rate and opens into a breakdown, line by line. |
| Saved pieces | Visitors tap the heart to save pieces, then ask the shop to keep them ready for a visit. |
| Old gold | An instant estimate for exchanging old gold or selling it for cash. |
| Visit booking | Visits for valuation, exchange, viewing or bridal consultations, offered only within opening hours. |
| Enquiries | Requests open WhatsApp with the details filled in, addressed to the shop's number. |

## How today's rate works

Each morning the owner copies the Chennai gold rate into the private rate page, `/admin.html`, with the shop PIN. The 24K rate is optional. Without it, the site works out 24K from the 22K rate.

`GET /api/rate` (a Cloudflare Pages Function) decides the rate in this order:

1. **The shop's Chennai rate for today**, from `/admin.html`. It lapses at midnight IST, so yesterday's rate is never shown as today's.
2. **An estimate from the market rate**, if the shop hasn't set today's rate yet. It comes from [goldapi.io](https://www.goldapi.io), with `RATE_PREMIUM_PCT` added to bring the spot price up to Chennai rates. It's cached for 8 hours, so the feed is called about 90 times a month, inside the free plan. The page labels it as an estimate.
3. **The last estimate** fetched, if the feed is down.

A paid [Metals-API](https://metals-api.com) key (`METALS_API_KEY`) can replace step 2 with Metals-API's Chennai 22K and 24K rates. `RATE_SOURCE` (`chennai` or `market`) forces one feed.

If the whole service is unreachable, the page falls back to `public/rates.json` and shows that rate's date. If even that fails, prices show "Price on request".

## Setting the daily rate

1. Open `/admin.html` on the live site. It's hidden from search engines, so bookmark it on the shop's phone.
2. Enter the shop PIN and today's Chennai 22K rate per gram, plus the 24K rate if you have it.
3. Tap **Set today's rate**. Every price on the site follows the new rate within a few minutes.

The page tells you which rate the website is showing, and reminds you when today's rate hasn't been set.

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
   - `GOLDAPI_KEY` (secret, recommended): a free API key from goldapi.io, for the estimate on days the shop hasn't set a rate
   - `RATE_PREMIUM_PCT` (optional, default `6`): the percentage added to spot. Adjust it once so the estimate matches the usual Chennai rate.
   - `METALS_API_KEY` (secret, optional, paid): uses Metals-API's Chennai rates instead of the estimate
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
