import { rigs } from '../data/rigs/index.js';
import { species } from '../data/species.js';
import { regions } from '../data/regions.js';
import { kits } from '../data/kits.js';
import { lakes } from '../data/lakes.js';
import { guideLakes } from '../data/guideLakes.js';
import { hooks, lures } from '../data/tackle.js';

export function GET() {
  const base = 'https://rigme.com';
  const urls = [
    '/', '/play/', '/lakes/', '/rigs/', '/species/', '/regions/', '/kits/', '/guides/', '/guides/list-your-service/', '/knots/', '/tackle/', '/tackle/hooks/', '/tackle/lures/', '/about/', '/disclosure/', '/contact/',
    ...rigs.map((r) => `/rigs/${r.slug}/`),
    ...species.map((s) => `/species/${s.slug}/`),
    ...regions.map((r) => `/regions/${r.slug}/`),
    ...kits.map((k) => `/kits/${k.slug}/`),
    ...lakes.map((l) => `/lakes/${l.slug}/`),
    ...guideLakes.map((l) => `/lakes/${l.slug}/`),
    ...hooks.map((h) => `/tackle/hooks/${h.slug}/`),
    ...lures.map((l) => `/tackle/lures/${l.slug}/`),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
