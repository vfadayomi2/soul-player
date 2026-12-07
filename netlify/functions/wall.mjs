/* Soul Food Gospel Radio - shout-out Wall for the Soul Player.
   Deploy at: netlify/functions/wall.mjs   (served at /api/wall via netlify.toml)

   Replaces the old Firebase backend, which now refuses anonymous reads.

   GET    /api/wall              - public. Returns { posts: [...] }, newest first.
   POST   /api/wall              - public. Body { name, location, msg }. Posts a shout-out.
                                   Returns 422 { blocked: true } if the message is blocked.
   DELETE /api/wall?id=<id>      - needs the header  x-sfg-key: <SFG_TICKER_KEY>

   Two things the Firebase version got wrong, fixed here:
     - the word filter ran in the browser, so anyone posting straight to the database
       skipped it entirely. It now runs here, where it cannot be bypassed.
     - deleting was guarded by a password sitting in the public page source. It now needs
       the same secret key as the ticker, which lives only in Netlify. */

import { getStore } from '@netlify/blobs';

const KEY = 'posts';
const MAX = 60;                 // posts kept on the wall
const LIMITS = { name: 40, location: 40, msg: 280 };
const THROTTLE_MS = 30000;      // one post per person per 30s

/* Whole post is refused if it contains one of these. */
const PHRASES = [
  'i hate you', 'hate you all', 'i hate everyone', 'kill yourself', 'kill your',
  'go to hell', 'drop dead', 'go die', 'i hope you die', 'i wish you were dead',
  'you are trash', 'you are worthless', 'shut up', 'shut your'
];

/* Individual words are masked. */
const BADWORDS = [
  'fuck', 'shit', 'bitch', 'cunt', 'damn', 'bastard', 'nigger', 'nigga', 'whore',
  'slut', 'piss', 'cock', 'dick', 'pussy', 'crap', 'arse', 'bollocks', 'wanker',
  'twat', 'hate', 'kill', 'murder'
];

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type, x-sfg-key',
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS'
    }
  });

/* Drop any markup whole rather than just its brackets, so "<b>hi</b>" becomes "hi", not "bhi/b". */
const tidy = (v, max) =>
  String(v ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/* Returns the cleaned message, or null if the whole post should be refused. */
function filterMsg(text) {
  const lower = text.toLowerCase();
  if (PHRASES.some((p) => lower.includes(p))) return null;
  let out = text;
  for (const w of BADWORDS) out = out.replace(new RegExp('\\b' + w + '\\b', 'gi'), '***');
  return out;
}

export default async (request) => {
  if (request.method === 'OPTIONS') return json({});

  /* Strong consistency matters here: with the default (eventual) reads, two posts arriving
     close together can each read a stale list and the second write silently loses the first. */
  const store = getStore({ name: 'sfg-wall', consistency: 'strong' });
  const url = new URL(request.url);

  if (request.method === 'GET') {
    const posts = (await store.get(KEY, { type: 'json' })) || [];
    return json({ posts, count: posts.length });
  }

  if (request.method === 'DELETE') {
    const secret = process.env.SFG_TICKER_KEY;
    if (!secret || request.headers.get('x-sfg-key') !== secret) {
      return json({ error: 'Not authorised' }, 401);
    }
    const id = url.searchParams.get('id');
    let posts = (await store.get(KEY, { type: 'json' })) || [];
    const before = posts.length;
    posts = id === 'all' ? [] : posts.filter((p) => p.id !== id);
    await store.setJSON(KEY, posts);
    return json({ ok: true, removed: before - posts.length, count: posts.length });
  }

  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON' }, 400); }

  const name = tidy(body.name, LIMITS.name);
  const location = tidy(body.location, LIMITS.location);
  const raw = tidy(body.msg, LIMITS.msg);
  if (!name || !raw) return json({ error: 'Please enter your name and message' }, 400);

  const msg = filterMsg(raw);
  if (msg === null) return json({ blocked: true }, 422);

  let posts = (await store.get(KEY, { type: 'json' })) || [];
  const now = Date.now();

  // same person posting the same thing twice, or hammering the button
  const recent = posts.find((p) => p.name === name && (p.msg === msg || now - p.ts < THROTTLE_MS));
  if (recent) return json({ error: 'That one is already up — give it a moment' }, 429);

  const post = { id: now.toString(36) + Math.random().toString(36).slice(2, 8), name, location, msg, ts: now };
  posts.unshift(post);
  posts = posts.slice(0, MAX);
  await store.setJSON(KEY, posts);

  return json({ ok: true, post });
};
