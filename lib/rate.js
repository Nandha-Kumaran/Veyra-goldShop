// Today's 22K gold rate for EN Mathura Gold Jewellery.
//
// Order of precedence:
//   1. The shop's own rate, set on /admin for today (Chennai date). It lapses at midnight IST.
//   2. The market rate from the feed, cached so the feed is called at most once every CACHE_HOURS.
//   3. The last market rate we ever fetched, if the feed is down.
// The front end falls back to /rates.json if this whole service is unreachable.

export const TZ = 'Asia/Kolkata';
export const CACHE_HOURS = 8;
const KEY_OVERRIDE = 'rate:override';
const KEY_MARKET = 'rate:market';

export function istDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function validRate(n) {
  return Number.isFinite(n) && n >= 1000 && n <= 100000;
}

// goldapi.io returns spot prices. Indian shop rates sit above spot (import duty and local premium),
// so RATE_PREMIUM_PCT lifts the spot 22K price to match local board rates. Default 6%.
export async function fetchMarketRate(env, fetchImpl = fetch) {
  if (!env.GOLDAPI_KEY) throw new Error('GOLDAPI_KEY is not set');
  const res = await fetchImpl('https://www.goldapi.io/api/XAU/INR', {
    headers: { 'x-access-token': env.GOLDAPI_KEY, accept: 'application/json' }
  });
  if (!res.ok) throw new Error(`gold feed answered ${res.status}`);
  const data = await res.json();
  const spot22 = Number(data.price_gram_22k);
  const premium = env.RATE_PREMIUM_PCT === undefined ? 6 : Number(env.RATE_PREMIUM_PCT);
  const k22 = Math.round(spot22 * (1 + premium / 100));
  if (!validRate(k22)) throw new Error('gold feed gave an unusable rate');
  return k22;
}

export async function currentRate(env, { now = new Date(), fetchImpl = fetch } = {}) {
  const kv = env.RATES;
  const today = istDate(now);

  const override = await kv.get(KEY_OVERRIDE, 'json');
  if (override && override.date === today && validRate(override.k22)) {
    return { k22: override.k22, updated: override.updated, source: 'shop' };
  }

  const cached = await kv.get(KEY_MARKET, 'json');
  const fresh = cached && now - new Date(cached.updated) < CACHE_HOURS * 3600e3;
  if (fresh) return { k22: cached.k22, updated: cached.updated, source: 'market' };

  try {
    const k22 = await fetchMarketRate(env, fetchImpl);
    const entry = { k22, updated: now.toISOString() };
    await kv.put(KEY_MARKET, JSON.stringify(entry));
    return { ...entry, source: 'market' };
  } catch (err) {
    if (cached) return { k22: cached.k22, updated: cached.updated, source: 'market', stale: true };
    throw err;
  }
}

export async function setOverride(env, k22, now = new Date()) {
  if (!validRate(k22)) throw new Error('Rate must be between ₹1,000 and ₹1,00,000 a gram.');
  const entry = { k22: Math.round(k22), date: istDate(now), updated: now.toISOString() };
  await env.RATES.put(KEY_OVERRIDE, JSON.stringify(entry));
  return entry;
}

export async function clearOverride(env) {
  await env.RATES.delete(KEY_OVERRIDE);
}

// Constant-time comparison so the PIN can't be guessed character by character.
export function pinMatches(given, expected) {
  if (typeof given !== 'string' || typeof expected !== 'string' || !expected) return false;
  const a = new TextEncoder().encode(given), b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] || 0) ^ (b[i] || 0);
  return diff === 0;
}
