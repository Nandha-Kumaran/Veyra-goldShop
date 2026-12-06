// Today's 22K gold rate for EN Mathura Gold Jewellery.
//
// Order of precedence:
//   1. The shop's own rate, set on /admin for today (Chennai date). It lapses at midnight IST.
//   2. The feed rate, cached so the feed is called at most once every CACHE_HOURS:
//      - 'chennai' (default when METALS_API_KEY is set): Chennai 22K and 24K retail rates from Metals-API
//      - 'market': goldapi.io spot price plus RATE_PREMIUM_PCT
//      RATE_SOURCE can force one of them.
//   3. The last market rate we ever fetched, if the feed is down.
// The front end falls back to /rates.json if this whole service is unreachable.

export const TZ = 'Asia/Kolkata';
export const CACHE_HOURS = 8;
const KEY_OVERRIDE = 'rate:override';
const KEY_MARKET = 'rate:feed';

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
  const premium = env.RATE_PREMIUM_PCT === undefined ? 6 : Number(env.RATE_PREMIUM_PCT);
  const k22 = Math.round(Number(data.price_gram_22k) * (1 + premium / 100));
  const k24 = Math.round(Number(data.price_gram_24k) * (1 + premium / 100));
  if (!validRate(k22)) throw new Error('gold feed gave an unusable rate');
  return { k22, k24: validRate(k24) ? k24 : undefined, source: 'market' };
}

// Metals-API publishes Chennai's own retail rates in rupees per gram (symbols CHEN-22k and CHEN-24k).
export async function fetchChennaiRate(env, fetchImpl = fetch) {
  if (!env.METALS_API_KEY) throw new Error('METALS_API_KEY is not set');
  const url = `https://metals-api.com/api/gold-price-india?access_key=${encodeURIComponent(env.METALS_API_KEY)}&symbols=CHEN-22k,CHEN-24k`;
  const res = await fetchImpl(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`Chennai feed answered ${res.status}`);
  const data = await res.json();
  if (data.success === false) throw new Error('Chennai feed refused the request');
  const k22 = Math.round(Number(data.rates && data.rates['CHEN-22k']));
  const k24 = Math.round(Number(data.rates && data.rates['CHEN-24k']));
  if (!validRate(k22)) throw new Error('Chennai feed gave an unusable 22K rate');
  return { k22, k24: validRate(k24) ? k24 : undefined, source: 'chennai' };
}

export function feedFor(env) {
  const src = env.RATE_SOURCE || (env.METALS_API_KEY ? 'chennai' : 'market');
  return src === 'chennai' ? fetchChennaiRate : fetchMarketRate;
}

export async function currentRate(env, { now = new Date(), fetchImpl = fetch } = {}) {
  const kv = env.RATES;
  const today = istDate(now);

  const override = await kv.get(KEY_OVERRIDE, 'json');
  if (override && override.date === today && validRate(override.k22)) {
    return { k22: override.k22, k24: override.k24, updated: override.updated, source: 'shop' };
  }

  const cached = await kv.get(KEY_MARKET, 'json');
  const fresh = cached && now - new Date(cached.updated) < CACHE_HOURS * 3600e3;
  if (fresh) return { ...cached };

  try {
    const r = await feedFor(env)(env, fetchImpl);
    const entry = { ...r, updated: now.toISOString() };
    await kv.put(KEY_MARKET, JSON.stringify(entry));
    return entry;
  } catch (err) {
    if (cached) return { ...cached, stale: true };
    throw err;
  }
}

export async function setOverride(env, k22, now = new Date(), k24) {
  if (!validRate(k22)) throw new Error('Rate must be between ₹1,000 and ₹1,00,000 a gram.');
  if (k24 !== undefined && !validRate(k24)) throw new Error('24K rate must be between ₹1,000 and ₹1,00,000 a gram.');
  const entry = { k22: Math.round(k22), k24: k24 === undefined ? undefined : Math.round(k24), date: istDate(now), updated: now.toISOString() };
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
