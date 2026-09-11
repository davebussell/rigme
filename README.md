# rigme.com

Static Astro site: fishing rig diagrams, species/region guides, affiliate rig kits and a guides & charters directory. Hosted on Netlify.

## Deploy (Netlify)

DNS for rigme.com is already on Netlify (`dns1`–`dns4.p09.nsone.net`).

```bash
npm install
npm run build
npx netlify-cli deploy --prod --dir dist
```

First run will prompt to create/link a project — create a new one named `rigme`
under Team GSD. After the first deploy, attach the custom domain:
Netlify → the project → Domain management → Add domain → `rigme.com`.
The A/ALIAS records and SSL are created automatically in the existing DNS zone.

Subsequent deploys are just `npm run build && npx netlify-cli deploy --prod --dir dist`.

`netlify.toml` sets the build command, publish directory, Node 22 and a
www → apex redirect, so a Git-connected build would work the same way.

## Local

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # -> dist/
```

## Where things live

- `src/data/rigs/*.js` — one object per rig (content + declarative `diagram.chain`). Add a rig here and it gets a page, a card, sitemap entry and species/kit links automatically.
- `src/lib/diagram.js` — renders `diagram.chain` to SVG. Elements: mainline, leader, wire, knot, stop, bead, swivel, snap, clip, bullet, egg, split, bell, pyramid, bank, dropshot, walking, nosnagg, float (slip/fixed/pencil), hook (j/circle/treble + bait), jig, crank, spoon, spinner, fly, blade, beads, branch, threeway, dropper, bouncer, harness, text, gap.
- `src/data/species.js`, `regions.js`, `kits.js`, `knots.js`, `directory.js` — everything else.
- `src/pages/` — Astro routes; `sitemap.xml.js` builds the sitemap.
- `netlify.toml` — build config, headers and the www redirect.

## Directory

Listings in `src/data/directory.js` were compiled from operators' public websites (Sept 2026) and are unverified. Set `verified: true` after confirming with an operator. Listing requests come to hello@rigme.com (set up that mailbox).
