import { getStore } from '@netlify/blobs';
import { handle } from '../lib/leaderboard-core.mjs';

// Previews and branch deploys write to their own store, never the live boards.
export default async (req, context) => {
  const live = context?.deploy?.context === 'production';
  const store = getStore({ name: live ? 'leaderboards' : 'leaderboards-preview', consistency: 'strong' });
  try { return await handle(req, store); }
  catch (e) { return new Response(JSON.stringify({ error: 'leaderboard unavailable' }), { status: 503, headers: { 'content-type': 'application/json' } }); }
};

export const config = { path: '/api/leaderboard' };
