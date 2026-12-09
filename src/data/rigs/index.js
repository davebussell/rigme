import bass from './bass.js';
import walleye from './walleye.js';
import multi from './multi.js';
import trout from './trout.js';

export const rigs = [...bass, ...walleye, ...multi, ...trout];

export const categories = [
  { slug: 'bass', name: 'Bass', blurb: 'Largemouth and smallmouth rigs — finesse to punching.' },
  { slug: 'walleye', name: 'Walleye', blurb: 'Live-bait, jig and trolling rigs for Canada\'s favourite eater.' },
  { slug: 'trout', name: 'Trout & Steelhead', blurb: 'Stream, fly and float rigs for trout, steelhead and salmon.' },
  { slug: 'pike', name: 'Pike & Muskie', blurb: 'Wire-leader rigs for toothy fish.' },
  { slug: 'panfish', name: 'Panfish', blurb: 'Perch, crappie and sunfish rigs for a full bucket.' },
  { slug: 'catfish', name: 'Catfish & Carp', blurb: 'Bottom rigs for big, strong river fish.' },
  { slug: 'ice', name: 'Ice Fishing', blurb: 'Tip-up and jigging setups for hard water.' },
  { slug: 'multi', name: 'Multi-species', blurb: 'Rigs that catch a bit of everything.' },
];

export const bySlug = Object.fromEntries(rigs.map((r) => [r.slug, r]));
export const rigsFor = (speciesSlug) => rigs.filter((r) => r.species.includes(speciesSlug));
export const rigsIn = (cat) => rigs.filter((r) => r.category === cat);
// A rig's name for use mid-sentence: lower case, proper nouns kept, the "(also called)" part dropped.
export const rigInSentence = (name) => name.replace(/\s*\(.*\)$/, '').toLowerCase().replace(/\b(texas|carolina|ned|tokyo|lindy)\b/g, (w) => w[0].toUpperCase() + w.slice(1));
