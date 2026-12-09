// Player save (this browser only).
import { START } from '../data/tackle.js';

const KEY = 'rigme.game.v1';
function uid() {
  const a = new Uint8Array(12);
  (crypto || window.crypto).getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}
function fresh() {
  return {
    v: 1, pid: uid(), name: '', coins: START.coins,
    rods: [...START.rods], lines: [...START.lines], leaders: [...START.leaders], rigs: [...START.rigs], baits: [...START.baits], gear: [...START.gear],
    equip: { ...START.equip },
    log: [], pbs: {}, waypoints: {},
    settings: { sound: true, alerts: false, skipLaunch: false, post: true },
    stats: { trips: 0, caught: 0, released: 0, launches: 0, lost: 0 },
    seen: {},
  };
}
let mem = null;
export function load() {
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw); mem = { ...fresh(), ...s, settings: { ...fresh().settings, ...(s.settings || {}) }, stats: { ...fresh().stats, ...(s.stats || {}) } }; }
  } catch (e) { /* private mode or blocked storage */ }
  if (!mem) mem = fresh();
  for (const g of START.gear) if (!mem.gear.includes(g)) mem.gear.push(g);
  return mem;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* ignore */ } }
export function reset() { mem = fresh(); save(); return mem; }
export const S = () => load();
export function owns(kind, id) { const s = load(); return (s[kind] || []).includes(id); }
export function buy(kind, id, price) {
  const s = load();
  if (s.coins < price || owns(kind, id)) return false;
  s.coins -= price; s[kind].push(id); save(); return true;
}
export function addCoins(n) { const s = load(); s.coins += n; save(); }
export function logCatch(c) {
  const s = load();
  s.log.unshift(c); if (s.log.length > 300) s.log.length = 300;
  const pb = s.pbs[c.species];
  if (!pb || c.wt > pb.wt) s.pbs[c.species] = { wt: c.wt, len: c.len, lake: c.lake, ts: c.ts };
  s.stats.caught++; if (c.released) s.stats.released++;
  save();
  return !pb || c.wt > pb.wt;
}
export function addWaypoint(lake, wp) { const s = load(); (s.waypoints[lake] ||= []).push(wp); if (s.waypoints[lake].length > 40) s.waypoints[lake].shift(); save(); }
