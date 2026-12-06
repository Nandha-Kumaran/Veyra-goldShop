import { currentRate, setOverride, clearOverride, pinMatches } from '../../lib/rate.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// POST { pin, action: 'set', k22 } sets the shop's rate for today.
// POST { pin, action: 'clear' } goes back to the market rate.
export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Send JSON.' }, 400); }

  if (!pinMatches(String(body.pin || ''), env.ADMIN_PIN)) {
    await new Promise(r => setTimeout(r, 800)); // slow down guessing
    return json({ error: 'Wrong PIN.' }, 401);
  }

  try {
    if (body.action === 'set') await setOverride(env, Number(body.k22), new Date(), body.k24 ? Number(body.k24) : undefined);
    else if (body.action === 'clear') await clearOverride(env);
    else return json({ error: 'Unknown action.' }, 400);
  } catch (err) {
    return json({ error: err.message }, 400);
  }

  try { return json(await currentRate(env)); } catch { return json({ ok: true }); }
}
