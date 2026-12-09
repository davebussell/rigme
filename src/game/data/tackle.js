// Rigs, bait and shop items. Rig ids match rigme.com rig pages where one exists.
// Prices are in-game coins only. Nothing here costs real money.

export const BAITS = {
  minnow: { name: 'Live minnow', short: 'Minnow', live: true, size: 2, price: 0, start: true },
  'minnow-s': { name: 'Small minnow (crappie size)', short: 'Small minnow', live: true, size: 1, price: 0, start: true },
  crawler: { name: 'Nightcrawler', short: 'Crawler', live: true, size: 2, price: 0, start: true },
  'worm-piece': { name: 'Piece of worm', short: 'Worm piece', live: true, size: 1, price: 0, start: true },
  leech: { name: 'Ribbon leech', short: 'Leech', live: true, size: 2, price: 30 },
  waxworm: { name: 'Waxworms', short: 'Waxworm', live: true, size: 1, price: 20 },
  cutbait: { name: 'Cut bait', short: 'Cut bait', live: false, size: 2, price: 25 },
  deadbait: { name: 'Dead smelt / sucker', short: 'Deadbait', live: false, size: 3, price: 30 },
  worm: { name: '7" plastic worm', short: 'Plastic worm', size: 2, price: 30 },
  creature: { name: 'Creature bait / craw', short: 'Creature', size: 2, price: 30 },
  finesse: { name: 'Finesse plastic (drop shot / Ned)', short: 'Finesse plastic', size: 1, price: 30 },
  tube: { name: 'Tube', short: 'Tube', size: 2, price: 25 },
  grub: { name: 'Curly-tail grub', short: 'Grub', size: 1, price: 15, start: true },
  spoon: { name: 'Casting spoon (red and white)', short: 'Spoon', size: 2, price: 35 },
  'jig-spoon': { name: 'Jigging spoon', short: 'Jigging spoon', size: 2, price: 30 },
  'jig-rap': { name: 'Jigging minnow (Rap style)', short: 'Jigging minnow', size: 2, price: 40 },
  'glow-spoon': { name: 'Glow spoon (tip with a minnow head)', short: 'Glow spoon', size: 2, price: 30 },
  'crank-s': { name: 'Shallow crankbait (dives ~6 ft)', short: 'Shallow crank', size: 2, dive: 6, price: 40 },
  'crank-m': { name: 'Mid crankbait (dives ~12 ft)', short: 'Mid crank', size: 2, dive: 12, price: 45 },
  'crank-d': { name: 'Deep crankbait (dives ~22 ft)', short: 'Deep crank', size: 2, dive: 22, price: 50 },
  stickbait: { name: 'Minnow stickbait (runs ~4 ft)', short: 'Stickbait', size: 2, dive: 4, price: 35 },
  harness: { name: 'Spinner harness + crawler', short: 'Harness', live: true, size: 2, price: 30 },
  spinnerbait: { name: 'Spinnerbait', short: 'Spinnerbait', size: 2, price: 30 },
  bucktail: { name: 'Bucktail (muskie size)', short: 'Bucktail', size: 3, price: 60 },
  topwater: { name: 'Topwater frog / popper', short: 'Topwater', size: 2, price: 35 },
  dodger: { name: 'Dodger + wedding ring + corn', short: 'Dodger', size: 1, price: 40 },
  hoochie: { name: 'Flasher + hoochie', short: 'Hoochie', size: 2, price: 35 },
  streamer: { name: 'Smelt streamer fly (trolled)', short: 'Streamer', size: 2, price: 35 },
};

// kind: float | bottom | vertical | cast | troll | ice
// depth.mode: set (bait depth from surface) | bottom | offset (above bottom) | dive (lure) | rigger | surface | retrieve
// play: how the bite shows and what the right response is
export const RIGS = [
  { id: 'slip-bobber-rig', name: 'Slip bobber', kind: 'float', start: true, price: 0, kit: 'slip-bobber-kit',
    depth: { mode: 'set', min: 2, max: 45, def: 12 }, baits: ['leech', 'minnow', 'crawler', 'minnow-s'], hook: 'octopus', play: 'bobber', action: 'still', weedless: 0.3,
    tip: 'Set the stop so the bait rides just above the fish you mark (or a foot off bottom). Wait for the bobber to go under, then set.' },
  { id: 'fixed-bobber-rig', name: 'Fixed bobber', kind: 'float', start: true, price: 0, kit: 'panfish-float-kit',
    depth: { mode: 'set', min: 1, max: 6, def: 3 }, baits: ['worm-piece', 'minnow-s', 'waxworm', 'crawler'], hook: 'octopus', play: 'bobber', action: 'still', weedless: 0.4,
    tip: 'Shallow water only: the bobber clamps at a set depth. Great for panfish near weeds and reeds.' },
  { id: 'jig-and-minnow', name: 'Jig and minnow', kind: 'vertical', start: true, price: 0, kit: 'walleye-jig-kit',
    depth: { mode: 'bottom' }, baits: ['minnow', 'grub', 'tube', 'leech'], hook: 'jig', play: 'feel', action: 'jig', weedless: 0.2,
    tip: 'Hop it off bottom and let it fall on a tight line. Most bites come on the fall: a tick or extra weight. Set right away.' },
  { id: 'split-shot-rig', name: 'Split shot', kind: 'bottom', start: true, price: 0, kit: null,
    depth: { mode: 'bottom' }, baits: ['crawler', 'minnow', 'leech', 'worm-piece'], hook: 'octopus', play: 'feel', action: 'slow', weedless: 0.25,
    tip: 'The simplest bottom rig. Drag it slowly and feel for the pick-up.' },
  { id: 'hi-lo-rig', name: 'Hi-lo rig', kind: 'bottom', price: 40, kit: 'perch-rig-kit',
    depth: { mode: 'bottom' }, baits: ['minnow-s', 'worm-piece', 'waxworm', 'crawler'], hook: 'octopus', play: 'feel', action: 'still', weedless: 0.1,
    tip: 'Two small hooks above a sinker on bottom. Built for perch and whitefish.' },
  { id: 'lindy-rig', name: 'Lindy (live bait) rig', kind: 'bottom', price: 50, kit: 'lindy-rig-kit',
    depth: { mode: 'bottom' }, baits: ['leech', 'minnow', 'crawler'], hook: 'octopus', play: 'lindy', action: 'slow', weedless: 0.2,
    tip: 'Walking sinker, long snell, live bait. When a walleye picks it up, give it line for a few seconds, then set.' },
  { id: 'slip-sinker-rig', name: 'Slip sinker (catfish) rig', kind: 'bottom', price: 40, kit: 'catfish-rig-kit',
    depth: { mode: 'bottom' }, baits: ['cutbait', 'crawler', 'deadbait', 'minnow'], hook: 'circle', play: 'run', action: 'still', weedless: 0.15,
    tip: 'Bait on bottom on a circle hook. Let the fish load the rod, then just reel tight. No big hookset.' },
  { id: 'bottom-bouncer-rig', name: 'Bottom bouncer + harness', kind: 'troll', price: 70, kit: 'bottom-bouncer-kit',
    depth: { mode: 'bottom' }, baits: ['harness'], hook: 'octopus', play: 'troll', action: 'troll', moving: true, weedless: 0.3,
    tip: 'Troll 1 to 1.5 mph with the bouncer ticking bottom and the harness spinning just above it. Covers a lot of water.' },
  { id: 'three-way-rig', name: 'Three-way rig', kind: 'troll', price: 50, kit: 'three-way-rig-kit',
    depth: { mode: 'offset', min: 1, max: 6, def: 2 }, baits: ['stickbait', 'minnow', 'crawler'], hook: 'treble', play: 'troll', action: 'troll', moving: true, weedless: 0.15,
    tip: 'A dropper weight on bottom keeps a floating bait a set height above it. Drift or troll slowly.' },
  { id: 'drop-shot-rig', name: 'Drop shot', kind: 'vertical', price: 60, kit: 'drop-shot-kit',
    depth: { mode: 'offset', min: 0.5, max: 4, def: 1.5 }, baits: ['finesse', 'minnow-s', 'minnow', 'crawler'], hook: 'finesse', play: 'feel', action: 'jig', weedless: 0.2,
    tip: 'Weight on bottom, bait suspended above it. Shake the bait in place right over fish you mark on sonar.' },
  { id: 'texas-rig', name: 'Texas rig', kind: 'cast', price: 60, kit: 'texas-rig-kit',
    depth: { mode: 'bottom' }, baits: ['worm', 'creature'], hook: 'ewg', play: 'feel', action: 'slow', weedless: 0.95, needs: { rodMin: 3 },
    tip: 'Weedless. Pitch it into weeds and timber, hop it out. On a thump, reel down and set hard.' },
  { id: 'carolina-rig', name: 'Carolina rig', kind: 'cast', price: 60, kit: 'carolina-rig-kit',
    depth: { mode: 'bottom' }, baits: ['worm', 'creature', 'finesse'], hook: 'ewg', play: 'feel', action: 'slow', weedless: 0.6, needs: { rodMin: 3 },
    tip: 'Drag a heavy sinker across flats and points; the plastic floats behind on a leader.' },
  { id: 'ned-rig', name: 'Ned rig', kind: 'cast', price: 45, kit: 'ned-rig-kit',
    depth: { mode: 'bottom' }, baits: ['finesse'], hook: 'jig', play: 'feel', action: 'slow', weedless: 0.3,
    tip: 'A tiny mushroom jig and a short floating plastic. Drag it slowly on clear-water rock for smallmouth.' },
  { id: 'wacky-rig', name: 'Wacky rig', kind: 'cast', price: 40, kit: 'wacky-rig-kit',
    depth: { mode: 'retrieve', min: 1, max: 10, def: 4 }, baits: ['worm'], hook: 'octopus', play: 'feel', action: 'slow', weedless: 0.45,
    tip: 'A worm hooked in the middle, falling slowly beside cover. Most bites come on the fall.' },
  { id: 'wire-leader-spoon-rig', name: 'Spoon on wire leader', kind: 'cast', price: 50, kit: 'pike-spoon-kit',
    depth: { mode: 'retrieve', min: 2, max: 18, def: 6 }, baits: ['spoon', 'spinnerbait', 'bucktail'], hook: 'treble', play: 'cast', action: 'retrieve', weedless: 0.2, biteproof: true,
    tip: 'Cast along weed edges and count it down to the depth you want before you reel. The wire leader stops bite-offs.' },
  { id: 'quick-strike-rig', name: 'Quick-strike rig', kind: 'float', price: 70, kit: 'pike-quick-strike-kit',
    depth: { mode: 'set', min: 3, max: 25, def: 8 }, baits: ['deadbait'], hook: 'quickstrike', play: 'bobber', action: 'still', weedless: 0.2, biteproof: true, needs: { rodMin: 3 },
    tip: 'A big deadbait under a float on two small trebles. Set as soon as the float goes, so the fish is hooked in the mouth, not the gut.' },
  { id: 'flatline-trolling-rig', name: 'Crankbait trolling', kind: 'troll', price: 60, kit: 'trolling-kit',
    depth: { mode: 'dive' }, baits: ['stickbait', 'crank-s', 'crank-m', 'crank-d'], hook: 'treble', play: 'troll', action: 'troll', moving: true, weedless: 0.05,
    tip: 'Troll crankbaits at 1.5 to 2.5 mph. Pick a bait that dives to just above the fish you mark.' },
  { id: 'topwater', name: 'Topwater', kind: 'cast', price: 45, kit: null,
    depth: { mode: 'surface' }, baits: ['topwater'], hook: 'treble', play: 'cast', action: 'retrieve', weedless: 0.5,
    tip: 'Low light and warm water. Wait until you feel the weight of the fish before you set.' },
  { id: 'downrigger', name: 'Downrigger trolling', kind: 'troll', price: 0, kit: 'trolling-kit', needs: { item: 'downrigger' },
    depth: { mode: 'rigger', min: 10, max: 180, def: 45 }, baits: ['spoon', 'hoochie', 'dodger', 'streamer', 'stickbait'], hook: 'treble', play: 'troll', action: 'troll', moving: true, weedless: 0,
    tip: 'A cannonball weight takes your lure to an exact depth. Set it just above the fish or the temperature band you want.' },
  { id: 'ice-jigging-rig', name: 'Ice jigging rod', kind: 'ice', price: 0, kit: 'ice-jigging-kit', needs: { ice: true },
    depth: { mode: 'bottom' }, baits: ['jig-spoon', 'jig-rap', 'glow-spoon', 'minnow-s', 'waxworm'], hook: 'treble', play: 'feel', action: 'jig', weedless: 0.2,
    tip: 'Jig to call fish in on the flasher, then hold it still. Most bites come as the lure stops.' },
  { id: 'tip-up-rig', name: 'Tip-up', kind: 'ice', price: 0, kit: 'tip-up-kit', needs: { ice: true },
    depth: { mode: 'set', min: 2, max: 80, def: 15 }, baits: ['minnow', 'deadbait'], hook: 'octopus', play: 'flag', action: 'still', weedless: 0.2,
    tip: 'A live minnow set at a depth under a flag. When the flag pops, walk over and let the fish run, then set.' },
];
export const RIG = Object.fromEntries(RIGS.map((r) => [r.id, r]));
// Rigs that have a diagram page on rigme.com (/rigs/<id>/).
export const RIG_PAGE_IDS = new Set(['slip-bobber-rig', 'fixed-bobber-rig', 'jig-and-minnow', 'split-shot-rig', 'hi-lo-rig', 'lindy-rig', 'slip-sinker-rig', 'bottom-bouncer-rig', 'three-way-rig', 'drop-shot-rig', 'texas-rig', 'carolina-rig', 'ned-rig', 'wacky-rig', 'wire-leader-spoon-rig', 'quick-strike-rig', 'flatline-trolling-rig', 'ice-jigging-rig', 'tip-up-rig']);

export const RODS = {
  'rod-ul': { name: 'Ultralight spinning, 5\'6"', power: 1, line: [2, 6], sens: 0.9, price: 60, desc: 'Panfish and trout. Fun, but horses nothing.' },
  'rod-ml': { name: 'Medium-light spinning, 6\'6"', power: 2, line: [4, 10], sens: 1, price: 90, desc: 'Walleye jigging, drop shot and finesse. Feels the light bites.' },
  'rod-m': { name: 'Medium spinning, 7\'', power: 3, line: [6, 14], sens: 0.8, price: 0, start: true, desc: 'The all-rounder. Starts in your boat.' },
  'rod-mh': { name: 'Medium-heavy casting, 7\'2"', power: 4, line: [12, 30], sens: 0.75, price: 160, desc: 'Texas rigs, pike, bass in cover. Drives big hooks home.' },
  'rod-h': { name: 'Heavy casting, 8\' (muskie)', power: 5, line: [30, 80], sens: 0.6, price: 280, desc: 'Muskie and giant pike. Throws big bucktails all day.' },
  'rod-troll': { name: 'Trolling rod + line-counter reel, 8\'6"', power: 3.5, line: [10, 30], sens: 0.6, price: 180, troll: true, desc: 'Line counter puts crankbaits at an exact depth. A must for trolling.' },
};

export const LINES = {
  'mono-6': { name: '6 lb monofilament', type: 'mono', lb: 6, price: 0, start: true },
  'mono-8': { name: '8 lb monofilament', type: 'mono', lb: 8, price: 0, start: true },
  'mono-12': { name: '12 lb monofilament', type: 'mono', lb: 12, price: 30 },
  'mono-20': { name: '20 lb monofilament', type: 'mono', lb: 20, price: 40 },
  'fluoro-6': { name: '6 lb fluorocarbon', type: 'fluoro', lb: 6, price: 45 },
  'fluoro-10': { name: '10 lb fluorocarbon', type: 'fluoro', lb: 10, price: 50 },
  'fluoro-15': { name: '15 lb fluorocarbon', type: 'fluoro', lb: 15, price: 55 },
  'braid-10': { name: '10 lb braid', type: 'braid', lb: 10, price: 60 },
  'braid-20': { name: '20 lb braid', type: 'braid', lb: 20, price: 70 },
  'braid-30': { name: '30 lb braid', type: 'braid', lb: 30, price: 80 },
  'braid-65': { name: '65 lb braid', type: 'braid', lb: 65, price: 110 },
};
export const LINE_TYPES = {
  mono: { stretch: 0.25, vis: 0.6, sens: 0.6, abrasion: 0.5, label: 'Mono: stretchy and forgiving, floats, visible in clear water.' },
  fluoro: { stretch: 0.15, vis: 0.15, sens: 0.8, abrasion: 0.8, label: 'Fluorocarbon: nearly invisible, sinks, tough against rock.' },
  braid: { stretch: 0.02, vis: 1, sens: 1, abrasion: 0.6, label: 'Braid: no stretch, very sensitive, thin for its strength, easy to see.' },
};

export const LEADERS = {
  none: { name: 'No leader', price: 0, start: true },
  'fluoro-leader': { name: '15 lb fluorocarbon leader', vis: 0.15, lb: 15, price: 30, desc: 'Hides braid in clear water and takes abrasion.' },
  'heavy-fluoro': { name: '60 lb fluorocarbon leader', vis: 0.35, lb: 60, price: 45, biteproof: 0.85, desc: 'Stops most pike and muskie bite-offs, less visible than wire.' },
  wire: { name: 'Wire leader', vis: 0.7, lb: 40, price: 35, biteproof: 1, desc: 'Teeth cannot cut it. Some fish see it.' },
};

export const GEAR = {
  'sonar-di': { name: 'Down imaging', price: 250, kind: 'electronics', desc: 'A clearer picture under the boat: rock, weeds and timber in detail, fish as sharp marks.' },
  'side-imaging': { name: 'Side imaging', price: 450, kind: 'electronics', desc: 'Paints fish and cover on your map in a band either side of the boat as you drive.' },
  spotlock: { name: 'GPS trolling motor (spot-lock)', price: 350, kind: 'boat', desc: 'Holds you on a spot without an anchor. No drifting off the fish.' },
  downrigger: { name: 'Downrigger', price: 400, kind: 'boat', desc: 'Puts a lure at an exact depth down to 180 ft, for the downrigger trolling rig.' },
  'ice-kit': { name: 'Ice kit (auger, flasher, ice rod, tip-ups)', price: 0, start: true, kind: 'ice', desc: 'Everything for hard water: drill holes, watch the flasher, set tip-ups.' },
};

export const START = {
  coins: 250,
  rods: ['rod-m'], lines: ['mono-6', 'mono-8'], leaders: ['none'],
  rigs: RIGS.filter((r) => r.start).map((r) => r.id),
  baits: Object.keys(BAITS).filter((k) => BAITS[k].start),
  gear: ['ice-kit'],
  equip: { rod: 'rod-m', line: 'mono-8', leader: 'none' },
};
