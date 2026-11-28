import { currentRate } from '../../lib/rate.js';

export async function onRequestGet({ env }) {
  try {
    const rate = await currentRate(env);
    return Response.json(rate, { headers: { 'cache-control': 'public, max-age=300' } });
  } catch (err) {
    return Response.json({ error: 'rate unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
