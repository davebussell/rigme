// RigMe fishing game: app shell, lake picker and trip setup.
import { h, clear, toast, chips, fmtLb } from './ui/dom.js';
import { lakes, lakeBySlug } from '../data/lakes.js';
import { SPECIES } from './data/species.js';
import { load, save } from './core/store.js';
import { Lake } from './core/lake.js';
import { Conditions, startClock, fetchWeather, WEATHER_PRESETS, SEASONS, TIMES, localLabel, localMonth } from './core/conditions.js';
import { briefing } from './core/coach.js';
import { launchGame } from './ui/launch.js';
import { playLake } from './ui/lakeview.js';
import { openShop, openBoards, openLearn, openSettings, askName } from './ui/panels.js';
import { setSound, unlockAudio } from './core/alerts.js';
import basemap from './basemap.json';
import mini from './lakeMini.json';

const root = document.getElementById('game');
const S = load();
setSound(S.settings.sound);
let current = null; // running lake view
const KEEP = /[?&]test=1/.test(location.search) ? 'test=1' : '';
let lakeName = null;

const coinsEl = h('button', { type: 'button', class: 'g-coins', onclick: () => openShop(refreshAll), 'aria-label': 'Coins, open the tackle shop' });
const where = h('span', { class: 'g-where' });
const two = (long, short) => [h('span', { class: 'long' }, long), h('span', { class: 'short', 'aria-hidden': 'true' }, short)];
const leaveBtn = h('button', { type: 'button', class: 'g-btn ghost small', hidden: true, 'aria-label': 'Leave lake', onclick: () => leaveLake() }, two('Leave lake', 'Exit'));
const bar = h('header', { class: 'g-bar' },
  h('a', { class: 'g-brand', href: '/', 'aria-label': 'RigMe home' }, 'rig', h('span', null, 'me')),
  where,
  h('nav', { class: 'g-nav', 'aria-label': 'Game' },
    leaveBtn,
    h('button', { type: 'button', class: 'g-btn ghost small', onclick: () => openShop(refreshAll) }, 'Shop'),
    h('button', { type: 'button', class: 'g-btn ghost small', 'aria-label': 'Leaderboards', onclick: () => openBoards(lakeName) }, two('Leaderboards', 'Boards')),
    h('button', { type: 'button', class: 'g-btn ghost small', onclick: () => (current && current.learn ? current.learn() : openLearn(lakeName ? lakeBySlug[lakeName] : null)) }, 'Learn'),
    h('button', { type: 'button', class: 'g-btn ghost small', 'aria-label': 'Settings', onclick: () => openSettings(refreshAll) }, two('Settings', '⚙')),
    coinsEl));
const stage = h('main', { class: 'g-stage', id: 'g-stage' });
clear(root).append(bar, stage);
function refreshAll() { coinsEl.textContent = ''; coinsEl.append(...two(`${S.coins} coins`, `${S.coins}`)); setSound(S.settings.sound); current && current.refresh && current.refresh(); }
refreshAll();
document.addEventListener('pointerdown', unlockAudio, { once: true });

function lakeStatus(L) {
  const m = localMonth(Date.now(), L.tz);
  const iced = L.ice && L.ice.months.includes(m);
  return { iced, text: iced ? 'Iced over now: ice fishing' : 'Open water now' };
}
function miniSvg(slug, cls = 'lake-mini') {
  const m = mini[slug];
  return h('span', { class: cls, html: `<svg viewBox="0 0 ${m.w} ${m.h}" aria-hidden="true"><path d="${m.d}" fill-rule="evenodd"/></svg>` });
}

// ---------------------------------------------------------------- picker
function showPicker() {
  leaveLake(true);
  where.textContent = '';
  history.replaceState(null, '', KEEP ? `/play/?${KEEP}` : '/play/');
  const pins = lakes.map((L) => {
    const [x, y] = basemap.pins[L.slug];
    const st = lakeStatus(L);
    const place = { 'lake-simcoe': 'below', 'mille-lacs-lake': 'left', 'lake-of-the-woods': 'right', 'lake-champlain': 'left', 'lac-saint-jean': 'left' }[L.slug] || (x < 700 ? 'right' : 'left');
    const tx = place === 'right' ? x + 11 : place === 'left' ? x - 11 : x, ty = place === 'below' ? y + 22 : y + 4;
    const anchor = place === 'right' ? 'start' : place === 'left' ? 'end' : 'middle';
    return `<a href="/play/?lake=${L.slug}" class="pin${st.iced ? ' iced' : ''}" data-slug="${L.slug}" aria-label="${L.name}"><circle cx="${x}" cy="${y}" r="7"/><text x="${tx}" y="${ty}" text-anchor="${anchor}">${L.name}</text></a>`;
  }).join('');
  const map = h('div', { class: 'na-map', html: `<svg viewBox="0 0 ${basemap.w} ${basemap.h}" role="img" aria-label="Map of North America with the ten lakes in the game"><path class="land" d="${basemap.land}"/><path class="lakes" d="${basemap.lakes}" fill-rule="evenodd"/><path class="borders" d="${basemap.borders}"/>${pins}</svg>` });
  map.addEventListener('click', (e) => { const a = e.target.closest('a.pin'); if (a) { e.preventDefault(); showSetup(a.dataset.slug); } });
  const list = h('ol', { class: 'lake-list' }, lakes.map((L) => {
    const st = lakeStatus(L);
    const pb = S.log.filter((c) => c.lake === L.slug).sort((a, b) => b.wt - a.wt)[0];
    return h('li', null, h('button', { type: 'button', class: 'lake-row', onclick: () => showSetup(L.slug) },
      miniSvg(L.slug),
      h('span', { class: 'lake-txt' }, h('strong', null, L.name), h('span', { class: 'muted' }, L.region),
        h('span', { class: 'lake-sp' }, L.species.slice(0, 4).map((s) => SPECIES[s.id].name.replace(' (ouananiche)', '')).join(', ')),
        h('span', { class: 'lake-st' + (st.iced ? ' iced' : '') }, st.text, pb ? `. Your best: ${fmtLb(pb.wt)} ${SPECIES[pb.species].name.toLowerCase()}` : ''))));
  }));
  clear(stage).append(h('section', { class: 'pick' },
    h('div', { class: 'pick-head' },
      h('h1', null, 'Pick a lake. Learn to fish it.'),
      h('p', null, 'Ten real lakes, rebuilt from the map. Back the boat in, run to a spot, read the fish finder, choose your rig and depth, and watch the fish decide. Every bite comes with the reason it happened. Free, no account.')),
    h('div', { class: 'pick-grid' }, map, list),
    h('div', { class: 'pick-how' },
      h('h2', null, 'How a trip works'),
      h('ol', null,
        h('li', null, h('strong', null, 'Launch. '), 'Back the trailer down a real public ramp, or skip it.'),
        h('li', null, h('strong', null, 'Find fish. '), 'Read the contours on the chart and run to drop-offs, humps and weed edges. The sonar shows what is under you.'),
        h('li', null, h('strong', null, 'Present it. '), 'Pick a rig and bait, set your depth, and fish. Watch the underwater view: fish come in, look, nibble, and take or refuse.'),
        h('li', null, h('strong', null, 'Hook, fight, land. '), 'Time the hookset, play the fish on your drag, and net it. Then the coach tells you why it bit.')),
      h('p', { class: 'small muted' }, 'Leave the game in a tab with alerts on and it pings you when something bites. Shorelines, launches and names are from OpenStreetMap; depths are modelled from each lake\'s published depths to teach structure, not for navigation.'))));
}

// ---------------------------------------------------------------- setup
async function showSetup(slug, preset = {}) {
  const L = lakeBySlug[slug]; if (!L) return showPicker();
  leaveLake(true);
  lakeName = slug;
  where.textContent = L.name;
  history.replaceState(null, '', `/play/?lake=${slug}${KEEP ? '&' + KEEP : ''}`);
  const st = lakeStatus(L);
  const trip = { when: 'live', season: st.iced ? 'winter' : 'summer', time: 'dawn', weather: 'live', target: preset.target || 'any', launch: 0 };
  const brief = h('ul', { class: 'brief' }, h('li', { class: 'muted' }, 'Loading the lake...'));
  const launchList = h('div', { class: 'launch-list' });
  const weatherNote = h('p', { class: 'small muted' }, '');
  const go = h('button', { type: 'button', class: 'g-btn primary big', disabled: true }, 'Loading...');
  const skipBtn = h('button', { type: 'button', class: 'g-btn ghost', disabled: true }, 'Skip to the water');
  const customBox = h('div', { class: 'custom', hidden: true });
  const lakeCanvas = h('div', { class: 'setup-map' }, miniSvg(slug, 'setup-mini'));
  clear(stage).append(h('section', { class: 'setup' },
    h('div', { class: 'setup-side' },
      h('button', { type: 'button', class: 'g-btn ghost small', onclick: showPicker }, 'All lakes'),
      h('h1', null, L.name), h('p', { class: 'muted' }, `${L.region}. ${L.playArea}.`),
      lakeCanvas,
      h('p', { class: 'small' }, h('a', { href: `/lakes/${slug}/`, target: '_blank', rel: 'noopener' }, `${L.name} guide: facts, species, how to fish it`))),
    h('div', { class: 'setup-main' },
      h('h2', null, 'When are you fishing?'),
      chips([['live', st.iced ? 'Today, live (on the ice)' : 'Today, live conditions'], ['custom', 'Pick a season and time']], trip.when, (v) => { trip.when = v; customBox.hidden = v !== 'custom'; update(); }),
      customBox,
      weatherNote,
      h('h2', null, 'Target species'),
      chips([['any', 'Anything'], ...L.species.map((s) => [s.id, SPECIES[s.id].name])], trip.target, (v) => { trip.target = v; update(); }),
      h('h2', null, 'Briefing'), brief,
      h('h2', null, 'Launch from'), launchList,
      h('div', { class: 'setup-go' }, go, skipBtn))));
  customBox.append(
    h('p', { class: 'small muted' }, 'Season'),
    chips(Object.entries(SEASONS).map(([k, v]) => [k, k === 'winter' && L.ice ? 'Winter (ice)' : v.label]), trip.season, (v) => { trip.season = v; update(); }),
    h('p', { class: 'small muted' }, 'Time of day'),
    chips(Object.entries(TIMES), trip.time, (v) => { trip.time = v; update(); }),
    h('p', { class: 'small muted' }, 'Weather'),
    chips([['live', 'Live weather'], ...Object.entries(WEATHER_PRESETS).map(([k, v]) => [k, v.label])], trip.weather, (v) => { trip.weather = v; update(); }));

  let lake;
  try { lake = await Lake.load(slug); }
  catch (e) { clear(brief).append(h('li', null, 'The lake map did not load. Check your connection and try again.')); return; }
  clear(launchList).append(chips(lake.launches.map((l, i) => [i, l.town && !l.name.includes(l.town) ? `${l.name}, ${l.town}` : l.name]), 0, (v) => { trip.launch = +v; }));
  let live = null;
  const liveP = fetchWeather(L.lat, L.lon).then((w) => { live = w; update(); });
  let cond;
  function update() {
    const clock = startClock(L, trip);
    const wx = trip.when === 'live' || trip.weather === 'live' ? (live || WEATHER_PRESETS['calm-sun']) : WEATHER_PRESETS[trip.weather];
    cond = new Conditions(L, clock, wx);
    if (trip.when === 'custom') cond.forceIce = trip.season === 'winter' && !!L.ice;
    cond.update();
    weatherNote.textContent = (trip.when === 'live' || trip.weather === 'live') ? (live ? `Live at the lake: ${localLabel(Date.now(), L.tz)}, air ${Math.round(live.airF)}°F, wind ${Math.round(live.wind)} mph, cloud ${Math.round(live.cloud)}%. Weather from Open-Meteo.` : 'Checking live weather at the lake...') : '';
    clear(brief).append(...briefing(L, cond, lake, trip.target, S.equip).map((t) => h('li', null, t)));
    go.disabled = false; skipBtn.disabled = false;
    go.textContent = cond.ice ? 'Walk out on the ice' : 'Back the boat in';
    skipBtn.hidden = cond.ice;
  }
  update();
  setTimeout(() => { if (!live) update(); }, 6500);
  const start = (skip) => {
    S.stats.trips++; save();
    const launchName = lake.launches[trip.launch]?.name || 'The ramp';
    if (cond.ice || skip || S.settings.skipLaunch) return enterLake(L, lake, cond, trip);
    clear(stage);
    const stopLaunch = launchGame(stage, { lakeName: L.name, launchName, onDone: () => { S.stats.launches++; save(); enterLake(L, lake, cond, trip); }, onSkip: () => enterLake(L, lake, cond, trip) });
    current = { stop: stopLaunch };
  };
  go.onclick = () => start(false);
  skipBtn.onclick = () => start(true);
}

function enterLake(L, lake, cond, trip) {
  leaveLake(true);
  leaveBtn.hidden = false;
  const v = playLake(stage, { lake, lakeCfg: L, cond, launch: trip.launch, target: trip.target, openShop: () => openShop(refreshAll), openLearn, askName, onCoins: refreshAll });
  current = { ...v, learn: () => openLearn(L, cond, lake) };
  if (!S.seen.firstTrip) {
    S.seen.firstTrip = 1; save();
    toast(cond.ice ? 'Tap the chart to walk out. Stop on a spot, drill a hole and drop a line.' : 'Tap the chart to set a course. Close contour lines are drop-offs: a good place to start.');
  }
}

function leaveLake(silent) {
  if (current) {
    if (!silent && current.busy && current.busy() && !confirm('A fish is on. Leave anyway?')) return;
    current.stop && current.stop(); current = null;
  }
  leaveBtn.hidden = true;
  if (!silent) showPicker();
}

// boot
const q = new URLSearchParams(location.search);
const want = q.get('lake');
if (want && lakeBySlug[want]) showSetup(want, { target: q.get('species') || 'any' });
else showPicker();
