// The lake: drive the boat, read the electronics, fish, fight, land, learn.
import { h, clear, toast, modal, fmtLb, fmtIn, stars, chips } from './dom.js';
import { MapView } from './mapview.js';
import { Sonar } from './sonar.js';
import { Underwater } from './underwater.js';
import { drawFish } from './fishart.js';
import { FishingSession, densityAt, sonarMarks, rigBaitDepth, clamp } from '../core/fishsim.js';
import { spotReport, whyItBit, MISS, DROP, FIGHT_END, EVENT_TIPS, idleTip, bestRigs } from '../core/coach.js';
import { SPECIES } from '../data/species.js';
import { RIG, RIGS, BAITS, RODS, LINES, LEADERS, RIG_PAGE_IDS } from '../data/tackle.js';
import { load, save, logCatch, addCoins, addWaypoint } from '../core/store.js';
import { sfx, vibrate, flashTitle, notify } from '../core/alerts.js';
import { postCatch } from '../core/api.js';

const FT = 3.28084;
const r0 = Math.round, r1 = (v) => Math.round(v * 10) / 10;

export function playLake(root, { lake, lakeCfg, cond, launch, target, openShop, openLearn, onExit, askName, onCoins }) {
  const S = load();
  const ice = cond.ice;
  const ctx = { lake, cond, lakeCfg };
  const L0 = lake.launches[launch] || lake.launches[0];
  const boat = { x: (L0.x + 0.5) * lake.cell, y: (L0.y + 0.5) * lake.cell, hdg: (L0.heading || 0) * Math.PI / 180, speed: 0, mph: 0, throttle: 'run', path: null, anchored: false, ice };
  const game = { mode: 'drive', sessions: [], active: 0, bobber: 0, bobberT: 0, spook: 0, prompt: null, promptT: 0, scan: [], lastTipT: 0, idleT: 0, seenTips: new Set(), probe: null, ended: false, trollMph: 1.4 };
  const pick = { rig: ice ? 'ice-jigging-rig' : (S.rigs.includes('slip-bobber-rig') ? 'slip-bobber-rig' : S.rigs[0]), bait: null, depth: null };

  // ---- layout
  const mapC = h('canvas', { class: 'pv-map', 'aria-label': `Chart of ${lakeCfg.name}. Tap to set a course.` });
  const sonC = h('canvas', { class: 'pv-sonar', 'aria-label': 'Fish finder' });
  const uwC = h('canvas', { class: 'pv-under', 'aria-label': 'Underwater view around your bait' });
  const hudDepth = h('b', null, '--'), hudTemp = h('span', null, ''), hudSpeed = h('span', null, '');
  const hud = h('div', { class: 'pv-hud', 'aria-live': 'off' }, h('div', { class: 'pv-depth' }, hudDepth, h('small', null, 'ft')), h('div', { class: 'pv-hud2' }, hudTemp, hudSpeed));
  const uwLabel = h('div', { class: 'pv-tag' }, 'Underwater view');
  const sonLabel = h('div', { class: 'pv-tag' }, ice ? 'Flasher' : S.gear.includes('sonar-di') ? 'Down imaging' : 'Sonar');
  const spotLine = h('p', { class: 'pv-spot' }, '');
  const promptEl = h('div', { class: 'pv-prompt', role: 'alert', 'aria-live': 'assertive' });
  const controls = h('div', { class: 'pv-controls' });
  const tabs = h('div', { class: 'pv-tabs', role: 'tablist' },
    ...[['map', 'Chart'], ['electronics', 'Fish finder']].map(([v, label]) => h('button', { type: 'button', role: 'tab', 'data-v': v, class: 'pv-tab', onclick: () => setView(v) }, label)));
  const zoomBtns = h('div', { class: 'pv-zoom' },
    h('button', { type: 'button', class: 'g-icon', 'aria-label': 'Zoom in', onclick: () => mv.zoom(1.5) }, '+'),
    h('button', { type: 'button', class: 'g-icon', 'aria-label': 'Zoom out', onclick: () => mv.zoom(1 / 1.5) }, '−'),
    h('button', { type: 'button', class: 'g-icon', 'aria-label': 'Follow the boat', onclick: () => { mv.follow = true; mv.zoomTo(boat.x, boat.y, Math.max(mv.s, mv.minS * 6)); } }, '◎'));
  const cond0 = h('div', { class: 'pv-cond' });
  const view = h('div', { class: 'pv', 'data-view': 'map' },
    h('h1', { class: 'sr-only' }, `Fishing ${lakeCfg.name}`),
    h('div', { class: 'pv-left' }, mapC, zoomBtns, cond0),
    h('div', { class: 'pv-right' }, h('div', { class: 'pv-screen' }, sonC, hud, sonLabel), h('div', { class: 'pv-screen' }, uwC, uwLabel, promptEl)),
    h('div', { class: 'pv-bottom' }, tabs, spotLine, controls));
  clear(root).append(view);
  function setView(v) { view.dataset.view = v; tabs.querySelectorAll('.pv-tab').forEach((t) => t.setAttribute('aria-selected', t.dataset.v === v ? 'true' : 'false')); }
  setView('map');

  const mv = new MapView(mapC, lake, { onTap });
  mv.trail = [];
  const sonar = new Sonar(sonC); sonar.setMode(ice ? 'flasher' : S.gear.includes('sonar-di') ? 'di' : '2d');
  const uw = new Underwater(uwC);

  function condText() {
    const w = cond.weather;
    return `${lakeCfg.name}: ${cond.timeLabel}, ${cond.seasonLabel().toLowerCase()}, water ${r0(cond.waterF)}°F, ${w.label.toLowerCase()}${w.wind != null ? `, wind ${r0(w.wind)} mph` : ''}`;
  }

  // ---- driving
  function onTap(x, y) {
    if (!lake.isWater(x, y)) { game.probe = null; toast('That is land. Tap the water to set a course.'); return; }
    const f = lake.features(x, y);
    game.probe = { x, y };
    if (game.mode === 'fish') {
      const s = active();
      if (s && s.rig.moving) { setCourse(x, y); return; }
      spotLine.textContent = `There: ${r0(f.depth)} ft, ${f.bottom}. Reel up to move.`;
      return;
    }
    setCourse(x, y);
  }
  function setCourse(x, y) {
    let p = null;
    for (const m of ice ? [0.5] : [2.2, 1.2, 0.5]) { p = lake.path(boat.x, boat.y, x, y, m); if (p) break; }
    if (!p) { toast('No way through to there by boat.'); return; }
    boat.path = p.slice(1);
    boat.anchored = false;
    if (game.mode === 'drive') { boat.throttle = 'run'; sfx('motor'); }
    renderControls();
  }
  function stepBoat(dt) {
    let target = 0;
    const s = active();
    if (game.mode === 'drive' && boat.path && boat.path.length) target = ice ? Math.max(25, Math.hypot(lake.Wm, lake.Hm) / 70) : Math.max(60, Math.hypot(lake.Wm, lake.Hm) / 42);
    if (game.mode === 'fish' && s && s.rig.moving && boat.path && boat.path.length) target = game.trollMph * 0.447;
    boat.speed += (target - boat.speed) * Math.min(1, dt * (target > boat.speed ? 1.5 : 3));
    boat.mph = game.mode === 'drive' ? (target > 0 ? (ice ? 22 : 38) * Math.min(1, boat.speed / target) : 0) : (target > 0 ? game.trollMph : 0);
    if (!boat.path || !boat.path.length) { if (boat.speed < 0.3) boat.speed = 0; return; }
    let [tx, ty] = boat.path[0];
    const dx = tx - boat.x, dy = ty - boat.y, d = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    let dh = want - boat.hdg; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    boat.hdg += dh * Math.min(1, dt * 4);
    const step = boat.speed * dt;
    if (step >= d) { boat.x = tx; boat.y = ty; boat.path.shift(); if (!boat.path.length) arrive(); }
    else { boat.x += dx / d * step; boat.y += dy / d * step; }
    if (!mv.trail.length || Math.hypot(boat.x - mv.trail[mv.trail.length - 1][0], boat.y - mv.trail[mv.trail.length - 1][1]) > lake.cell * 0.6) { mv.trail.push([boat.x, boat.y]); if (mv.trail.length > 500) mv.trail.shift(); }
    // side imaging paints fish on the chart
    if (S.gear.includes('side-imaging') && !ice && boat.speed > 0.2 && Math.random() < dt * 4) {
      const off = (Math.random() - 0.5) * 80, nx = -Math.sin(boat.hdg), ny = Math.cos(boat.hdg);
      for (const m of sonarMarks(ctx, boat.x + nx * off, boat.y + ny * off, 0.6, 5)) game.scan.push({ x: boat.x + nx * off, y: boat.y + ny * off, c: m.size > 0.6 ? '#e2402b' : '#f2b134' });
      if (game.scan.length > 500) game.scan.splice(0, game.scan.length - 500);
    }
  }
  function arrive() {
    boat.speed = 0;
    if (game.mode === 'drive') {
      const rep = spotReport(ctx, boat.x, boat.y, target);
      spotLine.textContent = `${stars(rep.stars)}  ${rep.text}`;
    }
    renderControls();
  }

  // ---- fishing
  function active() { return game.sessions[game.active] || null; }
  function rigOk(id) { const r = RIG[id]; if (!r) return false; if (ice) return r.kind === 'ice'; if (r.kind === 'ice') return false; if (r.needs?.item && !S.gear.includes(r.needs.item)) return false; return S.rigs.includes(id) || r.needs?.item; }
  function ownedRigs() { return RIGS.filter((r) => rigOk(r.id) && (S.rigs.includes(r.id) || (r.needs?.item && S.gear.includes(r.needs.item)) || (ice && r.kind === 'ice'))); }
  function ownedBaits(rig) { return rig.baits.filter((b) => S.baits.includes(b)); }
  function defaultDepth(rig) {
    const f = lake.features(boat.x, boat.y);
    const d = f ? f.depth : 10;
    const m = rig.depth.mode;
    if (m === 'set') return clamp(Math.round(d - 2), rig.depth.min, Math.min(rig.depth.max, Math.max(rig.depth.min, Math.floor(d - 0.5))));
    if (m === 'rigger') return clamp(Math.round(d * 0.6), rig.depth.min, rig.depth.max);
    return rig.depth.def ?? 2;
  }
  function startFishing() {
    const rig = RIG[pick.rig];
    const baits = ownedBaits(rig);
    if (!baits.length) { toast('You have no bait for that rig yet. Get some in the shop.'); return; }
    if (!pick.bait || !baits.includes(pick.bait)) pick.bait = baits[0];
    if (pick.depth == null) pick.depth = defaultDepth(rig);
    if (!rig.moving) { boat.path = null; boat.speed = 0; }
    if (!rig.moving && !ice && !S.gear.includes('spotlock') && !boat.anchored) { boat.anchored = true; game.spook = 15; }
    if (ice) boat.anchored = true;
    const s = new FishingSession({ lake, lakeCfg, cond, rigId: rig.id, baitId: pick.bait, gear: { ...S.equip }, x: boat.x, y: boat.y, setDepth: pick.depth, speed: rig.moving ? game.trollMph : 0, onEvent });
    game.sessions = [s]; game.active = 0; game.mode = 'fish';
    uw.setSpot(boat.x * 7 + boat.y * 3);
    sonar.reset();
    setView('electronics');
    sfx('splash');
    const f = lake.features(boat.x, boat.y);
    setPrompt(rig.kind === 'troll' ? 'Lines out. Tap the chart to steer your trolling pass.' : rig.kind === 'cast' ? 'Casting. Your lure works back to the boat; fish strike on the retrieve.' : ice ? 'Hole drilled, line down. Watch the flasher.' : `Line in at ${r0(s.baitZ)} ft over ${r0(f ? f.depth : 0)} ft. Watch the sonar.`, 'info', 5);
    renderControls();
  }
  function addTipUp() {
    if (!S.baits.includes('minnow')) return;
    const rig = RIG['tip-up-rig'];
    const s = new FishingSession({ lake, lakeCfg, cond, rigId: rig.id, baitId: 'minnow', gear: { ...S.equip }, x: boat.x, y: boat.y, setDepth: Math.max(2, defaultDepth(rig)), speed: 0, onEvent });
    game.sessions.push(s);
    toast(`Tip-up set at ${r0(s.baitZ)} ft. You will hear the flag.`);
    renderControls();
  }
  function reelUp() {
    const s = active();
    if (s && s.fight) return;
    game.sessions = []; game.mode = 'drive'; boat.anchored = false; boat.path = null; game.prompt = null; promptEl.className = 'pv-prompt';
    setView('map');
    renderControls();
  }
  function changeDepth(v) { pick.depth = v; for (const s of game.sessions) if (s.rigId === pick.rig) s.setDepthFt(v); }

  let lastNotify = 0;
  function alertUser(title, body, kind) {
    if (kind === 'flag') sfx('flag'); else if (kind === 'take') sfx('take'); else sfx('nibble');
    vibrate(kind === 'nibble' ? 60 : [200, 80, 200]);
    if (document.hidden) {
      flashTitle(`🎣 ${title}`);
      if (S.settings.alerts && Date.now() - lastNotify > 4000) { lastNotify = Date.now(); notify(title, body); }
    }
  }
  function setPrompt(text, kind = 'info', secs = 4) { game.prompt = text; game.promptT = secs; promptEl.textContent = text; promptEl.className = 'pv-prompt show ' + kind; }
  function tipOnce(key, text) { if (game.seenTips.has(key)) return; game.seenTips.add(key); toast(text); }

  function onEvent(type, d) {
    const s = d.session, rig = s.rig;
    if (window.__rig) window.__rig.log.push([Math.round(s.t), type, d.agent ? d.agent.id : '', d.reason || d.result || d.play || '']);
    const sp = d.agent ? SPECIES[d.agent.id] : null;
    if (s !== active() && (type === 'take')) { game.active = game.sessions.indexOf(s); }
    switch (type) {
      case 'nibble':
        game.bobberT = 0.35; game.bobber = d.strength;
        if (!s.nibbleAlerted || s.t - s.nibbleAlerted > 8) { s.nibbleAlerted = s.t; alertUser('Nibble', `Something is at your ${rig.name.toLowerCase()} on ${lakeCfg.name}.`, 'nibble'); }
        setPrompt(rig.play === 'bobber' ? 'Nibble. The bobber is twitching: wait for it to go under.' : rig.play === 'lindy' ? 'Something is mouthing it. Wait.' : 'Tap, tap. Get ready.', 'warn', 1.6);
        break;
      case 'take': {
        const msg = { bobber: 'Bobber is down! Set the hook.', feel: 'Weight on the line! Set the hook.', lindy: 'It picked it up and is swimming off. Feed line, then set.', run: 'The rod is loading. Reel tight.', cast: 'Strike! Set the hook.', flag: 'Flag up! Let it run, then set when it stops.', troll: 'Rod down!' }[d.play] || 'Bite!';
        setPrompt(msg, 'hot', 8);
        renderControls();
        alertUser(d.play === 'flag' ? 'Flag up!' : 'Fish on the line', `${msg} (${lakeCfg.name})`, d.play === 'flag' ? 'flag' : 'take');
        break; }
      case 'run-stopped': setPrompt('The run stopped. Set the hook now.', 'hot', 6); sfx('take'); break;
      case 'hooked':
        sfx('drag'); vibrate(120);
        setPrompt(d.why === 'self' ? 'It hooked itself. Fight it!' : 'Fish on! Hold Reel, watch the tension.', 'hot', 3);
        game.fightTipShown = false;
        renderControls();
        break;
      case 'missed': setPrompt(d.reason === 'early' ? 'Too early.' : 'Missed it.', 'bad', 2.5); toast(MISS[d.reason] || MISS.miss); sfx('lost'); if (d.baitGone) toast('Your bait is gone. Rebait.'); renderControls(); break;
      case 'dropped': setPrompt('It let go.', 'bad', 2.5); toast(d.msg || DROP[d.play] || DROP.feel); renderControls(); break;
      case 'stolen': setPrompt('Bait stolen.', 'bad', 2.5); tipOnce('stolen', EVENT_TIPS.stolen); renderControls(); break;
      case 'fouled': setPrompt('Weeds on your hook.', 'bad', 3); tipOnce('fouled', EVENT_TIPS.fouled); renderControls(); break;
      case 'snag': setPrompt('Snagged on bottom!', 'bad', 4); tipOnce('snag', EVENT_TIPS.snag); renderControls(); break;
      case 'unsnagged': toast('Popped it free.'); renderControls(); break;
      case 'broke-off-snag': toast('Broke off on the snag. Tie on another (your tackle box has spares).'); renderControls(); break;
      case 'follow': setPrompt('A muskie is following your lure!', 'hot', 4); tipOnce('follow', EVENT_TIPS.follow); renderControls(); break;
      case 'refused': if (rig.kind !== 'troll' && Math.random() < 0.3) setPrompt(`A ${sp.name.toLowerCase()} looked and swam off.`, 'info', 2.5); break;
      case 'interest': if (!game.prompt || game.promptT <= 0) setPrompt(`${sp.name} coming in to look.`, 'info', 2); break;
      case 'fight-jump': sfx('splash'); setPrompt('Jump! Keep the line tight.', 'warn', 1.5); break;
      case 'fight-cover': setPrompt('Heading for cover! Keep reeling to turn it.', 'warn', 2); break;
      case 'fight-run': sfx('drag'); break;
      case 'reel-vs-drag': if (!game.fightTipShown) { game.fightTipShown = true; tipOnce('rvd', EVENT_TIPS['reel-vs-drag']); } break;
      case 'boatside-run': tipOnce('boatside', EVENT_TIPS['boatside-run']); break;
      case 'net-miss': toast(EVENT_TIPS['net-miss']); break;
      case 'fight-end': endFight(s, d.result, d.agent); break;
      default: break;
    }
  }

  function endFight(s, result, a) {
    s.endFight(result);
    if (result !== 'landed') {
      sfx('lost'); S.stats.lost++; save();
      setPrompt(result === 'snap' ? 'Snapped off.' : result === 'biteoff' ? 'Bitten off.' : 'Gone.', 'bad', 3);
      toast(FIGHT_END[result]);
      renderControls();
      return;
    }
    sfx('catch'); vibrate([60, 40, 60]);
    const f = lake.features(boat.x, boat.y);
    const c = {
      species: a.id, wt: Math.round(a.wt * 100) / 100, len: Math.round(a.len * 10) / 10, lake: lakeCfg.slug, rig: s.rigId, bait: s.baitId,
      depth: r1(s.baitZ), spotDepth: r1(f ? f.depth : 0), bottom: f ? f.bottom : '', where: f ? `${r0(f.depth)} ft, ${f.bottom}${lake.describe(f) ? ', ' + lake.describe(f) : ''}` : '',
      period: cond.period, waterF: cond.waterF, ts: Date.now(), x: Math.round(boat.x), y: Math.round(boat.y), released: false,
    };
    showCatch(c, s);
    renderControls();
  }

  function showCatch(c, s) {
    const sp = SPECIES[c.species];
    const cv = h('canvas', { class: 'catch-art', width: 560, height: 260, 'aria-label': `${sp.name}, ${fmtLb(c.wt)}` });
    const cx = cv.getContext('2d');
    const g = cx.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, '#dfeef1'); g.addColorStop(1, '#b8d6df'); cx.fillStyle = g; cx.fillRect(0, 0, 560, 260);
    drawFish(cx, c.species, 280, 135, 470, { facing: 1, wob: 0.3 });
    const why = whyItBit(c, cond, lake, lakeCfg);
    const value = Math.max(5, Math.round(c.wt * sp.value + (c.wt >= sp.trophy ? 50 : 0)));
    const isPb = !S.pbs[c.species] || c.wt > S.pbs[c.species].wt;
    const done = (released, fromClose) => {
      if (c.decided) return; c.decided = true;
      c.released = released;
      const coins = released ? Math.round(value * 1.25) : value;
      addCoins(coins);
      logCatch(c);
      addWaypoint(lakeCfg.slug, { x: c.x, y: c.y, species: c.species, wt: c.wt, ts: c.ts });
      if (!fromClose) m.close();
      toast(`+${coins} coins${released ? ' (release bonus)' : ''}. Waypoint dropped on your chart.`, 'good');
      submit(c);
      onCoins && onCoins();
    };
    const body = h('div', { class: 'catch' }, cv,
      h('div', { class: 'catch-stats' },
        h('p', { class: 'catch-wt' }, fmtLb(c.wt), h('span', null, fmtIn(c.len))),
        isPb ? h('p', { class: 'catch-pb' }, 'Personal best ' + sp.name.toLowerCase()) : null,
        h('p', { class: 'muted small' }, `${RIG[c.rig].name}, ${BAITS[c.bait].short.toLowerCase()}, bait at ${r0(c.depth)} ft. ${c.where}.`)),
      h('div', { class: 'catch-why' }, h('h3', null, 'Why it bit'), h('ul', null, why.map((t) => h('li', null, t)))),
      h('div', { class: 'catch-actions' },
        h('button', { type: 'button', class: 'g-btn primary', onclick: () => done(true) }, `Release it (+${Math.round(value * 1.25)} coins)`),
        h('button', { type: 'button', class: 'g-btn', onclick: () => done(false) }, `Keep it (+${value} coins)`)),
      h('p', { class: 'small muted' }, 'Kept or released, it counts on the lake leaderboard. Real limits and slot sizes vary by lake: check the local regulations.'),
      sp.page ? h('p', { class: 'small' }, h('a', { href: sp.page, target: '_blank', rel: 'noopener' }, `${sp.name} guide on RigMe`)) : null);
    const m = modal(`${sp.name}!`, body, { onClose: () => done(true, true) });
  }

  async function submit(c) {
    if (!S.settings.post) return;
    if (!S.name) { askName && askName(() => submit(c)); return; }
    const r = await postCatch({ lake: c.lake, species: c.species, wt: c.wt, len: c.len, rig: c.rig, bait: c.bait, depth: c.depth, name: S.name, pid: S.pid });
    if (r.error) { if (r.error !== 'offline') toast(`Leaderboard: ${r.error}`); return; }
    if (r.rankWeek && r.rankWeek <= 25) toast(`#${r.rankWeek} on the ${lakeCfg.name} board this week.`, 'good');
  }

  // ---- controls
  function btn(label, onclick, cls = '', attrs = {}) { return h('button', { type: 'button', class: 'g-btn ' + cls, onclick, ...attrs }, label); }
  function renderControls() {
    clear(controls);
    const s = active();
    if (game.mode === 'drive') {
      const f = lake.features(boat.x, boat.y);
      const moving = boat.path && boat.path.length;
      controls.append(
        h('div', { class: 'pv-row' },
          h('p', { class: 'pv-hint' }, moving ? (ice ? 'Heading out on the ice.' : 'Running to your spot.') : ice ? 'Tap the chart to head out. Stop on a spot to drill a hole.' : 'Tap the chart to set a course. Read the contours: lines close together mean a drop-off.'),
          moving ? btn('Stop here', () => { boat.path = null; arrive(); }) : null),
        rigPicker(),
        h('div', { class: 'pv-row' }, btn(ice ? 'Drill a hole and fish' : RIG[pick.rig]?.moving ? 'Start trolling here' : 'Fish here', startFishing, 'primary big', { disabled: f ? null : true }),
          btn('Tackle shop', openShop, 'ghost'), btn('Learn', () => openLearn(lakeCfg, cond, lake), 'ghost')));
      return;
    }
    if (s && s.fight) { controls.append(fightPanel(s)); return; }
    const rig = s.rig;
    const row = h('div', { class: 'pv-row' });
    if (s.snagged) row.append(btn('Pop it free', () => s.popSnag(), 'primary'));
    else if (!s.baitOn || s.fouled) row.append(btn(s.fouled ? 'Clear the weeds' : 'Rebait', () => { s.rebait(); renderControls(); }, 'primary'));
    else {
      const circle = rig.hook === 'circle' && rig.play === 'run';
      row.append(btn(circle ? 'Reel tight' : rig.play === 'troll' ? 'Reel' : 'Set the hook', () => s.respond(circle ? 'reel' : 'set'), 'primary big hook-btn', { 'aria-keyshortcuts': 'Space' }));
      if (rig.play === 'lindy' || rig.play === 'flag') row.append(btn('Feed line', () => s.feedLine(), '', { 'aria-keyshortcuts': 'F' }));
      if (rig.action === 'jig') row.append(btn('Jig', () => s.jig(), '', { 'aria-keyshortcuts': 'J' }));
      if (s.follow) row.append(btn('Figure eight', () => s.figure8(), 'hot'));
    }
    controls.append(row);
    const row2 = h('div', { class: 'pv-row' });
    const dm = rig.depth.mode;
    if (['set', 'offset', 'rigger', 'retrieve'].includes(dm)) row2.append(depthSlider(rig, s));
    if (rig.moving) row2.append(speedSlider());
    controls.append(row2);
    const row3 = h('div', { class: 'pv-row' });
    if (ice && !game.sessions.some((x) => x.rigId === 'tip-up-rig')) row3.append(btn('Set a tip-up too', addTipUp));
    if (game.sessions.length > 1) row3.append(h('span', { class: 'pv-chip' }, game.sessions.map((x, i) => `${x.rig.name}${x.flagUp ? ' (flag up!)' : ''}`).join(' + ')));
    row3.append(btn(ice ? 'Pull lines and move' : 'Reel up and move', reelUp, 'ghost'), btn('Change rig', () => { const keep = pick.rig; reelUp(); pick.rig = keep; }, 'ghost'));
    controls.append(row3);
  }
  function rigPicker() {
    const rigs = ownedRigs();
    if (!rigs.find((r) => r.id === pick.rig)) pick.rig = rigs[0]?.id;
    const rig = RIG[pick.rig];
    const baits = rig ? ownedBaits(rig) : [];
    if (!baits.includes(pick.bait)) pick.bait = baits[0] || null;
    pick.depth = null;
    const tip = rig ? h('p', { class: 'pv-rigtip small' }, rig.tip, RIG_PAGE_IDS.has(rig.id) ? [' ', h('a', { href: `/rigs/${rig.id}/`, target: '_blank', rel: 'noopener' }, 'How to tie it')] : null) : null;
    const rs = h('select', { class: 'g-select', 'aria-label': 'Rig', onchange: (e) => { pick.rig = e.target.value; renderControls(); } }, rigs.map((r) => h('option', { value: r.id, selected: r.id === pick.rig ? true : null }, r.name)));
    const bs = h('select', { class: 'g-select', 'aria-label': 'Bait', onchange: (e) => { pick.bait = e.target.value; } }, baits.map((b) => h('option', { value: b, selected: b === pick.bait ? true : null }, BAITS[b].name)));
    const best = target && target !== 'any' ? bestRigs(target, cond, lake, S.equip, 2) : null;
    return h('div', { class: 'pv-rig' },
      h('label', null, h('span', null, 'Rig'), rs), h('label', null, h('span', null, 'Bait'), bs), tip,
      best && best.length ? h('p', { class: 'small muted' }, `Coach's pick for ${SPECIES[target].name.toLowerCase()}: ${best.map((b) => `${b.rig.name} with ${BAITS[b.bait].short.toLowerCase()}`).join(', or ')}.`) : null,
      h('p', { class: 'small muted' }, `Rod: ${RODS[S.equip.rod].name}. Line: ${LINES[S.equip.line].name}${S.equip.leader !== 'none' ? `, ${LEADERS[S.equip.leader].name}` : ''}.`));
  }
  function depthSlider(rig, s) {
    const dm = rig.depth.mode;
    const bottom = s.bottom;
    const max = dm === 'offset' ? rig.depth.max : Math.max(rig.depth.min + 1, Math.min(rig.depth.max, Math.floor(bottom - 0.5)));
    const val = clamp(pick.depth ?? s.setDepth, rig.depth.min, max);
    const out = h('output', null, `${r1(val)} ft`);
    const label = { set: 'Bait depth', offset: 'Height above bottom', rigger: 'Downrigger depth', retrieve: 'Count it down to' }[dm];
    const inp = h('input', { type: 'range', min: rig.depth.min, max, step: dm === 'offset' ? 0.5 : 1, value: val, 'aria-label': label, oninput: (e) => { out.textContent = `${e.target.value} ft`; changeDepth(+e.target.value); } });
    return h('label', { class: 'pv-slider' }, h('span', null, label), inp, out);
  }
  function speedSlider() {
    const out = h('output', null, `${game.trollMph} mph`);
    const inp = h('input', { type: 'range', min: 0.6, max: 3, step: 0.1, value: game.trollMph, 'aria-label': 'Trolling speed', oninput: (e) => { game.trollMph = +e.target.value; out.textContent = `${game.trollMph} mph`; } });
    return h('label', { class: 'pv-slider' }, h('span', null, 'Trolling speed'), inp, out);
  }
  let reeling = false;
  function fightPanel(s) {
    const F = s.fight;
    const fill = h('div', { class: 'tension-fill' }), dragMark = h('div', { class: 'tension-drag' });
    const meter = h('div', { class: 'tension', role: 'meter', 'aria-label': 'Line tension', 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill, dragMark, h('div', { class: 'tension-break' }));
    const info = h('p', { class: 'fight-info' }, '');
    const dragOut = h('output', null, '');
    const reel = h('button', { type: 'button', class: 'g-btn primary big reel-btn', 'aria-keyshortcuts': 'Space' }, 'Hold to reel');
    const on = (e) => { e.preventDefault(); reeling = true; reel.classList.add('down'); };
    const off = () => { reeling = false; reel.classList.remove('down'); };
    reel.addEventListener('pointerdown', on); reel.addEventListener('pointerup', off); reel.addEventListener('pointerleave', off); reel.addEventListener('pointercancel', off);
    const net = h('button', { type: 'button', class: 'g-btn net-btn', disabled: true, onclick: () => F.net(), 'aria-keyshortcuts': 'N' }, 'Net it');
    const dragDn = btn('Drag −', () => { s.drag = Math.max(0.5, r1(s.drag - 0.5)); }, '', { 'aria-keyshortcuts': '[' });
    const dragUp = btn('Drag +', () => { s.drag = Math.min(s.lineLb, r1(s.drag + 0.5)); }, '', { 'aria-keyshortcuts': ']' });
    game.fightUI = { fill, dragMark, info, dragOut, net, meter };
    return h('div', { class: 'fight' }, meter, h('div', { class: 'pv-row' }, reel, net), h('div', { class: 'pv-row' }, dragDn, h('span', { class: 'drag-val' }, 'Drag ', dragOut), dragUp), info);
  }
  function updateFightUI(s) {
    const F = s.fight, u = game.fightUI; if (!F || !u) return;
    const max = F.breakLb * 1.12;
    const pct = clamp(F.tension / max, 0, 1) * 100;
    u.fill.style.width = pct + '%';
    u.fill.className = 'tension-fill' + (F.tension > F.breakLb * 0.85 ? ' red' : F.tension > s.drag * 0.98 ? ' amber' : '');
    u.dragMark.style.left = clamp(s.drag / max, 0, 1) * 100 + '%';
    u.meter.setAttribute('aria-valuenow', Math.round(pct));
    u.dragOut.textContent = `${r1(s.drag)} lb of ${s.lineLb} lb line`;
    u.net.disabled = !F.canNet;
    const st = F.stam;
    u.info.textContent = `${r0(F.dist)} ft of line out. ${F.mode === 'run' && F.pull > s.drag ? 'It is taking drag!' : F.mode === 'jump' ? 'Jumping!' : st > 0.6 ? 'Still strong.' : st > 0.38 ? 'Starting to tire.' : F.dist < 7 ? 'Tired. Net it!' : 'Tired. Reel it in.'}`;
  }

  // ---- loop
  let raf, last = performance.now(), condT = 0, bgTimer = null, lastTick = Date.now();
  function simStep(dt) {
    condT -= dt;
    if (condT <= 0) { cond.update(); condT = 5; cond0.textContent = condText(); }
    game.spook = Math.max(0, game.spook - dt);
    stepBoat(dt);
    for (const s of game.sessions) {
      s.setPos(boat.x, boat.y, boat.mph);
      s.unattended = document.hidden;
      if (game.spook > 0 && Math.random() < 0.5) { s.t += dt; } else s.update(dt);
      if (s.fight) s.fight.update(dt, reeling);
    }
  }
  function mkCol() {
    const f = lake.features(boat.x, boat.y);
    const c = { d: f ? f.depth : 0, bottom: f ? f.bottom : 'mud', marks: [] };
    if (!f) return c;
    if (f.bottom === 'weeds') c.weeds = Math.min(f.depth - 0.5, 2 + Math.random() * Math.min(5, f.depth * 0.5));
    if (f.bottom === 'reeds') c.weeds = f.depth;
    if (f.bottom === 'timber') c.timber = Math.min(f.depth, 6 + Math.random() * 14);
    if (cond.stratified && lake.thermo && f.depth > lake.thermo * FT + 4) c.thermo = lake.thermo * FT;
    const s = active();
    if (s) {
      const cone = (z) => z * 0.36 + 1.5;
      for (const a of s.agents) {
        const dx = (s.rig.kind === 'cast' ? a.x + Math.max(0, s.retrieveLeft) : s.rig.kind === 'troll' ? a.x + 40 : a.x + 4);
        if (Math.abs(dx) < cone(a.z)) c.marks.push({ z: Math.sqrt(a.z * a.z + dx * dx * 0.6), s: Math.min(1, 0.25 + Math.log2(1 + a.wt) / 4) });
      }
      if (s.fight) c.marks.push({ z: s.fight.a.z, s: 1 });
      if (['vertical', 'float', 'ice', 'bottom'].includes(s.rig.kind) || s.rig.id === 'downrigger') c.bait = s.baitZ;
    } else if (boat.speed > 0.1 || Math.random() < 0.02) {
      if (sonar.mode !== 'flasher') for (const m of sonarMarks(ctx, boat.x, boat.y, 0.0025, boat.mph)) sonar.arch(m.z, m.size);
    }
    if (!s && Math.random() < 0.004 && f.depth > 15) c.cloud = f.depth * (0.3 + Math.random() * 0.4);
    return c;
  }
  function frame(now) {
    if (game.ended) return;
    const dt = Math.min(0.06, (now - last) / 1000); last = now; lastTick = Date.now();
    simStep(dt);
    const s = active();
    // bobber animation
    if (game.bobberT > 0) game.bobberT -= dt; else game.bobber *= 0.85;
    if (game.prompt && (game.promptT -= dt) <= 0 && !(s && s.take)) { game.prompt = null; promptEl.className = 'pv-prompt'; }
    // HUD
    const f = lake.features(boat.x, boat.y);
    hudDepth.textContent = f ? r1(f.depth).toFixed(1) : '--';
    hudTemp.textContent = `${r0(cond.waterF)}°F`;
    hudSpeed.textContent = boat.mph > 0.05 ? `${r1(boat.mph)} mph` : (s ? `bait ${r0(s.baitZ)} ft` : 'stopped');
    // views
    const visible = view.dataset.view;
    const wide = window.innerWidth >= 900;
    if (wide || visible === 'map') mv.draw({ boat, path: boat.path, waypoints: (S.waypoints[lakeCfg.slug] || []), scan: game.scan, probe: game.probe });
    if (wide || visible === 'electronics') {
      sonar.frame(dt, boat.speed > 0.2 ? Math.min(140, 30 + boat.mph * 6) : 22, mkCol);
      uw.draw(dt, {
        bottom: f ? f.depth : 10, bottomType: f ? f.bottom : 'mud', slope: f ? f.slope * 8 : 0, edge: f ? f.edge : 0, clarity: lake.clarity, period: cond.period, ice,
        thermo: cond.stratified && lake.thermo ? lake.thermo * FT : null,
        session: s, fight: s && s.fight, baitZ: s ? s.baitZ : null, bobber: game.bobber, agents: s ? s.agents : [],
        boatX: s && s.rig.kind === 'cast' ? -Math.max(6, s.retrieveLeft) : null, moving: boat.speed > 0.2,
      });
    }
    if (s && s.fight) updateFightUI(s);
    // idle coaching
    if (s && !s.fight && !s.take) {
      game.idleT += dt;
      if (game.idleT > 75) { game.idleT = 0; const t = idleTip(s.den, s); if (t) toast(t); }
    } else game.idleT = 0;
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  cond0.textContent = condText();
  renderControls();
  arrive();
  mv.fit(); mv.zoomTo(boat.x, boat.y, mv.s * 3); mv.follow = true;

  // background: keep fishing while the tab is hidden, and catch up on return
  function onVis() {
    if (document.hidden) {
      bgTimer = setInterval(() => { const now = Date.now(); const dt = Math.min(5, (now - lastTick) / 1000); lastTick = now; simStep(dt); }, 1000);
    } else {
      clearInterval(bgTimer);
      const gap = (Date.now() - lastTick) / 1000;
      if (gap > 3 && game.sessions.length) {
        let left = Math.min(1800, gap); const hadTake = game.sessions.some((x) => x.take);
        while (left > 0 && !game.sessions.some((x) => x.fight || x.take)) { simStep(Math.min(0.5, left)); left -= 0.5; }
        const s = active();
        if (s && s.fight) setPrompt('A fish hooked itself while you were away. Fight it!', 'hot', 5);
        else if (s && s.take) setPrompt('A fish has your bait right now!', 'hot', 5);
      }
      last = performance.now(); lastTick = Date.now();
    }
  }
  document.addEventListener('visibilitychange', onVis);
  if (/[?&]test=1/.test(location.search)) {
    window.__rig = { boat, game, lake, cond, pick, setCourse, startFishing, addTipUp, log: [],
      best(id) {
        let best = null;
        for (let gy = 2; gy < lake.h - 2; gy += 3) for (let gx = 2; gx < lake.w - 2; gx += 3) {
          const x = (gx + 0.5) * lake.cell, y = (gy + 0.5) * lake.cell;
          if (!lake.isWater(x, y)) continue;
          const d = densityAt(ctx, x, y); const v = id ? (d.list.find((l) => l.id === id)?.d || 0) : d.total;
          if (!best || v > best.v) best = { x, y, v, depth: d.f.depth, bottom: d.f.bottom };
        }
        return best;
      } };
  }
  // keys
  function key(e) {
    if (e.target.closest && e.target.closest('input, select, textarea, .g-modal')) return;
    const s = active();
    if (e.code === 'Space') {
      e.preventDefault();
      if (s && s.fight) { reeling = e.type === 'keydown'; return; }
      if (e.type === 'keydown' && s && !e.repeat) { const circle = s.rig.hook === 'circle' && s.rig.play === 'run'; s.respond(circle ? 'reel' : 'set'); }
      return;
    }
    if (e.type !== 'keydown' || !s) return;
    if (e.key === 'n' && s.fight) s.fight.net();
    if (e.key === 'f') s.feedLine();
    if (e.key === 'j') s.jig();
    if (e.key === '[') s.drag = Math.max(0.5, r1(s.drag - 0.5));
    if (e.key === ']') s.drag = Math.min(s.lineLb, r1(s.drag + 0.5));
  }
  window.addEventListener('keydown', key); window.addEventListener('keyup', key);
  return {
    stop() { game.ended = true; cancelAnimationFrame(raf); clearInterval(bgTimer); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); },
    busy() { return game.sessions.some((s) => s.fight || s.take); },
    refresh() { sonar.setMode(ice ? 'flasher' : S.gear.includes('sonar-di') ? 'di' : '2d'); sonLabel.textContent = ice ? 'Flasher' : S.gear.includes('sonar-di') ? 'Down imaging' : 'Sonar'; renderControls(); },
  };
}
