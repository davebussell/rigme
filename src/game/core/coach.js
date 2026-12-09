// The coach: plain-language explanations of what is happening and why.
import { SPECIES } from '../data/species.js';
import { RIGS, RIG, BAITS } from '../data/tackle.js';
import { depthWindow, attract, densityAt } from './fishsim.js';

const BOTTOM_WORD = { mud: 'mud', sand: 'sand', rock: 'rock', gravel: 'gravel', weeds: 'weeds', timber: 'timber', reeds: 'reeds and grass' };
const r0 = (v) => Math.round(v);

function topStructure(sp) {
  const st = sp.structure;
  const named = [['rock', 'rock'], ['gravel', 'gravel'], ['weeds', 'weeds'], ['timber', 'timber'], ['reeds', 'reeds'], ['mud', 'mud flats'], ['sand', 'sand'], ['drop', 'drop-offs'], ['hump', 'humps and reefs'], ['edge', 'weed edges'], ['open', 'open water']];
  return named.filter(([k]) => st[k] != null).sort((a, b) => st[b[0]] - st[a[0]]).slice(0, 3).map(([, w]) => w);
}

export function bestRigs(spId, cond, lake, gear, n = 3) {
  const sp = SPECIES[spId];
  const out = [];
  for (const rig of RIGS) {
    if (rig.kind === 'ice' && !cond.ice) continue;
    if (cond.ice && rig.kind !== 'ice') continue;
    let best = null;
    for (const b of rig.baits) {
      const a = attract(sp, rig, b, { cond, lake, f: null, speed: rig.moving ? 1.4 : 0, gear });
      if (!best || a > best.a) best = { rig, bait: b, a };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.a - a.a).slice(0, n);
}

export function speciesPattern(spId, cond, lake) {
  const sp = SPECIES[spId];
  const w = depthWindow(sp, cond, lake);
  const where = sp.mode === 'pelagic' ? `suspended ${r0(w.lo)} to ${r0(w.hi)} ft down` : `in ${r0(w.lo)} to ${r0(w.hi)} ft`;
  const L = sp.light;
  const bestTime = L.night >= Math.max(L.dawn, L.dusk) ? 'after dark' : L.day >= Math.max(L.dawn, L.dusk) ? 'through the day' : 'at dawn and dusk';
  let s = `${sp.name}: ${where}`;
  if (sp.mode !== 'pelagic') s += `, around ${topStructure(sp).join(', ')}`;
  s += `. Best ${bestTime}.`;
  if (w.spawning) s += ' They are spawning: shallow, and on their beds.';
  if (sp.coldWater && cond.stratified && lake.thermo) s += ' The lake is stratified, so they hold below the thermocline.';
  return s;
}

export function briefing(lakeCfg, cond, lake, target, gear) {
  const lines = [];
  const w = cond.weather;
  const season = cond.seasonLabel();
  lines.push(`${season}, water about ${r0(cond.waterF)}°F. ${w.label}${w.wind != null ? `, wind ${r0(w.wind)} mph` : ''}${w.trend > 1.5 ? ', pressure rising after a front (fish turn fussy)' : w.trend < -1.5 ? ', pressure falling ahead of weather (fish often feed)' : ''}.`);
  const ids = target && target !== 'any' ? [target] : lakeCfg.species.slice(0, 3).map((s) => s.id);
  for (const id of ids) lines.push(speciesPattern(id, cond, lake));
  const pick = bestRigs(ids[0], cond, lake, gear, 3).map((b) => `${b.rig.name} with ${BAITS[b.bait].short.toLowerCase()}`);
  if (pick.length) lines.push(`Rigs to try for ${SPECIES[ids[0]].name.toLowerCase()}: ${pick.join('; ')}.`);
  if (cond.ice) lines.push('Ice safety: Minnesota DNR advises at least 4 inches of new, clear ice to walk on, and double that for white ice. No ice is guaranteed safe.');
  return lines;
}

export function spotReport(ctx, x, y, target) {
  const den = densityAt(ctx, x, y);
  if (!den.f) return { text: 'Land.', stars: 0 };
  const f = den.f;
  const where = ctx.lake.describe(f);
  let text = `${r0(f.depth)} ft, ${BOTTOM_WORD[f.bottom] || f.bottom}${where ? ', ' + where : ''}.`;
  let pool = den.list;
  if (target && target !== 'any') pool = pool.filter((s) => s.id === target);
  const best = pool.slice().sort((a, b) => b.d - a.d)[0];
  const score = best ? best.d : 0;
  const stars = score > 0.75 ? 5 : score > 0.5 ? 4 : score > 0.3 ? 3 : score > 0.15 ? 2 : score > 0.05 ? 1 : 0;
  if (best && stars >= 3) text += ` Good ${SPECIES[best.id].name.toLowerCase()} water.`;
  else if (best && stars >= 1) text += ` Some ${SPECIES[best.id].name.toLowerCase()} could be around.`;
  else text += ' Not much here for your target.';
  return { text, stars, den };
}

export const MISS = {
  early: 'You set while the fish was still mouthing the bait. Wait for the take: the bobber going under, or real weight on the line.',
  'early-bobber': 'The bobber had only just dipped. Give it a second to go down and start moving off, then set.',
  'lindy-early': 'With a Lindy rig a walleye picks up the bait and swims off. Tap "Feed line" for a few seconds, then set.',
  'circle-set': 'Circle hooks set themselves in the corner of the mouth. Do not sweep: just reel tight.',
  'rod-light': 'That big hook needs a stout rod to drive it through the plastic. A medium-heavy rod sets it.',
  'hook-big': 'Hook and bait were too big for that fish. Small fish need a small hook and a small bait.',
  stretch: 'Mono stretches, and with a lot of line out your hookset loses its punch. Braid with a fluorocarbon leader sets better at distance.',
  'flag-early': 'You set while the fish was still running with the minnow. Wait until the spool stops, then set.',
  miss: 'Missed. It happens: keep the bait in the zone and stay ready.',
  troll: 'The fish swiped at the lure but did not stick. Trolling hookups are about speed and sharp trebles.',
};

export const DROP = {
  bobber: 'The fish let go. On a bobber, set once it goes under and starts moving.',
  feel: 'A tick on a jig lasts a second. Set the moment you feel it.',
  lindy: 'The walleye dropped it. Feed line when it picks up, then set within a few seconds.',
  run: 'The fish dropped the bait. With a J hook, set once the rod loads.',
  cast: 'It hit and let go. Set the hook right away on a strike.',
  flag: 'Too slow to the flag.',
};

export const FIGHT_END = {
  landed: 'In the net!',
  snap: 'Snapped off. Tension went past the line\'s strength: lighten the drag, or use heavier line for big fish.',
  pulled: 'The hook pulled free. Soft-mouthed fish (crappie, kokanee, whitefish) need a lighter drag; others need a firmer hookset.',
  thrown: 'Thrown on the jump. Slack line lets a jumping fish shake the hook: keep reeling so the line stays tight.',
  biteoff: 'Bitten off. Pike and muskie teeth cut line: use a wire or heavy fluorocarbon leader.',
  tangled: 'Wrapped in cover. When a fish dives for weeds or timber, keep reeling to turn its head. Heavier line or braid helps.',
};

export const EVENT_TIPS = {
  stolen: 'Bait stolen. Usually perch or sunfish: go smaller on hook and bait, and set on the first solid pull.',
  fouled: 'Weeds on the hook. A fouled bait catches nothing. Weedless rigs (Texas rig) fish cover cleanly.',
  snag: 'Snagged. A lure that digs into rock or timber hangs up: pick a shallower diver or let out less line.',
  'reel-vs-drag': 'Reeling while the drag is slipping only twists line. Let it run, then gain line when it stops.',
  'boatside-run': 'Still green! A fish with energy left will bolt at the boat. Tire it out before you net it.',
  'net-miss': 'Missed with the net. Lead the fish in head first and net it once it has tired.',
  follow: 'A muskie is following! Finish with a figure eight at the boat to trigger it.',
};

export function whyItBit(c, cond, lake, lakeCfg) {
  const sp = SPECIES[c.species];
  const w = depthWindow(sp, cond, lake);
  const out = [];
  const inZone = c.depth >= w.lo - 2 && c.depth <= w.hi + 2;
  out.push(inZone ? `Your bait was at ${r0(c.depth)} ft, inside the ${r0(w.lo)} to ${r0(w.hi)} ft zone ${sp.name.toLowerCase()} use in these conditions.` : `Your bait was at ${r0(c.depth)} ft. ${sp.name} were mostly ${r0(w.lo)} to ${r0(w.hi)} ft today, so this one was a bonus.`);
  if (c.where) out.push(`The spot: ${c.where}.`);
  const L = sp.light;
  if (cond.period !== 'day' && L[cond.period] >= 1) out.push(`${cond.period === 'night' ? 'Night' : cond.period === 'dawn' ? 'Dawn' : 'Dusk'} is prime time for ${sp.name.toLowerCase()}.`);
  if (cond.weather.trend < -1.5) out.push('Falling pressure ahead of weather often puts fish on the feed.');
  const rig = RIG[c.rig];
  if ((sp.diet[c.bait] ?? 0) >= 0.85) out.push(`${BAITS[c.bait].short} is a top ${sp.name.toLowerCase()} bait${rig ? `, and the ${rig.name.toLowerCase()} put it right in front of them` : ''}.`);
  return out;
}

export function idleTip(den, sess) {
  if (!den || !den.f) return null;
  if (den.total < 0.12) return 'Quiet here. Few fish use this depth and bottom right now. Watch the sonar for marks and try a drop-off, hump or weed edge nearby.';
  const marks = sess.agents.filter((a) => a.state === 'pass');
  if (marks.length) {
    const avg = marks.reduce((s, a) => s + a.z, 0) / marks.length;
    if (Math.abs(avg - sess.baitZ) > 6) return `Fish are passing at about ${r0(avg)} ft and your bait is at ${r0(sess.baitZ)} ft. Get it closer to them.`;
  }
  return 'Fish are around but not committing. Try another bait or rig, or jig to draw attention.';
}
