// Shop, leaderboards, learn, settings.
import { h, clear, modal, toast, fmtLb, fmtIn, chips } from './dom.js';
import { RIGS, RIG, BAITS, RODS, LINES, LINE_TYPES, LEADERS, GEAR } from '../data/tackle.js';
import { SPECIES } from '../data/species.js';
import { lakes, lakeBySlug, SOURCES } from '../../data/lakes.js';
import { load, save, buy, reset } from '../core/store.js';
import { getBoard } from '../core/api.js';
import { speciesPattern, bestRigs } from '../core/coach.js';
import { enableNotifications, setSound } from '../core/alerts.js';

const KIT_PAGE = (k) => (k ? `/kits/${k}/` : null);
const RIG_PAGES = new Set(['slip-bobber-rig', 'fixed-bobber-rig', 'jig-and-minnow', 'split-shot-rig', 'hi-lo-rig', 'lindy-rig', 'slip-sinker-rig', 'bottom-bouncer-rig', 'three-way-rig', 'drop-shot-rig', 'texas-rig', 'carolina-rig', 'ned-rig', 'wacky-rig', 'wire-leader-spoon-rig', 'quick-strike-rig', 'flatline-trolling-rig', 'ice-jigging-rig', 'tip-up-rig']);

export function openShop(onChange) {
  const S = load();
  const body = h('div', { class: 'shop' });
  const coins = h('p', { class: 'shop-coins' });
  const list = h('div', { class: 'shop-list' });
  let tab = 'rigs';
  const intro = {
    rigs: 'Each rig is a way of presenting bait. Learn it here, then tie it for real: every rig links to its diagram and a ready-made kit.',
    bait: 'Live bait smells and moves; lures flash and cover water. Match the bait to the fish and the water temperature.',
    rods: 'Rod power decides how hard you can set and pull. Light rods feel light bites; heavy rods drive big hooks and turn big fish.',
    line: Object.values(LINE_TYPES).map((t) => t.label).join(' '),
    gear: 'Electronics show you more of what is down there. Boat gear changes how you fish a spot.',
  };
  const row = (name, desc, price, state, onBuy, links = []) => h('div', { class: 'shop-item' },
    h('div', null, h('h3', null, name), desc ? h('p', { class: 'small muted' }, desc) : null, links.length ? h('p', { class: 'small' }, links.filter(Boolean).map(([t, u]) => h('a', { class: 'shop-link', href: u, target: '_blank', rel: 'noopener' }, t))) : null),
    h('div', { class: 'shop-buy' }, state === 'owned' ? h('span', { class: 'owned' }, 'In your boat') : state === 'equipped' ? h('span', { class: 'owned' }, 'In use') : state === 'equip' ? h('button', { type: 'button', class: 'g-btn', onclick: onBuy }, 'Use this') : h('button', { type: 'button', class: 'g-btn primary', disabled: S.coins < price ? true : null, onclick: onBuy }, `Buy for ${price}`)));
  function render() {
    coins.textContent = `${S.coins} coins. Earn more by catching fish; releasing them pays a 25% bonus.`;
    clear(list).append(h('p', { class: 'small muted shop-intro' }, intro[tab]));
    if (tab === 'rigs') for (const r of RIGS.filter((r) => r.kind !== 'ice' && !r.needs?.item)) {
      list.append(row(r.name, r.tip, r.price, S.rigs.includes(r.id) ? 'owned' : 'buy', () => { if (buy('rigs', r.id, r.price)) { toast(`${r.name} added to your tackle box.`); render(); onChange && onChange(); } },
        [RIG_PAGES.has(r.id) ? ['How to tie it', `/rigs/${r.id}/`] : null, r.kit ? ['Real-life kit', KIT_PAGE(r.kit)] : null]));
    }
    if (tab === 'bait') for (const [id, b] of Object.entries(BAITS)) {
      list.append(row(b.name, b.live ? 'Live or natural bait' : b.dive ? `Dives about ${b.dive} ft` : '', b.price, S.baits.includes(id) ? 'owned' : 'buy', () => { if (buy('baits', id, b.price)) { toast(`${b.name} in the boat.`); render(); onChange && onChange(); } }));
    }
    if (tab === 'rods') for (const [id, r] of Object.entries(RODS)) {
      const st = S.equip.rod === id ? 'equipped' : S.rods.includes(id) ? 'equip' : 'buy';
      list.append(row(r.name, `${r.desc} Rated for ${r.line[0]} to ${r.line[1]} lb line.`, r.price, st, () => {
        if (st === 'equip') { S.equip.rod = id; save(); render(); onChange && onChange(); return; }
        if (buy('rods', id, r.price)) { S.equip.rod = id; save(); toast(`${r.name} rigged up.`); render(); onChange && onChange(); }
      }));
    }
    if (tab === 'line') {
      for (const [id, l] of Object.entries(LINES)) {
        const st = S.equip.line === id ? 'equipped' : S.lines.includes(id) ? 'equip' : 'buy';
        list.append(row(l.name, `Breaks at about ${l.lb} lb.`, l.price, st, () => {
          if (st === 'equip') { S.equip.line = id; save(); render(); onChange && onChange(); return; }
          if (buy('lines', id, l.price)) { S.equip.line = id; save(); toast(`Spooled with ${l.name}.`); render(); onChange && onChange(); }
        }));
      }
      for (const [id, l] of Object.entries(LEADERS)) {
        const st = S.equip.leader === id ? 'equipped' : S.leaders.includes(id) ? 'equip' : 'buy';
        list.append(row(l.name, l.desc || 'Main line tied straight to the rig.', l.price, st, () => {
          if (st === 'equip') { S.equip.leader = id; save(); render(); onChange && onChange(); return; }
          if (buy('leaders', id, l.price)) { S.equip.leader = id; save(); render(); onChange && onChange(); }
        }));
      }
    }
    if (tab === 'gear') for (const [id, g] of Object.entries(GEAR)) {
      list.append(row(g.name, g.desc, g.price, S.gear.includes(id) ? 'owned' : 'buy', () => { if (buy('gear', id, g.price)) { toast(`${g.name} installed.`); render(); onChange && onChange(); } }));
    }
  }
  body.append(coins, chips([['rigs', 'Rigs'], ['bait', 'Bait and lures'], ['rods', 'Rods'], ['line', 'Line and leaders'], ['gear', 'Electronics and boat']], tab, (v) => { tab = v; render(); }, 'shop-tabs'), list,
    h('p', { class: 'small muted' }, 'Everything here is free to play: coins are earned in the game and nothing costs real money.'));
  render();
  modal('Tackle shop', body, { wide: true });
}

export async function openBoards(lakeSlug) {
  let lake = lakeSlug || lakes[0].slug, sp = 'all', period = 'week';
  const table = h('div', { class: 'board' });
  const spWrap = h('div');
  async function render() {
    clear(table).append(h('p', { class: 'muted' }, 'Loading the board...'));
    const r = await getBoard(lake, sp, period);
    clear(table);
    if (r.error) { table.append(h('p', { class: 'muted' }, 'Leaderboards are not reachable right now. Your catches are still saved in your fishing log.')); return; }
    if (!r.entries.length) { table.append(h('p', { class: 'muted' }, period === 'week' ? 'Nobody on this board yet this week. Your next catch could top it.' : 'No catches posted yet. Be the first.')); return; }
    table.append(h('table', null, h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Angler'), h('th', null, 'Fish'), h('th', null, 'Weight'), h('th', null, 'Rig'))),
      h('tbody', null, r.entries.map((e, i) => h('tr', null, h('td', null, i + 1), h('td', null, e.n), h('td', null, SPECIES[e.s]?.name || e.s), h('td', null, `${fmtLb(e.w)} (${fmtIn(e.l)})`), h('td', null, RIG[e.r]?.name || ''))))));
  }
  function spChips() {
    const L = lakeBySlug[lake];
    clear(spWrap).append(chips([['all', 'All fish'], ...L.species.map((s) => [s.id, SPECIES[s.id].name])], sp, (v) => { sp = v; render(); }));
  }
  const lakeSel = h('select', { class: 'g-select', 'aria-label': 'Lake', onchange: (e) => { lake = e.target.value; sp = 'all'; spChips(); render(); } }, lakes.map((l) => h('option', { value: l.slug, selected: l.slug === lake ? true : null }, l.name)));
  const body = h('div', null, h('div', { class: 'pv-row' }, lakeSel, chips([['week', 'This week'], ['all', 'All time']], period, (v) => { period = v; render(); })), spWrap, table,
    h('p', { class: 'small muted' }, 'Biggest fish by weight. Catches post when you land a fish with a name set in Settings.'));
  spChips(); render();
  modal('Lake leaderboards', body, { wide: true });
}

export function openLearn(lakeCfg, cond, lake) {
  const S = load();
  let tab = lakeCfg ? 'lake' : 'finder';
  const pane = h('div', { class: 'learn' });
  const tabs = [['lake', 'This lake'], ['finder', 'Reading the fish finder'], ['map', 'Reading a lake chart'], ['species', 'The fish'], ['rigs', 'Rigs'], ['ice', 'Ice safety'], ['log', 'Your fishing log']].filter(([k]) => k !== 'lake' || lakeCfg);
  function render() {
    clear(pane);
    if (tab === 'lake') {
      pane.append(h('h3', null, lakeCfg.name), ...lakeCfg.about.map((p) => h('p', null, p)),
        h('h3', null, 'How to fish it'), h('dl', { class: 'learn-dl' }, lakeCfg.howTo.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
        cond && lake ? [h('h3', null, 'Right now, on this trip'), h('ul', null, lakeCfg.species.map((s) => h('li', null, speciesPattern(s.id, cond, lake))))] : null,
        h('p', null, h('a', { href: `/lakes/${lakeCfg.slug}/`, target: '_blank', rel: 'noopener' }, `The full ${lakeCfg.name} guide, with sources`)));
    }
    if (tab === 'finder') {
      pane.append(finderDiagram(),
        h('dl', { class: 'learn-dl' },
          h('dt', null, 'The bottom line'), h('dd', null, 'The thick band is the bottom. Hard bottom (rock, gravel) sends back a strong echo, so it shows thicker and brighter. Soft mud shows thin and dull. That is how you tell a rock reef from a mud flat.'),
          h('dt', null, 'Arches are fish'), h('dd', null, 'A fish passing through the sonar cone is closest to the transducer in the middle, so it draws an arch. Bigger fish draw thicker arches. When you sit still, a fish that holds under the boat draws a line instead.'),
          h('dt', null, 'Weeds and timber'), h('dd', null, 'Weeds rise off the bottom as soft green strands; standing timber shows as tall, hard vertical lines.'),
          h('dt', null, 'Baitfish clouds'), h('dd', null, 'Scattered specks in a cloud are baitfish. Predators are rarely far away.'),
          h('dt', null, 'Thermocline'), h('dd', null, 'In summer a deep lake layers: warm on top, cold below. The boundary shows as faint clutter. Cold-water fish such as lake trout hold below it.'),
          h('dt', null, 'Your bait'), h('dd', null, 'When your bait hangs under the boat you see it as a steady line. Watch fish rise to it.'),
          h('dt', null, 'On the ice'), h('dd', null, 'A flasher shows the same echoes on a dial: the bottom in red, your lure as a band, and fish as bands that move toward it.')));
    }
    if (tab === 'map') {
      pane.append(h('dl', { class: 'learn-dl' },
        h('dt', null, 'Contour lines'), h('dd', null, 'Each line joins points of equal depth. Lines close together mean the bottom drops fast: a drop-off or breakline. Lines far apart mean a flat.'),
        h('dt', null, 'Humps and reefs'), h('dd', null, 'A small closed ring of shallower depth out in deeper water is a hump or reef. Walleye and smallmouth love them.'),
        h('dt', null, 'Points'), h('dd', null, 'Where contours bulge out from shore in a V, a point runs underwater. Fish travel along points from deep to shallow.'),
        h('dt', null, 'Weed lines'), h('dd', null, 'The green tint on this chart marks weeds. The outside edge of a weed bed, where it meets deeper water, is one of the best spots in any lake.'),
        h('dt', null, 'Wind'), h('dd', null, 'Wind pushes plankton and baitfish onto the downwind shore. Walleye and bass follow.'),
        h('dt', null, 'About these maps'), h('dd', null, 'Shorelines, islands, launches and names come from OpenStreetMap. Depths are modelled from each lake\'s published maximum and average depth to teach structure; they are not a navigation chart.')));
    }
    if (tab === 'species') {
      const ids = lakeCfg ? lakeCfg.species.map((s) => s.id) : Object.keys(SPECIES);
      for (const id of ids) {
        const sp = SPECIES[id];
        pane.append(h('div', { class: 'learn-sp' }, h('h3', null, sp.name, h('small', null, ` ${sp.latin}`)),
          cond && lake ? h('p', null, speciesPattern(id, cond, lake)) : null,
          h('ul', null, sp.tips.map((t) => h('li', null, t))),
          sp.page ? h('p', { class: 'small' }, h('a', { href: sp.page, target: '_blank', rel: 'noopener' }, `${sp.name} on RigMe: seasons, rigs and gear`)) : null));
      }
    }
    if (tab === 'rigs') {
      for (const r of RIGS) pane.append(h('div', { class: 'learn-sp' }, h('h3', null, r.name, S.rigs.includes(r.id) || r.kind === 'ice' ? h('small', null, ' in your tackle box') : null), h('p', null, r.tip),
        RIG_PAGES.has(r.id) ? h('p', { class: 'small' }, h('a', { href: `/rigs/${r.id}/`, target: '_blank', rel: 'noopener' }, 'Diagram and step-by-step')) : null));
    }
    if (tab === 'ice') {
      pane.append(h('p', null, 'The Minnesota DNR\'s guideline for new, clear ice:'),
        h('ul', null, h('li', null, 'Under 4 inches: stay off.'), h('li', null, '4 inches: on foot.'), h('li', null, '5 to 7 inches: snowmobile or small ATV.'), h('li', null, '7 to 8 inches: side-by-side ATV.'), h('li', null, '9 to 10 inches: small car or SUV.'), h('li', null, '11 to 12 inches: medium SUV or small truck.')),
        h('p', null, 'White ice is about half as strong as clear ice, so double those numbers on white ice. Thickness can change from one spot to the next on the same lake, and the DNR does not measure it for you: check it yourself as you go.'),
        h('p', { class: 'small' }, h('a', { href: SOURCES.mnIce.url, target: '_blank', rel: 'noopener' }, 'Ice thickness guidelines, Minnesota DNR')));
    }
    if (tab === 'log') {
      if (!S.log.length) pane.append(h('p', { class: 'muted' }, 'No fish yet. Your catches land here with the rig, bait, depth and spot, so you can see what worked.'));
      else pane.append(h('div', { class: 'board' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Fish'), h('th', null, 'Weight'), h('th', null, 'Lake'), h('th', null, 'Rig and bait'), h('th', null, 'Depth'))),
        h('tbody', null, S.log.slice(0, 60).map((c) => h('tr', null, h('td', null, SPECIES[c.species]?.name), h('td', null, fmtLb(c.wt)), h('td', null, lakeBySlug[c.lake]?.name), h('td', null, `${RIG[c.rig]?.name}, ${BAITS[c.bait]?.short.toLowerCase()}`), h('td', null, `${Math.round(c.depth)} ft`)))))));
    }
  }
  const body = h('div', null, chips(tabs, tab, (v) => { tab = v; render(); }, 'learn-tabs'), pane);
  render();
  modal('Learn', body, { wide: true });
}

function finderDiagram() {
  const svg = `<svg viewBox="0 0 520 170" role="img" aria-label="Sonar screen with labelled bottom, arches, weeds and baitfish" class="learn-svg">
  <rect width="520" height="170" fill="#081e3e"/>
  <path d="M0 120 C80 118 120 96 170 92 S260 96 300 120 S420 135 520 128 V170 H0Z" fill="#e2402b"/>
  <path d="M0 126 C80 124 120 102 170 98 S260 102 300 126 S420 141 520 134 V170 H0Z" fill="#ecd23a"/>
  <path d="M0 134 C80 132 120 110 170 106 S260 110 300 134 S420 149 520 142 V170 H0Z" fill="#185a9e"/>
  <g stroke="#50be5a" stroke-width="2">${Array.from({ length: 14 }, (_, i) => `<line x1="${330 + i * 9}" y1="128" x2="${330 + i * 9}" y2="${104 - (i % 3) * 6}"/>`).join('')}</g>
  <path d="M70 66 q12 -9 24 0" stroke="#ecd23a" stroke-width="5" fill="none"/><path d="M200 50 q9 -6 18 0" stroke="#34aa50" stroke-width="4" fill="none"/>
  <g fill="#3a80c8">${Array.from({ length: 30 }, (_, i) => `<circle cx="${400 + (i * 37) % 70}" cy="${40 + (i * 13) % 26}" r="1.6"/>`).join('')}</g>
  <g fill="#fff" font-family="Inter,sans-serif" font-size="12"><text x="58" y="56">fish arch</text><text x="186" y="40">small fish</text><text x="392" y="30">baitfish</text><text x="345" y="96">weeds</text><text x="150" y="86">hard bottom on a hump</text></g></svg>`;
  return h('div', { html: svg });
}

export function openSettings(onChange) {
  const S = load();
  const name = h('input', { class: 'g-input', type: 'text', maxlength: 24, value: S.name, placeholder: 'Angler name for leaderboards', 'aria-label': 'Angler name' });
  const tog = (key, label, onSet) => {
    const i = h('input', { type: 'checkbox', checked: S.settings[key] ? true : null, onchange: async (e) => { S.settings[key] = e.target.checked; if (onSet) await onSet(e.target.checked, e.target); save(); onChange && onChange(); } });
    return h('label', { class: 'g-toggle' }, i, h('span', null, label));
  };
  const body = h('div', { class: 'settings' },
    h('label', { class: 'g-field' }, h('span', null, 'Angler name'), name, h('button', { type: 'button', class: 'g-btn', onclick: () => { S.name = clean(name.value); name.value = S.name; save(); toast(S.name ? `Saved. You fish as ${S.name}.` : 'Name cleared.'); onChange && onChange(); } }, 'Save name')),
    tog('sound', 'Sounds', (v) => setSound(v)),
    tog('alerts', 'Bite alerts when this tab is in the background', async (v, el) => {
      if (!v) return;
      const p = await enableNotifications();
      if (p !== 'granted') { S.settings.alerts = false; el.checked = false; toast(p === 'unsupported' ? 'This browser cannot show notifications. Sounds and the tab title still alert you.' : 'Notifications are blocked for this site in your browser settings.'); }
      else toast('Alerts on. Leave the game open in a tab and we will ping you on a bite.');
    }),
    h('p', { class: 'small muted' }, 'Alerts work while the game is open in a tab, even in the background. On a phone, keep the screen on; if the browser pauses the game, it works out what happened while you were away when you come back. Circle hooks hook fish on their own in the rod holder.'),
    tog('post', 'Post my catches to lake leaderboards'),
    tog('skipLaunch', 'Skip backing the trailer in'),
    h('hr'),
    h('button', { type: 'button', class: 'g-btn ghost', onclick: () => { if (confirm('Start over? This clears your coins, tackle and fishing log on this device.')) { reset(); location.reload(); } } }, 'Start over'));
  modal('Settings', body);
}

export function clean(s) { return (s || '').replace(/[^\p{L}\p{N} ._'-]/gu, '').trim().slice(0, 24); }

export function askName(then) {
  const S = load();
  const i = h('input', { class: 'g-input', type: 'text', maxlength: 24, placeholder: 'e.g. Walleye Wendy', 'aria-label': 'Angler name' });
  const m = modal('Put your catch on the board', h('div', null,
    h('p', null, 'Pick an angler name and this fish, and the ones after it, go on the lake leaderboard. No account needed.'), i,
    h('div', { class: 'pv-row' },
      h('button', { type: 'button', class: 'g-btn primary', onclick: () => { const n = clean(i.value); if (n.length < 2) { toast('Use at least 2 letters.'); return; } S.name = n; save(); m.close(); then && then(); } }, 'Post it'),
      h('button', { type: 'button', class: 'g-btn ghost', onclick: () => { S.settings.post = false; save(); m.close(); toast('Leaderboard posting is off. Turn it back on in Settings.'); } }, 'Not now'))));
}
