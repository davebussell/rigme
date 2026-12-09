// Fish behaviour: where fish are, whether they bite, and the fight.
import { SPECIES, lengthIn } from '../data/species.js';
import { RIG, BAITS, RODS, LINES, LINE_TYPES, LEADERS } from '../data/tackle.js';

const FT = 3.28084;
const rnd = Math.random;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function gauss() { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

const TROLL_IDEAL = { harness: 1.1, 'crank-s': 2.0, 'crank-m': 2.0, 'crank-d': 2.1, stickbait: 1.8, dodger: 1.3, hoochie: 1.6, spoon: 2.2, streamer: 2.2, minnow: 1.0, crawler: 1.0 };
const SOFT_BAIT = new Set(['crawler', 'leech', 'worm-piece', 'waxworm', 'minnow-s', 'minnow', 'cutbait']);

export function depthWindow(sp, cond, lake) {
  let [lo, hi] = sp.depth[cond.band] || sp.depth.cool;
  let spawning = false;
  if (sp.spawn && !cond.ice) {
    const [t0, t1] = sp.spawn.temp;
    const seasonOk = sp.spawn.fall ? !cond.rising : cond.rising;
    if (cond.waterF >= t0 && cond.waterF <= t1 && seasonOk) { [lo, hi] = sp.spawn.depth; spawning = true; }
  }
  if (sp.coldWater && cond.stratified && lake.thermo) {
    const th = lake.thermo * FT;
    lo = Math.max(lo, th + 3); hi = Math.max(hi, lo + 25);
  }
  const low = cond.period !== 'day' ? 1 : (1 - cond.effLight) * 0.5;
  if (!spawning && low > 0 && !cond.ice) { const k = 1 - (1 - sp.lowLight) * low; lo *= k; hi *= k; }
  const cap = lake.maxFt * 0.92;
  if (hi > cap) {
    if (sp.mode !== 'pelagic') { const k = cap / hi; lo *= k; hi *= k; }
    else { hi = cap; lo = Math.min(lo, hi * 0.6); }
  }
  lo = Math.max(1, lo);
  return { lo, hi: Math.max(lo + 2, hi), spawning };
}

export function habitat(sp, f, win) {
  const d = f.depth;
  let ds;
  if (sp.mode === 'pelagic') ds = d >= win.lo + 3 ? 1 : d >= win.lo * 0.7 ? 0.55 : 0.15 * d / win.lo;
  else if (d >= win.lo && d <= win.hi) ds = 1;
  else { const out = d < win.lo ? win.lo - d : d - win.hi; const sig = Math.max(3, (win.hi - win.lo) * 0.4); ds = Math.exp(-(out * out) / (2 * sig * sig)); }
  const st = sp.structure;
  const base = st[f.bottom] ?? 0.4;
  const bonus = Math.max(st.drop * f.drop, st.hump * f.hump, st.edge * f.edge, (st.channel || 0) * f.hole, st.open * (f.flat && f.shoreM > 400 ? 1 : 0));
  let ss = 0.22 + 0.5 * base + 0.5 * bonus;
  if (win.spawning && sp.spawn) ss *= sp.spawn.bottoms.includes(f.bottom) ? 1.35 : 0.5;
  if (sp.nearCover) ss *= 0.55 + 0.6 * Math.max(f.edge, base > 0.8 ? 1 : 0);
  return clamp(ds * ss, 0, 1.6);
}

export function activity(sp, cond) {
  const L = sp.light;
  let a = cond.period === 'day' ? L.day + (Math.max(L.dawn, L.dusk) - L.day) * (1 - cond.effLight) * 0.7 : L[cond.period];
  if (cond.ice) a *= 0.85;
  return a * cond.mood;
}

// Fish present at a point, by species, for these conditions.
export function densityAt(ctx, x, y) {
  const { lake, cond, lakeCfg } = ctx;
  const f = lake.features(x, y);
  if (!f) return { f: null, list: [], total: 0 };
  const wind = clamp((cond.weather.wind || 0) / 15, 0, 1);
  const dw = wind > 0.1 ? lake.downwind(x, y, cond.weather.windDir || 0) : 0.5;
  const list = [];
  let total = 0;
  for (const s of lakeCfg.species) {
    const sp = SPECIES[s.id];
    const win = depthWindow(sp, cond, lake);
    const h = habitat(sp, f, win);
    const d = s.abundance * h * activity(sp, cond) * (1 + sp.windLove * 0.45 * wind * (dw - 0.3));
    list.push({ id: s.id, d, h, win, size: s.size || 1 });
    total += d;
  }
  return { f, list, total };
}

function sampleWeight(sp, lakeSize) {
  const s = sp.size;
  const w = s.median * lakeSize * Math.exp(s.sigma * gauss());
  return clamp(w, s.median * 0.25, s.cap);
}

function fishDepth(sp, win, bottom) {
  if (sp.mode === 'pelagic') {
    const hi = Math.min(win.hi, bottom - 1.5), lo = Math.min(win.lo, hi);
    return hi > 1 ? lo + rnd() * (hi - lo) : bottom * 0.6;
  }
  if (sp.mode === 'cover') return Math.max(1, bottom - rnd() * Math.min(6, bottom * 0.6));
  return Math.max(1, bottom - (0.4 + rnd() * 2.6));
}

// Sonar marks while driving: sampled from real density under the boat.
export function sonarMarks(ctx, x, y, dt, speedMph) {
  const den = densityAt(ctx, x, y);
  if (!den.f) return [];
  const marks = [];
  const k = dt * (0.6 + speedMph * 0.06);
  for (const s of den.list) {
    const sp = SPECIES[s.id];
    let n = s.d * k * (sp.schools ? 2.2 : 1);
    while (n > 0) {
      if (rnd() < Math.min(1, n)) {
        const wt = sampleWeight(sp, s.size);
        marks.push({ id: s.id, z: fishDepth(sp, s.win, den.f.depth), size: Math.min(1, 0.25 + Math.log2(1 + wt) / 4) });
      }
      n -= 1;
    }
  }
  return marks;
}

export function rigBaitDepth(rig, setDepth, bottom, baitId, gear) {
  const m = rig.depth.mode;
  if (m === 'bottom') return Math.max(0.5, bottom - 0.4);
  if (m === 'offset') return Math.max(0.5, bottom - setDepth);
  if (m === 'set' || m === 'rigger' || m === 'retrieve') return Math.min(setDepth, Math.max(0.5, bottom - 0.5));
  if (m === 'surface') return 0.4;
  if (m === 'dive') {
    const dive = BAITS[baitId]?.dive || 8;
    return dive * (gear.rod === 'rod-troll' ? 1 : 0.85 + 0.3 * ((Date.now() / 7000) % 1));
  }
  return bottom * 0.5;
}

export function attract(sp, rig, baitId, o) {
  // o: { cond, lake, f, speed, gear }
  let a = sp.diet[baitId] ?? 0.04;
  if (rig.id === 'jig-and-minnow' && baitId === 'minnow') a = Math.min(1.1, a * 1.08);
  if (rig.id === 'harness' || baitId === 'harness') a = Math.max(a, (sp.diet.crawler ?? 0) * 0.9);
  const cold = o.cond.band === 'cold' || o.cond.band === 'ice';
  if (cold && (rig.action === 'retrieve' || (rig.action === 'troll' && o.speed > 1.8))) a *= 0.7;
  if (cold && (rig.action === 'still' || rig.action === 'jig')) a *= 1.1;
  if (baitId === 'topwater') a *= cold ? 0.1 : (o.cond.period === 'day' && o.cond.effLight > 0.5 ? 0.5 : 1.25);
  if (rig.moving) {
    const ideal = TROLL_IDEAL[baitId] ?? 1.5;
    a *= Math.exp(-((o.speed - ideal) ** 2) / (2 * 0.55 * 0.55)) * 0.75 + 0.25;
  }
  if (o.f && ['weeds', 'timber', 'reeds'].includes(o.f.bottom)) a *= 0.35 + 0.65 * (rig.weedless ?? 0.3);
  const line = LINES[o.gear.line], leader = LEADERS[o.gear.leader] || LEADERS.none;
  let vis = leader.vis != null ? leader.vis : LINE_TYPES[line.type].vis;
  if (rig.biteproof) vis = Math.max(vis, 0.55);
  const clar = clamp((o.lake.clarity - 1.5) / 10, 0, 1);
  a *= 1 - sp.shy * vis * clar * 0.6;
  return clamp(a, 0, 1.2);
}

// ---------------------------------------------------------------------------
export class FishingSession {
  constructor(o) {
    Object.assign(this, o); // lake, lakeCfg, cond, rigId, baitId, gear, x, y, setDepth, speed, onEvent, line (1|2)
    this.rig = RIG[this.rigId];
    this.agents = [];
    this.baitOn = true;
    this.fouled = false;
    this.take = null;
    this.fight = null;
    this.state = 'fishing';
    this.t = 0;
    this.lastJig = -10;
    this.castT = 0; this.retrieveLeft = this.rig.depth.mode === 'retrieve' || this.rig.kind === 'cast' ? 40 : 0;
    this.lastSpot = null;
    this.den = null;
    this.denT = 0;
    this.nibbles = 0;
    this.drag = null;
    this.follow = null;
    this.snagged = false;
    this.flagUp = false;
    this.refresh();
  }
  emit(type, data = {}) { this.onEvent && this.onEvent(type, { ...data, session: this }); }
  get line() { return LINES[this.gear.line]; }
  get leader() { return LEADERS[this.gear.leader] || LEADERS.none; }
  get rod() { return RODS[this.gear.rod]; }
  get lineLb() { const l = this.line.lb; const ld = this.leader; return ld.lb ? Math.min(l, ld.lb) : l; }

  refresh() {
    this.den = densityAt(this, this.x, this.y);
    this.bottom = this.den.f ? this.den.f.depth : 5;
    this.baitZ = rigBaitDepth(this.rig, this.setDepth, this.bottom, this.baitId, this.gear);
    if (!this.drag) {
      const rodMax = { 1: 2, 2: 3.5, 3: 5, 3.5: 7, 4: 10, 5: 16 }[this.rod.power] || 5;
      this.drag = Math.round(Math.min(this.lineLb * 0.3, rodMax) * 10) / 10;
    }
  }

  setPos(x, y, speed) { this.x = x; this.y = y; this.speed = speed; }
  setDepthFt(v) { this.setDepth = v; this.refresh(); }
  rebait() { this.baitOn = true; this.fouled = false; this.emit('rebaited'); }

  jig() { this.lastJig = this.t; this.emit('jig'); }

  detectRadius(sp) {
    const clar = this.lake.clarity;
    let r = 7 + Math.min(40, clar * 2.6);
    const light = this.cond.period === 'night' ? 0.45 : this.cond.period === 'day' ? 1 : 0.75;
    r *= sp.lowLight < 0.6 ? Math.max(light, 0.8) : light;
    const b = BAITS[this.baitId];
    if (b?.live || this.baitId === 'cutbait' || this.baitId === 'deadbait') r += 6 * (sp.scent || 1);
    if (['spoon', 'crank-s', 'crank-m', 'crank-d', 'spinnerbait', 'bucktail', 'jig-spoon', 'jig-rap', 'dodger', 'hoochie', 'glow-spoon'].includes(this.baitId)) r += 6;
    if (this.t - this.lastJig < 2.5) r += 6;
    return r;
  }

  update(dt) {
    this.t += dt;
    this.denT -= dt;
    if (this.rig.moving || this.denT <= 0) { this.refresh(); this.denT = 3; }
    if (this.fight) { return; }
    // cast and retrieve cycle
    if (this.rig.kind === 'cast' && !this.take) {
      this.retrieveLeft -= dt * (this.rig.action === 'retrieve' ? 2.4 : 1.2);
      if (this.retrieveLeft <= 0) { this.retrieveLeft = 40; this.emit('recast'); if (this.follow && !this.follow.done) { this.follow.missed = true; } }
    }
    // snags when trolling a diving bait into rock or timber
    if (this.rig.moving && !this.snagged && this.den.f) {
      const deep = this.baitZ > this.bottom + 0.5;
      if (deep && ['rock', 'timber', 'gravel'].includes(this.den.f.bottom) && rnd() < dt * 0.25) { this.snagged = true; this.emit('snag'); }
      if (deep && this.rig.depth.mode === 'dive') this.baitZ = this.bottom - 0.3;
    }
    if (!this.rig.moving && this.den.f && ['weeds', 'reeds', 'timber'].includes(this.den.f.bottom) && !this.fouled && this.baitOn && this.rig.depth.mode !== 'set' && this.rig.depth.mode !== 'surface') {
      if (rnd() < dt * 0.05 * (1 - (this.rig.weedless ?? 0.3))) { this.fouled = true; this.emit('fouled'); }
    }
    if (this.snagged) return;
    this.spawn(dt);
    for (const a of this.agents) this.step(a, dt);
    this.agents = this.agents.filter((a) => !a.gone);
    if (this.take) this.updateTake(dt);
  }

  spawn(dt) {
    if (this.agents.length > 9 || !this.den.f) return;
    const moving = this.rig.moving ? 1 + this.speed * 0.7 : 1;
    const scent = BAITS[this.baitId]?.live || this.baitId === 'cutbait' ? 1.15 : 1;
    for (const s of this.den.list) {
      const sp = SPECIES[s.id];
      const rate = 0.05 * s.d * moving * scent;
      if (rnd() < rate * dt) {
        const n = sp.schools || s.id === 'yellow-perch' || s.id === 'black-crappie' ? 1 + Math.floor(rnd() * 3) : 1;
        const side = rnd() < 0.5 ? -1 : 1;
        const z0 = fishDepth(sp, s.win, this.bottom);
        for (let k = 0; k < n; k++) {
          const wt = sampleWeight(sp, s.size);
          this.agents.push({ id: s.id, sp, wt, len: lengthIn(s.id, wt), x: side * (46 + k * 3), z: clamp(z0 + (rnd() - 0.5) * 2, 0.8, this.bottom - 0.3), vx: -side * (1 + rnd() * 1.2) * (sp.mode === 'pelagic' ? 1.5 : 1), state: 'pass', t: 0, checked: false, wob: rnd() * 6 });
        }
      }
    }
  }

  step(a, dt) {
    a.t += dt; a.wob += dt * 6;
    const sp = a.sp;
    if (a.state === 'pass') {
      a.x += a.vx * dt;
      if (this.rig.moving) a.x += this.speed * 1.47 * dt * (a.x > 0 ? -0.3 : 0.3);
      if (Math.abs(a.x) > 60) a.gone = true;
      if (!a.checked && this.baitOn && !this.fouled && !this.take && Math.abs(a.x) < this.detectRadius(sp)) {
        const dz = Math.abs(a.z - this.baitZ);
        if (dz < sp.vwin * (this.cond.band === 'warm' ? 1.3 : 1)) {
          a.checked = true;
          const at = attract(sp, this.rig, this.baitId, { cond: this.cond, lake: this.lake, f: this.den.f, speed: this.speed || 0, gear: this.gear });
          const pi = clamp(0.15 + 0.8 * at, 0, 0.95) * (1 - 0.35 * dz / sp.vwin);
          if (rnd() < pi) { a.state = 'approach'; a.attr = at; this.emit('interest', { agent: a }); }
        }
      }
    } else if (a.state === 'approach') {
      const sp2 = 1.8 + sp.fight.power * 0.8;
      const dx = -a.x, dz = this.baitZ - a.z, d = Math.hypot(dx, dz);
      if (d < 1.6) { a.state = 'inspect'; a.t = 0; a.dur = sp.bite === 'follow' ? 4 : 1.2 + rnd() * 4; a.nextNib = 0.4 + rnd(); }
      else { a.x += dx / d * sp2 * dt; a.z += dz / d * sp2 * dt; a.vx = Math.sign(dx) || 1; }
      if (!this.baitOn || this.take) a.state = 'leave';
    } else if (a.state === 'inspect') {
      a.x += Math.sin(a.wob * 0.5) * 0.3 * dt; a.z += (this.baitZ - a.z) * dt;
      if (!this.baitOn || (this.take && this.take.agent !== a)) { a.state = 'leave'; return; }
      a.nextNib -= dt;
      if (sp.bite === 'follow' && this.rig.kind === 'cast' && !this.follow) { this.follow = { agent: a, t: 0 }; this.emit('follow', { agent: a }); }
      if (a.nextNib <= 0 && sp.bite !== 'follow' && sp.bite !== 'slam') {
        a.nextNib = 0.5 + rnd() * 1.1;
        this.nibbles++;
        this.emit('nibble', { agent: a, strength: sp.bite === 'nibble' ? 0.35 : sp.bite === 'tap' ? 0.55 : 0.4 });
        const soft = SOFT_BAIT.has(this.baitId);
        const bigHook = (BAITS[this.baitId]?.size || 1) >= 2 && a.wt < 1;
        if (soft && rnd() < sp.thief * 0.14 * (bigHook ? 2 : 1)) { this.baitOn = false; this.emit('stolen', { agent: a }); a.state = 'leave'; return; }
      }
      if (a.t >= a.dur) {
        let p = a.attr * this.cond.mood;
        const b = BAITS[this.baitId];
        if (a.wt < 0.8 && (b?.size || 1) >= 2) p *= 0.55;
        if (a.wt > 6 && (b?.size || 1) <= 1) p *= 0.6;
        if (this.rig.action === 'jig' && this.t - this.lastJig < 2.5) p *= 1.3;
        if (sp.bite === 'follow') { p *= this.follow?.fig8 ? 1.7 : 0.35; this.follow = null; }
        p = clamp(p, 0.02, 0.92);
        if (rnd() < p) this.startTake(a);
        else { a.state = 'leave'; this.emit('refused', { agent: a }); }
      }
    } else if (a.state === 'take') {
      a.x += 0.7 * dt; a.z += (this.take && this.take.dive ? 0.4 : 0) * dt;
    } else if (a.state === 'leave') {
      a.x += (a.x >= 0 ? 1 : -1) * 4 * dt;
      if (Math.abs(a.x) > 60) a.gone = true;
    }
  }

  startTake(a) {
    const play = this.rig.play;
    let win = { bobber: 6 + rnd() * 6, feel: 1.6, lindy: 14, run: 8, troll: 0.1, cast: 1.3, flag: 40 }[play] ?? 3;
    if (this.unattended && (play === 'bobber' || play === 'run' || play === 'lindy')) win *= 2.5;
    this.take = { agent: a, t: 0, window: win, fed: 0, play, ran: 0, stopped: false };
    a.state = 'take';
    if (play === 'flag') { this.flagUp = true; this.take.runFor = 5 + rnd() * 12; }
    this.emit('take', { agent: a, play });
    if (play === 'troll') this.resolveHook(this.trollHookChance(a), 'troll');
  }

  trollHookChance(a) {
    let q = this.rig.hook === 'treble' ? 0.8 : 0.72;
    if (this.rod.troll) q += 0.08;
    q *= 0.75 + 0.25 * a.sp.mouth;
    return q;
  }

  updateTake(dt) {
    const tk = this.take; tk.t += dt;
    if (tk.play === 'flag') {
      if (!tk.stopped && tk.t > tk.runFor) { tk.stopped = true; this.emit('run-stopped'); }
      if (tk.t > tk.window) { this.dropTake('The fish dropped your minnow. Get to a flag faster, then set once the run stops.'); }
      return;
    }
    if (tk.t > tk.window) {
      const hook = this.rig.hook;
      if (hook === 'circle') this.resolveHook(0.85, 'self');
      else if ((this.rig.kind === 'cast' || this.rig.moving) && rnd() < 0.45) this.resolveHook(0.6, 'self');
      else if (this.unattended && tk.play === 'bobber' && rnd() < 0.25) this.resolveHook(0.55, 'self');
      else this.dropTake(null);
    }
  }

  dropTake(msg) {
    const a = this.take?.agent;
    if (a) a.state = 'leave';
    const play = this.take?.play;
    this.take = null; this.flagUp = false;
    if (SOFT_BAIT.has(this.baitId) && rnd() < 0.5) this.baitOn = false;
    this.emit('dropped', { agent: a, play, msg, baitGone: !this.baitOn });
  }

  feedLine() { if (this.take) { this.take.fed += 1; this.emit('fed'); } }
  figure8() { if (this.follow) { this.follow.fig8 = true; this.emit('figure8'); } }
  popSnag() {
    if (!this.snagged) return;
    if (rnd() < 0.6) { this.snagged = false; this.emit('unsnagged'); }
    else { this.snagged = false; this.emit('broke-off-snag'); }
  }

  // response: 'set' | 'reel'
  respond(kind) {
    const tk = this.take;
    if (!tk) {
      const inspecting = this.agents.find((a) => a.state === 'inspect');
      if (inspecting && kind === 'set') {
        inspecting.state = 'leave';
        this.emit('missed', { reason: 'early', agent: inspecting });
      } else if (kind === 'set') this.jig();
      return;
    }
    const t = tk.t, play = tk.play;
    let q = 0.5, why = null;
    if (play === 'bobber') { q = t < 0.8 ? 0.5 : 0.9; if (t < 0.8) why = 'early-bobber'; }
    else if (play === 'feel') q = 0.86;
    else if (play === 'lindy') {
      if (tk.fed === 0 && t < 2.5) { q = 0.18; why = 'lindy-early'; } else q = t > 11 ? 0.75 : 0.9;
    } else if (play === 'run') {
      if (this.rig.hook === 'circle') { q = kind === 'reel' ? 0.93 : 0.35; if (kind !== 'reel') why = 'circle-set'; }
      else q = 0.8;
    } else if (play === 'cast') q = kind === 'set' ? 0.82 : 0.6;
    else if (play === 'flag') { q = tk.stopped ? 0.88 : 0.4; if (!tk.stopped) why = 'flag-early'; }
    if (kind === 'reel' && play !== 'run' && play !== 'troll' && this.rig.hook !== 'circle') q *= 0.55;
    // tackle effects
    const p = this.rod.power;
    if ((this.rig.hook === 'ewg' || this.rig.hook === 'quickstrike') && p < 3.5) { q *= 0.65; why = why || 'rod-light'; }
    const dist = this.lineOut();
    const stretch = LINE_TYPES[this.line.type].stretch;
    q *= 1 - stretch * Math.min(1, dist / 110) * 1.4;
    const a = tk.agent, b = BAITS[this.baitId];
    if (a.wt < 0.7 && (b?.size || 1) >= 2) { q *= 0.6; why = why || 'hook-big'; }
    q *= 0.72 + 0.28 * a.sp.mouth;
    if (this.rig.hook === 'treble') q = Math.min(0.97, q + 0.05);
    if (stretch > 0.2 && dist > 70) why = why || 'stretch';
    this.resolveHook(clamp(q, 0.03, 0.97), why);
  }

  lineOut() {
    const k = this.rig.kind;
    if (k === 'troll') return 90;
    if (k === 'cast') return Math.max(15, this.retrieveLeft) + this.baitZ * 0.5;
    return this.baitZ + (k === 'bottom' ? 25 : 6);
  }

  resolveHook(q, why) {
    const tk = this.take; if (!tk) return;
    const a = tk.agent;
    this.take = null; this.flagUp = false;
    if (rnd() < q) {
      a.state = 'hooked';
      this.fight = new Fight(this, a, q);
      this.state = 'fight';
      this.emit('hooked', { agent: a, q, why });
    } else {
      a.state = 'leave';
      if (SOFT_BAIT.has(this.baitId) && rnd() < 0.4) this.baitOn = false;
      this.emit('missed', { agent: a, q, reason: why || 'miss', baitGone: !this.baitOn });
    }
  }

  endFight(result) {
    this.fight = null; this.state = 'fishing';
    if (result !== 'landed') this.baitOn = !(result === 'snap' || result === 'biteoff');
    else this.baitOn = !SOFT_BAIT.has(this.baitId) || this.baitId === 'harness';
    if (result === 'snap' || result === 'biteoff') this.baitOn = false;
    this.retrieveLeft = 40;
  }
}

// ---------------------------------------------------------------------------
export class Fight {
  constructor(sess, a, q) {
    this.s = sess; this.a = a; this.q = q;
    const sp = a.sp, W = a.wt;
    this.Fmax = (1.2 + 1.8 * Math.pow(W, 0.8)) * sp.fight.power;
    this.stam = 1;
    this.dist = sess.lineOut();
    this.mode = 'run'; this.modeT = 1.2; this.t = 0;
    this.slackT = 0; this.coverT = 0;
    this.tension = 0; this.pull = 0;
    this.events = [];
    this.lineLb = sess.lineLb;
    const ld = sess.leader;
    this.biteproof = sess.rig.biteproof ? 1 : (ld.biteproof || 0);
    this.breakLb = this.lineLb * 0.9;
    this.absorb = (1 - (sess.rod.power - 1) / 4) * 0.35 + LINE_TYPES[sess.line.type].stretch * 0.8;
    this.hookHold = (3 + 18 * q) * Math.pow(sp.mouth, 1.2) + W;
    this.jumping = 0;
    this.canNet = false;
    this.done = null;
    this.reelSpeed = sess.rod.power >= 4 ? 3.2 : 2.6;
    const f = sess.den.f;
    this.coverHere = f && ['weeds', 'timber', 'reeds'].includes(f.bottom);
  }
  pick() {
    const fp = this.a.sp.fight, st = this.stam;
    const opts = [['run', fp.runs * (0.4 + st)], ['shake', fp.shakes * 0.6], ['hold', 0.5], ['tire', (1 - st) * 1.2]];
    if (fp.jumps && this.a.z < 30 && this.dist < 70) opts.push(['jump', fp.jumps * 0.7 * st]);
    if (fp.cover && this.coverHere) opts.push(['cover', fp.cover * st]);
    let sum = opts.reduce((s, o) => s + o[1], 0), r = rnd() * sum;
    for (const [m, w] of opts) { r -= w; if (r <= 0) return m; }
    return 'hold';
  }
  update(dt, reeling) {
    if (this.done) return;
    this.t += dt;
    this.modeT -= dt;
    if (this.modeT <= 0) {
      this.mode = this.pick(); this.modeT = this.mode === 'jump' ? 1.1 : 1 + rnd() * 2.5;
      if (this.mode === 'jump') { this.jumping = 1.1; this.s.emit('fight-jump'); }
      if (this.mode === 'cover') { this.coverT = 0; this.s.emit('fight-cover'); }
      if (this.mode === 'run' && this.stam > 0.5) this.s.emit('fight-run');
    }
    const st = this.stam, F = this.Fmax;
    let pull = { run: F * (0.6 + 0.4 * st), shake: F * 0.45 * st, hold: F * 0.32 * st, tire: F * 0.12, jump: F * 0.25, cover: F * (0.55 + 0.3 * st) }[this.mode];
    const drag = this.s.drag;
    let T, toward = 0;
    if (pull > drag) {
      T = drag;
      const v = (2 + 4 * this.a.sp.fight.power * st) * (pull - drag) / pull;
      this.dist += v * dt;
      this.stam -= dt * 0.07 * (pull / F) * (1 + (this.s.rod.power - 2) * 0.12);
      if (reeling && !this.rvd) { this.rvd = true; this.s.emit('reel-vs-drag'); }
    } else if (reeling) {
      T = pull + Math.min(drag * 0.5, 1 + 0.3 * F);
      this.dist -= this.reelSpeed * dt * (1 - 0.45 * pull / Math.max(0.1, drag));
      this.stam -= dt * 0.045;
    } else {
      T = pull * 0.55;
      if (this.mode === 'jump' || this.mode === 'tire') { toward = 1; T *= 0.3; }
      this.stam += dt * 0.012;
    }
    if (this.mode === 'shake') T += F * 0.45 * Math.abs(Math.sin(this.t * 18)) * (1 - this.absorb);
    if (this.mode === 'jump') T *= reeling ? 0.9 : 0.25;
    this.stam = clamp(this.stam, 0, 1);
    this.dist = Math.max(0, this.dist);
    this.tension = T; this.pull = pull;
    this.a.z = clamp(this.a.z + (rnd() - 0.5) * dt * 2 - (this.dist < 15 ? dt * 2 : 0), 0.5, this.s.bottom);
    if (this.jumping > 0) { this.jumping -= dt; }
    // outcomes
    if (T > this.breakLb * 1.04) return this.finish('snap');
    if (T > this.hookHold) return this.finish('pulled');
    const slack = T < 0.12 * Math.min(drag, F);
    if (slack && (this.mode === 'jump' || this.mode === 'shake')) { this.slackT += dt; if (this.slackT > 0.65) { this.slackT = 0; if (rnd() < 0.55 * (1 - this.q * 0.5)) return this.finish('thrown'); } }
    else this.slackT = Math.max(0, this.slackT - dt);
    if (this.a.sp.teeth >= 0.5 && this.biteproof < 1) {
      const braidHeavy = this.s.line.type === 'braid' && this.s.line.lb >= 50 ? 0.35 : 1;
      if (rnd() < dt * this.a.sp.teeth * 0.045 * braidHeavy * (1 - this.biteproof)) return this.finish('biteoff');
    }
    if (this.mode === 'cover') {
      if (!reeling) this.coverT += dt; else this.coverT = Math.max(0, this.coverT - dt * 2);
      if (this.coverT > 1.4) {
        const ab = LINE_TYPES[this.s.line.type].abrasion * Math.min(1, this.lineLb / 20);
        if (rnd() < 0.7 - ab * 0.5) return this.finish('tangled');
        this.coverT = 0; this.mode = 'hold';
      }
    }
    this.canNet = this.dist < 7 && this.stam < 0.38;
    this.brT = (this.brT || 0) - dt;
    if (this.dist < 3 && this.stam >= 0.38 && this.brT <= 0) { this.brT = 4; this.mode = 'run'; this.modeT = 1.5; this.s.emit('boatside-run'); }
  }
  net() {
    if (this.done) return;
    if (this.canNet && rnd() < 0.93) return this.finish('landed');
    this.mode = 'run'; this.modeT = 1.6; this.stam = Math.min(1, this.stam + 0.08);
    this.s.emit('net-miss');
    if (rnd() < 0.12) this.finish('pulled');
  }
  finish(r) { this.done = r; this.s.emit('fight-end', { result: r, agent: this.a }); }
}
