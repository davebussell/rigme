// Lake leaderboards (Netlify Function + Blobs).
export async function postCatch(c) {
  try {
    const r = await fetch('/api/leaderboard', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) });
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { error: j.error || 'Could not post' };
  } catch (e) { return { error: 'offline' }; }
}
export async function getBoard(lake, species = 'all', period = 'week') {
  try {
    const r = await fetch(`/api/leaderboard?lake=${encodeURIComponent(lake)}&species=${encodeURIComponent(species)}&period=${period}`);
    if (!r.ok) return { entries: [], error: 'unavailable' };
    return await r.json();
  } catch (e) { return { entries: [], error: 'offline' }; }
}
