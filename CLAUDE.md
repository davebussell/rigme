# CLAUDE.md: rigme.com

Static Astro site (rig diagrams, species and region guides, kits, guides directory) plus a free, education-first fishing game at `/play/` and lake guides at `/lakes/`. Owner: David Bussell. Portfolio rules: `davebussell/portfolio-hq` CLAUDE.md.

## Netlify

- Project `rigme` (site ID `a0398676-ed59-49d6-afe9-05f864bcd312`), linked to this repo: a push to `main` builds and deploys. Pull requests get deploy previews.
- Build `npm run build`, publish `dist`, functions in `netlify/functions` (esbuild).
- Last deploy: see the bottom of this file.

## The fishing game (added 2026-12-09, Dave's request)

- Entry: `src/pages/play/index.astro` loads `src/game/main.js`. Pure canvas and DOM, no framework.
- `src/data/lakes.js`: the ten lakes. Every published fact carries a source key from `SOURCES`; the lake pages print the sources. Do not add a number without a source.
- `src/game/data/species.js` (fish behaviour), `tackle.js` (rigs, baits, rods, lines, leaders, gear). Rig ids match `/rigs/<slug>/` pages; kit ids match `/kits/<slug>/`.
- `src/game/core/`: `lake.js` (grid, structure, A* boating), `conditions.js` (sun, season, water temperature, live weather from Open-Meteo), `fishsim.js` (habitat, bites, hookset, fight), `coach.js` (the teaching text), `store.js` (save in localStorage, this browser only), `alerts.js` (sounds, vibration, notifications via `/game-sw.js`), `api.js`.
- `src/game/ui/`: map, sonar and flasher, underwater view, trailer launch, panels.
- Lake maps: `public/game/lakes/<slug>.json` + `.png`, built by `tools/lakes/` (see its README). Shorelines, launches and names are OpenStreetMap (ODbL, credited in the game and on the lake pages). Depths are modelled, never presented as a chart.
- Leaderboards: `netlify/functions/leaderboard.mjs` + `netlify/lib/leaderboard-core.mjs` (kept outside `functions/` so Netlify does not publish it as its own endpoint), Netlify Blobs. Production writes the `leaderboards` store; previews and branch deploys write `leaderboards-preview`. Server checks: species must live in that lake, weight at most the species cap, length within 15% of the standard length for the weight, 12 s between posts and 150 a day per player, name filter. Client-side game, so a determined cheat can still post a plausible fish.
- Test hook: `/play/?test=1` exposes `window.__rig` (boat, sessions, `best(species)`, `setCourse`, `startFishing`) for browser tests. Harmless in production.
- Decisions: free, no accounts, coins are in-game only (no real money anywhere); the ice kit is free so December players can fish iced lakes; bite alerts work while the tab is open (true background push would need VAPID keys and a scheduled function, which is a Netlify setting and needs Dave's OK).

## Checks before a deploy

`npm run build`, then from portfolio-hq: `python3 tools/check_html_attrs.py <repo>/dist` and the drift check. Load `/play/`, pick a lake, launch, drive, fish; no console errors at 375 and 1280 px.

## Deploy log

- 2026-12-09: deploy `6b19a6b12c7b5fc03001bdb2` from `8ae46a1` (PR #1, merged on Dave's yes in chat): fishing game at /play/, ten lake guides at /lakes/, new home page. Live check: /, /play/, /lakes/, lake pages, sitemap (90 URLs), /api/leaderboard 200; game played at 375 and 1280 px with no errors.
- 2026-12-09: deploy `6b19ae10ae933ac7e3d26bbb` from `ee1fe21` (PR #2, Dave asked in chat to build the game into the menu and the rest of the site): "Play free" highlighted in the header; game screenshot in the home hero; share image `/img/og-game.jpg` on / and /play/; "In the game" tag on rig cards; game lakes on region pages; "Practise it first" note on kit pages; lake pages and the guides directory link each other; About section on the game; 404 links the game; `.two-col` no longer widens on narrow screens; depth copy now "modelled, not surveyed" everywhere (lake pages, game help, map data); leaderboard helper moved to `netlify/lib/` (the stray `/.netlify/functions/leaderboard-core` endpoint is gone). Checked by three independent checker rounds; live check of every changed page, /api/leaderboard 200, game played at 375 and 1280 px, drift check OK.
- 2026-12-12: deploy `6b1d64dffe9756f28cc9c7fa` from `be127da` (PR #3, Dave asked by voice to flesh out lake guides, hooks and lures, and render the knots with Higgsfield): 12 lake guides for lakes with search volume (Erie, Ontario, Huron, Michigan, Rice, Nipissing, Scugog, Kootenay, Kentucky, Travis, George, Winnebago) through `src/data/guide-lakes/*.json` and `GuideLake.astro`, each fact numbered to an official or reference source, each linking the nearest game lake; Hooks & Lures section at /tackle/ (9 hooks, 14 lures, `src/data/tackle.js`) in the main nav; Higgsfield illustrations for all 10 knots and 23 tackle items in `public/img/knots/` and `public/img/tackle/` (about 35 credits). Two independent fact-check rounds on the tackle copy; preview checked at 500 and 1280 px; live check of the sitemap (new URLs present), a lake guide and the lures index. Affiliate links untouched. The redesign is a separate PR waiting on Dave.
- 2026-12-14: redesign live (PR #4, paper, mist, navy and mustard look, EB Garamond and Jost), deploy 6b202dc691c73e2165a1daf0 from 289c1ad. Dave's yes on Dec 14.
- 2026-12-15: push of `999e25c` to main (ChatGPT cross-review fixes, each checked against the regulator's current page): new "Rules to know" list on lake pages and guides (`rules` arrays with source keys); Nipissing closed season per FMZ 11; Okanagan and Lac-Saint-Jean no live-minnow bait (BC synopsis, Quebec zone 28); Kootenay sturgeon closed and burbot catch and release (Region 4); Mille Lacs 2-walleye winter limit (DNR Nov 23 2026); Lake Fork 12 of TPWD's top 20, crappie winter must-keep; Erie Ohio perch limits; Rice Lake Serpent Mounds closed; Florida bass name; tackle wording; home kits heading; kit price note; anchor scroll offset; NYSDEC ice-fishing link. Built by Netlify (no local node_modules; data files validated with node). Live check: /lakes/lake-nipissing/ and /lakes/okanagan-lake/ show the new text.
- 2026-12-15: added /llms.txt (deploy `6b21d9cd956ac3f31eba1778` from `68efc44`).
