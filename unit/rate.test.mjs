import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentRate, setOverride, clearOverride, istDate, pinMatches, CACHE_HOURS } from '../lib/rate.js';

const chennaiFeed = (r22, r24, seen = {}) => async (url) => { seen.url = url; return new Response(JSON.stringify({ success: true, base: 'INR', unit: 'per gram', rates: { 'CHEN-22k': r22, 'CHEN-24k': r24 } })); };

function memoryKV() {
  const m = new Map();
  return {
    async get(k, type) { const v = m.get(k); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); }
  };
}
const feed = (spot22, calls = { n: 0 }) => async () => { calls.n++; return new Response(JSON.stringify({ price_gram_22k: spot22 })); };
const env = (extra = {}) => ({ RATES: memoryKV(), GOLDAPI_KEY: 'test', ...extra });

test('istDate uses Chennai time, not UTC', () => {
  assert.equal(istDate(new Date('2026-12-01T19:00:00Z')), '2026-12-02'); // 00:30 IST
});

test('market rate adds the local premium to spot', async () => {
  const r = await currentRate(env(), { fetchImpl: feed(11000) });
  assert.deepEqual([r.k22, r.source], [11660, 'market']); // 11,000 + 6%
});

test('premium is configurable', async () => {
  const r = await currentRate(env({ RATE_PREMIUM_PCT: '0' }), { fetchImpl: feed(11000) });
  assert.equal(r.k22, 11000);
});

test('market rate is cached between feed calls', async () => {
  const e = env(), calls = { n: 0 }, t0 = new Date('2026-12-02T03:00:00Z');
  await currentRate(e, { now: t0, fetchImpl: feed(11000, calls) });
  await currentRate(e, { now: new Date(+t0 + (CACHE_HOURS - 1) * 3600e3), fetchImpl: feed(11000, calls) });
  assert.equal(calls.n, 1);
  await currentRate(e, { now: new Date(+t0 + (CACHE_HOURS + 1) * 3600e3), fetchImpl: feed(11000, calls) });
  assert.equal(calls.n, 2);
});

test("shop's rate wins for the rest of the day, then lapses", async () => {
  const e = env(), morning = new Date('2026-12-02T04:00:00Z');
  await setOverride(e, 11750, morning);
  const r = await currentRate(e, { now: new Date('2026-12-02T15:00:00Z'), fetchImpl: feed(11000) }); // 20:30 IST
  assert.deepEqual([r.k22, r.source], [11750, 'shop']);
  const next = await currentRate(e, { now: new Date('2026-12-02T19:00:00Z'), fetchImpl: feed(11000) }); // 00:30 IST next day
  assert.equal(next.source, 'market');
});

test('clearing the override goes back to the market rate', async () => {
  const e = env(), now = new Date('2026-12-02T04:00:00Z');
  await setOverride(e, 11750, now);
  await clearOverride(e);
  const r = await currentRate(e, { now, fetchImpl: feed(11000) });
  assert.equal(r.source, 'market');
});

test('rejects impossible override rates', async () => {
  await assert.rejects(setOverride(env(), 116));
  await assert.rejects(setOverride(env(), NaN));
});

test('uses the last known rate when the feed is down', async () => {
  const e = env(), t0 = new Date('2026-12-02T03:00:00Z');
  await currentRate(e, { now: t0, fetchImpl: feed(11000) });
  const down = async () => new Response('nope', { status: 500 });
  const r = await currentRate(e, { now: new Date(+t0 + 24 * 3600e3), fetchImpl: down });
  assert.equal(r.k22, 11660);
  assert.equal(r.stale, true);
});

test('fails clearly with no key and nothing cached', async () => {
  await assert.rejects(currentRate({ RATES: memoryKV() }), /GOLDAPI_KEY/);
});

test('PIN check', () => {
  assert.equal(pinMatches('2468', '2468'), true);
  assert.equal(pinMatches('2469', '2468'), false);
  assert.equal(pinMatches('24680', '2468'), false);
  assert.equal(pinMatches('', ''), false);
  assert.equal(pinMatches('x', undefined), false);
});

test('uses the Chennai feed when a Metals-API key is set', async () => {
  const seen = {};
  const r = await currentRate({ RATES: memoryKV(), METALS_API_KEY: 'k', GOLDAPI_KEY: 'g' }, { fetchImpl: chennaiFeed(11720, 12786, seen) });
  assert.deepEqual([r.k22, r.k24, r.source], [11720, 12786, 'chennai']);
  assert.match(seen.url, /gold-price-india\?access_key=k&symbols=CHEN-22k,CHEN-24k$/);
});

test('RATE_SOURCE can force the market feed', async () => {
  const r = await currentRate({ RATES: memoryKV(), METALS_API_KEY: 'k', GOLDAPI_KEY: 'g', RATE_SOURCE: 'market' }, { fetchImpl: feed(11000) });
  assert.equal(r.source, 'market');
});

test('a refused Chennai request falls back to the last rate', async () => {
  const e = { RATES: memoryKV(), METALS_API_KEY: 'k' }, t0 = new Date('2026-12-06T03:00:00Z');
  await currentRate(e, { now: t0, fetchImpl: chennaiFeed(11720, 12786) });
  const refused = async () => new Response(JSON.stringify({ success: false, error: { code: 101 } }));
  const r = await currentRate(e, { now: new Date(+t0 + 24 * 3600e3), fetchImpl: refused });
  assert.deepEqual([r.k22, r.source, r.stale], [11720, 'chennai', true]);
});

test('shop override can include a 24K rate', async () => {
  const e = env(), now = new Date('2026-12-06T04:00:00Z');
  await setOverride(e, 11750, now, 12820);
  const r = await currentRate(e, { now, fetchImpl: feed(11000) });
  assert.deepEqual([r.k22, r.k24, r.source], [11750, 12820, 'shop']);
});
