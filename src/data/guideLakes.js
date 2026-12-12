// Lake guides for lakes that are not (yet) in the RigMe game, chosen by search volume
// (Semrush, US and Canada databases, December 2026). One JSON file per lake in ./guide-lakes/.
// Every fact carries a source key into that lake's own `sources`; the page prints them.
// Researched 2026-12-12 from government fisheries pages, tourism boards and Wikipedia.
import { lakes as gameLakes } from './lakes.js';

const files = import.meta.glob('./guide-lakes/*.json', { eager: true });
const order = ['lake-erie', 'lake-ontario', 'lake-huron', 'lake-michigan', 'rice-lake', 'lake-nipissing', 'lake-scugog', 'kootenay-lake', 'kentucky-lake', 'lake-travis', 'lake-george', 'lake-winnebago'];

const km = (a, b) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

export const guideLakes = Object.values(files)
  .map((m) => m.default || m)
  .sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug))
  .map((l) => {
    // The closest game lake, so a reader can practise on similar water.
    const near = [...gameLakes].sort((x, y) => km(l, x) - km(l, y))[0];
    return { ...l, practise: { slug: near.slug, name: near.name, km: Math.round(km(l, near)) } };
  });

export const allLakes = [
  ...gameLakes.map((l) => ({ slug: l.slug, name: l.name, region: l.region, blurb: l.blurb, regions: l.regions || [], game: true })),
  ...guideLakes.map((l) => ({ slug: l.slug, name: l.name, region: l.region, blurb: l.blurb, regions: l.regions || [], game: false })),
];
