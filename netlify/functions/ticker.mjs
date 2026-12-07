/* Soul Food Gospel Radio - ticker feed for the Soul Player.
   Deploy at: netlify/functions/ticker.mjs   (served at /api/ticker via netlify.toml)

   GET  /api/ticker   - public. Returns { items: [...] } for the player to scroll.
   POST /api/ticker   - needs the header  x-sfg-key: <SFG_TICKER_KEY>
                        body { items:[{song,artist,name,town,dedication}] }  replaces the list
                        body { add:{...} }                                   adds one request
                        body { clear:true }                                  empties the ticker

   Only approved requests are ever posted here, so nothing reaches the bar unseen.
   The key lives in Netlify as the environment variable SFG_TICKER_KEY - never in the repo. */

import { getStore } from '@netlify/blobs';

const KEY = 'approved';
const MAX = 12;                 // keep the loop short enough to come round again
const FIELDS = ['song', 'artist', 'name', 'town', 'dedication'];

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      // no caching: a newly approved request should reach the player on its next poll,
      // not up to a minute later when a CDN copy expires
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type, x-sfg-key',
      'access-control-allow-methods': 'GET, POST, OPTIONS'
    }
  });

/* Trim to the fields the bar shows, cap the lengths, strip anything that could carry markup. */
function clean(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const f of FIELDS) {
    const v = String(raw[f] ?? '')
      .replace(/<[^>]*>/g, ' ')   // drop markup whole, not just its brackets
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (v) out[f] = v.slice(0, f === 'dedication' ? 120 : 60);
  }
  return out.song ? out : null;
}

export default async (request) => {
  if (request.method === 'OPTIONS') return json({});

  /* Strong consistency: a stale read when two requests are published together would make the
     second write drop the first. */
  const store = getStore({ name: 'sfg-ticker', consistency: 'strong' });

  if (request.method === 'GET') {
    const items = (await store.get(KEY, { type: 'json' })) || [];
    return json({ items, count: items.length });
  }

  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const secret = process.env.SFG_TICKER_KEY;
  if (!secret || request.headers.get('x-sfg-key') !== secret) {
    return json({ error: 'Not authorised' }, 401);
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON' }, 400); }

  let items = (await store.get(KEY, { type: 'json' })) || [];

  if (body.clear) {
    items = [];
  } else if (Array.isArray(body.items)) {
    items = body.items.map(clean).filter(Boolean);
  } else if (body.add) {
    const one = clean(body.add);
    if (!one) return json({ error: 'A request needs at least a song title' }, 400);
    // same song for the same person twice is a repeat, not a second request
    items = items.filter((i) => !(i.song === one.song && i.name === one.name));
    items.unshift(one);
  } else {
    return json({ error: 'Send items, add, or clear' }, 400);
  }

  items = items.slice(0, MAX);
  await store.setJSON(KEY, items);
  return json({ ok: true, count: items.length, items });
};
