// Lake leaderboards. Pure logic, so it can be tested with an in-memory store.
import { SPECIES } from '../../src/game/data/species.js';
import { lakes } from '../../src/data/lakes.js';

const LAKES = Object.fromEntries(lakes.map((l) => [l.slug, new Set(l.species.map((s) => s.id))]));
const BAD = /(fuck|shit|cunt|nigg|fag|bitch|dick|cock|puss|whore|slut|rape|nazi|hitler|kkk)/i;
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });

export function weekKey(t) {
  const d = new Date(t);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back)).toISOString().slice(0, 10);
}
export function cleanName(n) {
  const s = String(n || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (s.length < 2 || BAD.test(s.replace(/[^a-z]/gi, ''))) return null;
  return s;
}

export async function handle(req, store, now = Date.now()) {
  if (req.method === 'GET') {
    const u = new URL(req.url);
    const lake = u.searchParams.get('lake');
    const sp = u.searchParams.get('species') || 'all';
    const period = u.searchParams.get('period') === 'all' ? 'all' : 'week';
    if (!LAKES[lake]) return json({ error: 'unknown lake' }, 400);
    const board = (await store.get(`lake/${lake}`, { type: 'json' })) || {};
    let list;
    if (period === 'all') list = sp === 'all' ? board.all : board.sp?.[sp];
    else list = board.wk === weekKey(now) ? (sp === 'all' ? board.week : board.wsp?.[sp]) : [];
    const entries = (list || []).slice(0, 25).map((e) => ({ n: e.n, s: e.s, w: e.w, l: e.l, r: e.r, t: e.t }));
    return json({ entries }, 200, { 'cache-control': 'public, max-age=15' });
  }
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  let b;
  try { b = await req.json(); } catch (e) { return json({ error: 'bad request' }, 400); }
  const lake = b.lake, sp = b.species;
  if (!LAKES[lake] || !LAKES[lake].has(sp)) return json({ error: 'that fish does not live in that lake' }, 400);
  const S = SPECIES[sp];
  const wt = Number(b.wt), len = Number(b.len);
  if (!(wt > 0 && wt <= S.size.cap + 0.01)) return json({ error: 'weight out of range' }, 400);
  const expLen = Math.pow(wt / S.size.a, 1 / S.size.b);
  if (!(len > expLen * 0.85 && len < expLen * 1.15)) return json({ error: 'length does not match weight' }, 400);
  const name = cleanName(b.name);
  if (!name) return json({ error: 'pick a different angler name' }, 400);
  const pid = String(b.pid || '').replace(/[^a-z0-9]/gi, '').slice(0, 32);
  if (pid.length < 4) return json({ error: 'missing player id' }, 400);
  const rlKey = `rl/${pid}`;
  const day = new Date(now).toISOString().slice(0, 10);
  const rl = (await store.get(rlKey, { type: 'json' })) || { t: 0, day: '', n: 0 };
  if (now - rl.t < 12000) return json({ error: 'one catch at a time' }, 429);
  if (rl.day === day && rl.n >= 150) return json({ error: 'daily posting limit reached' }, 429);
  await store.setJSON(rlKey, { t: now, day, n: rl.day === day ? rl.n + 1 : 1 });
  const e = { n: name, s: sp, w: Math.round(wt * 100) / 100, l: Math.round(len * 10) / 10, r: String(b.rig || '').slice(0, 40), b: String(b.bait || '').slice(0, 30), d: Math.round(Number(b.depth) || 0), t: now, p: pid.slice(0, 8) };
  const key = `lake/${lake}`;
  const board = (await store.get(key, { type: 'json' })) || {};
  const wk = weekKey(now);
  if (board.wk !== wk) { board.wk = wk; board.week = []; board.wsp = {}; }
  const ins = (arr, max) => (arr || []).concat(e).sort((x, y) => y.w - x.w).slice(0, max);
  board.all = ins(board.all, 50);
  board.week = ins(board.week, 50);
  board.sp = board.sp || {}; board.wsp = board.wsp || {};
  board.sp[sp] = ins(board.sp[sp], 25);
  board.wsp[sp] = ins(board.wsp[sp], 25);
  await store.setJSON(key, board);
  const rank = (arr) => { const i = arr.indexOf(e); return i >= 0 ? i + 1 : null; };
  return json({ ok: true, rankAll: rank(board.all), rankWeek: rank(board.week), rankSpecies: rank(board.sp[sp]) });
}
