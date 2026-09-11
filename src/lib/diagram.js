// Declarative fishing-rig diagram renderer.
// A rig is described as an ordered "chain" of elements from the rod (top) down to the terminal end.
// Each element draws itself at the current cursor and advances it. Branch elements
// (threeway, dropper, bouncer, harness) draw sideways sub-chains.

const CX = 100; // main vertical line x
const LABEL_X = 150;
const C = {
  line: '#16232b',
  leader: '#1b6b7f',
  metal: '#7a8b94',
  metalDark: '#435560',
  lead: '#4a4f54',
  lure: '#e0642a',
  float: '#e0642a',
  floatWhite: '#ffffff',
  bait: '#8a5a3c',
  plastic: '#4f6b3a',
  text: '#435560',
  soft: '#dfeef1',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function label(x, y, text, opts = {}) {
  if (!text) return '';
  const size = opts.size || 11;
  const anchor = opts.anchor || 'start';
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${C.text}" font-family="Inter, system-ui, sans-serif" text-anchor="${anchor}" dominant-baseline="middle">${esc(text)}</text>`;
}

// ---- primitive shapes, each centred at (x, y) and returning svg markup ----
const shapes = {
  hook(x, y, s = 1, opts = {}) {
    // J-hook with eye at top; point to the left
    const k = 14 * s;
    const eye = `<circle cx="${x}" cy="${y}" r="${2.4 * s}" fill="none" stroke="${C.metalDark}" stroke-width="${1.6 * s}"/>`;
    const shank = `<path d="M${x} ${y + 2.4 * s} v${k} a${k * 0.55} ${k * 0.55} 0 1 0 ${-k * 1.1} 0 v${-k * 0.35}" fill="none" stroke="${C.metalDark}" stroke-width="${1.8 * s}" stroke-linecap="round"/>`;
    const barb = `<path d="M${x - k * 1.1} ${y + 2.4 * s + k * 0.65} l${3 * s} ${3.5 * s}" stroke="${C.metalDark}" stroke-width="${1.6 * s}" stroke-linecap="round"/>`;
    let bait = '';
    if (opts.bait) bait = shapes.bait(x - k * 0.55, y + 2.4 * s + k * 0.9, opts.bait, s);
    return eye + shank + barb + bait;
  },
  circleHook(x, y, s = 1, opts = {}) {
    const k = 12 * s;
    const eye = `<circle cx="${x}" cy="${y}" r="${2.4 * s}" fill="none" stroke="${C.metalDark}" stroke-width="${1.6 * s}"/>`;
    const body = `<path d="M${x} ${y + 2.4 * s} v${k * 0.5} a${k * 0.6} ${k * 0.6} 0 1 0 ${-k * 1.2} 0 a${k * 0.35} ${k * 0.35} 0 0 1 ${k * 0.5} ${-k * 0.3}" fill="none" stroke="${C.metalDark}" stroke-width="${1.8 * s}" stroke-linecap="round"/>`;
    const bait = opts.bait ? shapes.bait(x - k * 0.6, y + k * 1.1, opts.bait, s) : '';
    return eye + body + bait;
  },
  treble(x, y, s = 1) {
    const k = 10 * s;
    const eye = `<circle cx="${x}" cy="${y}" r="${2.2 * s}" fill="none" stroke="${C.metalDark}" stroke-width="${1.5 * s}"/>`;
    const shank = `<path d="M${x} ${y + 2.2 * s} v${k}" stroke="${C.metalDark}" stroke-width="${1.6 * s}"/>`;
    const b = y + 2.2 * s + k;
    const p = (dx) => `<path d="M${x} ${b} q${dx} ${k * 0.5} ${dx * 0.5} ${k}" fill="none" stroke="${C.metalDark}" stroke-width="${1.5 * s}" stroke-linecap="round"/>`;
    return eye + shank + p(-k * 0.9) + p(k * 0.9) + `<path d="M${x} ${b} v${k * 0.9}" stroke="${C.metalDark}" stroke-width="${1.5 * s}" stroke-linecap="round"/>`;
  },
  bait(x, y, kind, s = 1) {
    switch (kind) {
      case 'worm':
      case 'plastic':
        return `<path d="M${x - 3} ${y - 6} c-9 2 -12 10 -6 14 c6 4 12 8 4 16" fill="none" stroke="${C.plastic}" stroke-width="${4 * s}" stroke-linecap="round"/>`;
      case 'crawler':
        return `<path d="M${x - 2} ${y - 5} c-7 2 -10 9 -5 13 c5 4 10 8 3 14" fill="none" stroke="${C.bait}" stroke-width="${3.4 * s}" stroke-linecap="round"/>`;
      case 'leech':
        return `<path d="M${x - 3} ${y - 3} c-5 3 -5 12 0 15 c4 -3 4 -12 0 -15 z" fill="#2b2b2b"/>`;
      case 'minnow':
        return `<g transform="translate(${x - 4} ${y + 2})"><path d="M0 0 c10 -8 22 -8 28 0 c-6 8 -18 8 -28 0 z" fill="#9db4c0" stroke="#5f7a88" stroke-width="1"/><path d="M28 0 l7 -5 v10 z" fill="#5f7a88"/><circle cx="6" cy="-1.5" r="1.4" fill="#16232b"/></g>`;
      case 'egg':
        return `<circle cx="${x - 2}" cy="${y + 3}" r="${4.5 * s}" fill="#f2a24c" stroke="#d8842a"/><circle cx="${x - 7}" cy="${y + 6}" r="${3.5 * s}" fill="#f2a24c" stroke="#d8842a"/>`;
      case 'cutbait':
        return `<path d="M${x - 8} ${y - 2} l14 -3 l3 12 l-14 4 z" fill="#c98a6a" stroke="#8a5a3c"/>`;
      case 'tube':
        return `<path d="M${x - 5} ${y - 6} h9 v14 l-2 6 l-2 -5 l-2 5 l-2 -5 l-2 5 l-1 -6 z" fill="${C.plastic}"/>`;
      case 'grub':
        return `<path d="M${x - 5} ${y - 5} h8 v10 c0 6 -8 10 -12 12 c6 -6 3 -12 4 -22 z" fill="${C.plastic}"/>`;
      case 'craw':
        return `<path d="M${x - 5} ${y - 4} h8 v12 h-8 z M${x - 3} ${y - 4} l-4 -8 M${x + 1} ${y - 4} l4 -8" fill="#8a3b2a" stroke="#8a3b2a" stroke-width="2.4" stroke-linecap="round"/>`;
      default:
        return '';
    }
  },
  bead(x, y, s = 1, color = '#e0642a') {
    return `<circle cx="${x}" cy="${y}" r="${4 * s}" fill="${color}" stroke="#a5461a" stroke-width="1"/>`;
  },
  stop(x, y) {
    return `<rect x="${x - 3}" y="${y - 5}" width="6" height="10" rx="2" fill="#f2c94c" stroke="#b08a1e"/>`;
  },
  swivel(x, y, s = 1) {
    return `<g stroke="${C.metalDark}" stroke-width="${1.6 * s}" fill="none">
      <circle cx="${x}" cy="${y - 9 * s}" r="${3.2 * s}"/>
      <rect x="${x - 3.5 * s}" y="${y - 5.5 * s}" width="${7 * s}" height="${11 * s}" rx="${3 * s}" fill="${C.metal}" stroke="none"/>
      <circle cx="${x}" cy="${y + 9 * s}" r="${3.2 * s}"/>
    </g>`;
  },
  snap(x, y, s = 1) {
    return `<path d="M${x} ${y - 6} v10 a4 4 0 0 0 4 4 h1 a4 4 0 0 0 0 -8 h-4" fill="none" stroke="${C.metalDark}" stroke-width="${1.6 * s}" stroke-linecap="round"/>`;
  },
  threeway(x, y) {
    return `<g stroke="${C.metalDark}" stroke-width="1.6" fill="none">
      <circle cx="${x}" cy="${y}" r="5" fill="${C.metal}" stroke="none"/>
      <circle cx="${x}" cy="${y - 9}" r="3.2"/>
      <circle cx="${x + 9}" cy="${y}" r="3.2"/>
      <circle cx="${x}" cy="${y + 9}" r="3.2"/>
    </g>`;
  },
  bullet(x, y, s = 1) {
    return `<path d="M${x} ${y - 9 * s} c${5 * s} 3 ${6 * s} ${12 * s} ${6 * s} ${16 * s} h${-12 * s} c0 ${-4 * s} ${1 * s} ${-13 * s} ${6 * s} ${-16 * s} z" fill="${C.lead}"/>`;
  },
  egg(x, y, s = 1) {
    return `<ellipse cx="${x}" cy="${y}" rx="${6 * s}" ry="${9 * s}" fill="${C.lead}"/><line x1="${x}" y1="${y - 9 * s}" x2="${x}" y2="${y + 9 * s}" stroke="#9aa0a6" stroke-width="1"/>`;
  },
  split(x, y, s = 1) {
    return `<circle cx="${x}" cy="${y}" r="${4.5 * s}" fill="${C.lead}"/><path d="M${x - 4.5 * s} ${y} h${9 * s}" stroke="#9aa0a6" stroke-width="1"/>`;
  },
  bell(x, y, s = 1) {
    return `<path d="M${x} ${y - 10 * s} c${-8 * s} 4 ${-9 * s} ${14 * s} ${-7 * s} ${18 * s} h${14 * s} c${2 * s} ${-4 * s} ${1 * s} ${-14 * s} ${-7 * s} ${-18 * s} z" fill="${C.lead}"/><circle cx="${x}" cy="${y - 11 * s}" r="${2.5 * s}" fill="none" stroke="${C.metalDark}" stroke-width="1.4"/>`;
  },
  pyramid(x, y, s = 1) {
    return `<path d="M${x} ${y - 9 * s} l${9 * s} ${18 * s} h${-18 * s} z" fill="${C.lead}"/><circle cx="${x}" cy="${y - 10 * s}" r="${2.2 * s}" fill="none" stroke="${C.metalDark}" stroke-width="1.4"/>`;
  },
  bank(x, y, s = 1) {
    return `<path d="M${x - 7 * s} ${y - 8 * s} h${14 * s} l${-3 * s} ${18 * s} h${-8 * s} z" fill="${C.lead}"/><circle cx="${x}" cy="${y - 9 * s}" r="${2.2 * s}" fill="none" stroke="${C.metalDark}" stroke-width="1.4"/>`;
  },
  dropshot(x, y, s = 1) {
    return `<path d="M${x} ${y - 8 * s} l${-2 * s} ${3 * s} v${2 * s}" fill="none" stroke="${C.metalDark}" stroke-width="1.4"/><rect x="${x - 4.5 * s}" y="${y - 3 * s}" width="${9 * s}" height="${16 * s}" rx="${4 * s}" fill="${C.lead}"/>`;
  },
  walking(x, y, s = 1) {
    return `<path d="M${x - 3 * s} ${y - 12 * s} l${6 * s} ${4 * s} l${-2 * s} ${20 * s} h${-8 * s} l${-2 * s} ${-20 * s} z" fill="${C.lead}"/>`;
  },
  noSnagg(x, y, s = 1) {
    return `<path d="M${x - 4 * s} ${y - 10 * s} h${8 * s} v${14 * s} a${4 * s} ${4 * s} 0 0 1 ${-8 * s} 0 z" fill="${C.lead}"/><path d="M${x} ${y + 8 * s} v${6 * s}" stroke="${C.metalDark}" stroke-width="1.2"/>`;
  },
  floatSlip(x, y, s = 1) {
    return `<path d="M${x} ${y - 20 * s} l${-6 * s} ${12 * s} v${10 * s} a${6 * s} ${6 * s} 0 0 0 ${12 * s} 0 v${-10 * s} z" fill="${C.floatWhite}" stroke="#a5461a"/><path d="M${x} ${y - 20 * s} l${-6 * s} ${12 * s} h${12 * s} z" fill="${C.float}"/>`;
  },
  floatFixed(x, y, s = 1) {
    return `<circle cx="${x}" cy="${y}" r="${11 * s}" fill="${C.floatWhite}" stroke="#a5461a"/><path d="M${x - 11 * s} ${y} a${11 * s} ${11 * s} 0 0 1 ${22 * s} 0 z" fill="${C.float}"/>`;
  },
  floatPencil(x, y, s = 1) {
    return `<rect x="${x - 3 * s}" y="${y - 22 * s}" width="${6 * s}" height="${44 * s}" rx="${3 * s}" fill="${C.floatWhite}" stroke="#a5461a"/><rect x="${x - 3 * s}" y="${y - 22 * s}" width="${6 * s}" height="${12 * s}" rx="${3 * s}" fill="${C.float}"/>`;
  },
  jig(x, y, s = 1, opts = {}) {
    const head = `<circle cx="${x}" cy="${y}" r="${6 * s}" fill="${C.lure}" stroke="#a5461a"/><circle cx="${x - 2}" cy="${y - 1.5}" r="1.4" fill="#fff"/>`;
    const hook = `<path d="M${x + 4} ${y + 2} v${8 * s} a${6 * s} ${6 * s} 0 0 1 ${-12 * s} 0" fill="none" stroke="${C.metalDark}" stroke-width="1.7" stroke-linecap="round"/>`;
    const body = opts.body === 'hair'
      ? `<path d="M${x + 4} ${y + 2} c 2 10 -1 18 -3 22 M${x + 1} ${y + 4} c 0 10 -3 16 -6 20 M${x + 7} ${y + 4} c 2 8 2 16 0 20" fill="none" stroke="#3a3a3a" stroke-width="1.6" stroke-linecap="round"/>`
      : opts.body === 'none' ? '' : shapes.bait(x + 2, y + 8, opts.body || 'grub', s);
    return head + hook + body;
  },
  crank(x, y, s = 1) {
    return `<g transform="translate(${x} ${y})"><path d="M-6 -12 l6 -2 l6 2 v8 c0 8 -4 14 -6 20 c-2 -6 -6 -12 -6 -20 z" fill="${C.lure}" stroke="#a5461a"/><path d="M0 -14 l-4 -9 h8 z" fill="#c9dfe6" stroke="#5f7a88" stroke-width="0.8"/><circle cx="-3" cy="-7" r="1.5" fill="#16232b"/>${shapes.treble(0, 14, 0.7)}</g>`;
  },
  spoon(x, y, s = 1) {
    return `<g transform="translate(${x} ${y})"><path d="M0 -14 c8 0 9 10 7 20 c-2 8 -12 8 -14 0 c-2 -10 -1 -20 7 -20 z" fill="#d9c25a" stroke="#8f7a1c"/><path d="M-3 -8 c3 4 3 10 0 16" fill="none" stroke="#fff7c2" stroke-width="2"/>${shapes.treble(0, 12, 0.7)}</g>`;
  },
  spinner(x, y, s = 1) {
    return `<g transform="translate(${x} ${y})"><path d="M0 -12 v26" stroke="${C.metalDark}" stroke-width="1.6"/><path d="M2 -10 c10 2 12 14 4 18 c-6 -2 -8 -12 -4 -18 z" fill="#d9c25a" stroke="#8f7a1c"/><circle cx="0" cy="-2" r="2.5" fill="${C.lure}"/><circle cx="0" cy="3" r="2.5" fill="${C.lure}"/><circle cx="0" cy="8" r="2.5" fill="${C.lure}"/>${shapes.treble(0, 16, 0.65)}</g>`;
  },
  fly(x, y, s = 1) {
    return `<g transform="translate(${x} ${y})"><path d="M0 0 v8 a5 5 0 0 1 -9 2" fill="none" stroke="${C.metalDark}" stroke-width="1.5" stroke-linecap="round"/><path d="M0 0 c-8 -4 -14 -3 -18 0 c4 3 10 4 18 0 z" fill="#5b7c8f"/><path d="M-1 1 c-5 3 -6 6 -5 9" stroke="#8a5a3c" stroke-width="2.6" stroke-linecap="round" fill="none"/></g>`;
  },
  blade(x, y, s = 1) {
    return `<path d="M${x + 2} ${y - 10} c10 2 12 14 4 18 c-6 -2 -8 -12 -4 -18 z" fill="#d9c25a" stroke="#8f7a1c"/><path d="M${x} ${y - 10} l2 -2" stroke="${C.metalDark}" stroke-width="1.2"/>`;
  },
  clevis(x, y) {
    return `<path d="M${x - 3} ${y - 4} h6 v8 h-6 z" fill="${C.metal}"/>`;
  },
  wire(x1, y1, x2, y2) {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.metalDark}" stroke-width="2.2" stroke-linecap="round"/>`;
  },
};

function lineSeg(x1, y1, x2, y2, style = 'main') {
  const stroke = style === 'leader' ? C.leader : style === 'wire' ? C.metalDark : C.line;
  const w = style === 'leader' ? 1.4 : style === 'wire' ? 2.2 : 1.8;
  const dash = style === 'leader' ? ' stroke-dasharray="5 3"' : '';
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}"${dash} stroke-linecap="round"/>`;
}

// ---- chain renderer ----
// Renders a chain starting at (x, y) going DOWN. Returns { svg, endY, endX, maxX }.
function renderChain(chain, x, y, ctx) {
  let out = '';
  let cy = y;
  let maxX = x;
  ctx.lastLabelY ??= -100;
  const lbl = (text, dy = 0, xx = x + 26, force = false) => {
    if (!text) return;
    let yy = cy + dy;
    if (yy < ctx.lastLabelY + 13) yy = ctx.lastLabelY + 13;
    ctx.lastLabelY = yy;
    if (ctx.side === 'left' && !force) { out += label(x - 16, yy, text, { anchor: 'end' }); ctx.minX = Math.min(ctx.minX ?? 0, x - 16 - text.length * 6.2); return; }
    out += label(xx, yy, text); maxX = Math.max(maxX, xx + text.length * 6);
  };
  const flipG = (inner, fx) => ctx.flip ? `<g transform="translate(${2 * fx} 0) scale(-1 1)">${inner}</g>` : inner;

  for (const el of chain) {
    const t = el.el;
    const n = el.label;
    switch (t) {
      case 'mainline': {
        const len = el.len ?? 40;
        out += lineSeg(x, cy, x, cy + len, 'main');
        if (n) lbl(n, len / 2);
        cy += len;
        break;
      }
      case 'leader': {
        const len = el.len ?? 50;
        out += lineSeg(x, cy, x, cy + len, 'leader');
        if (n) lbl(n, len / 2);
        cy += len;
        break;
      }
      case 'wire': {
        const len = el.len ?? 40;
        out += lineSeg(x, cy, x, cy + len, 'wire');
        if (n) lbl(n, len / 2);
        cy += len;
        break;
      }
      case 'knot': {
        out += `<circle cx="${x}" cy="${cy}" r="3" fill="${C.line}"/>`;
        lbl(n || 'Knot');
        break;
      }
      case 'stop': out += shapes.stop(x, cy); lbl(n || 'Bobber stop'); cy += 8; break;
      case 'bead': out += shapes.bead(x, cy, 1, el.color); lbl(n || 'Bead'); cy += 6; break;
      case 'swivel': out += lineSeg(x, cy, x, cy + 24); out += shapes.swivel(x, cy + 12); lbl(n || 'Barrel swivel', 12); cy += 24; break;
      case 'snap': out += shapes.snap(x, cy + 2); lbl(n || 'Snap', 6); cy += 12; break;
      case 'clip': out += `<rect x="${x - 4}" y="${cy}" width="8" height="12" rx="2" fill="${C.metal}"/>`; lbl(n || 'Sinker slider', 6); cy += 12; break;
      case 'bullet': out += shapes.bullet(x, cy + 9); lbl(n || 'Bullet weight', 7); cy += 18; break;
      case 'egg': out += shapes.egg(x, cy + 9); lbl(n || 'Egg sinker', 9); cy += 18; break;
      case 'split': out += shapes.split(x, cy + 5); lbl(n || 'Split shot', 5); cy += 10; break;
      case 'bell': out += lineSeg(x, cy, x, cy + 6); out += shapes.bell(x, cy + 16); lbl(n || 'Bell sinker', 14); cy += 26; break;
      case 'pyramid': out += lineSeg(x, cy, x, cy + 6); out += shapes.pyramid(x, cy + 16); lbl(n || 'Pyramid sinker', 14); cy += 26; break;
      case 'bank': out += lineSeg(x, cy, x, cy + 6); out += shapes.bank(x, cy + 16); lbl(n || 'Bank sinker', 14); cy += 26; break;
      case 'dropshot': out += shapes.dropshot(x, cy + 8); lbl(n || 'Drop-shot weight', 10); cy += 24; break;
      case 'walking': out += shapes.walking(x, cy + 12); lbl(n || 'Walking sinker', 10); cy += 24; break;
      case 'nosnagg': out += shapes.noSnagg(x, cy + 10); lbl(n || 'No-Snagg sinker', 8); cy += 24; break;
      case 'float': {
        const shape = el.shape || 'slip';
        if (shape === 'slip') { out += shapes.floatSlip(x, cy + 20); lbl(n || 'Slip float', 18); cy += 40; }
        else if (shape === 'pencil') { out += shapes.floatPencil(x, cy + 22); lbl(n || 'Pencil float', 22); cy += 44; }
        else { out += shapes.floatFixed(x, cy + 11); lbl(n || 'Fixed float', 11); cy += 22; }
        break;
      }
      case 'hook': {
        const kind = el.kind || 'j';
        if (kind === 'circle') out += flipG(shapes.circleHook(x, cy + 2, 1, { bait: el.bait }), x);
        else if (kind === 'treble') out += shapes.treble(x, cy + 2, 1);
        else out += flipG(shapes.hook(x, cy + 2, 1, { bait: el.bait }), x);
        lbl(n || 'Hook', 10);
        cy += 34;
        break;
      }
      case 'jig': out += shapes.jig(x, cy + 6, 1, { body: el.body }); lbl(n || 'Jig', 6); cy += 34; break;
      case 'crank': out += shapes.crank(x, cy + 14); lbl(n || 'Crankbait', 8, x + 22); cy += 40; break;
      case 'spoon': out += shapes.spoon(x, cy + 14); lbl(n || 'Spoon', 8, x + 22); cy += 40; break;
      case 'spinner': out += shapes.spinner(x, cy + 14); lbl(n || 'Inline spinner', 8, x + 22); cy += 40; break;
      case 'fly': out += shapes.fly(x, cy); lbl(n || 'Fly', 4, x + 16); cy += 20; break;
      case 'blade': out += shapes.clevis(x, cy + 6); out += shapes.blade(x, cy + 6); lbl(n || 'Spinner blade on clevis', 6, x + 26); cy += 16; break;
      case 'beads': {
        const num = el.count ?? 4;
        for (let i = 0; i < num; i++) { out += shapes.bead(x, cy + 4 + i * 8, 0.9, i % 2 ? '#f2c94c' : '#e0642a'); }
        lbl(n || `${num} beads`, 4 + (num - 1) * 4);
        cy += num * 8 + 2;
        break;
      }
      case 'branch': {
        // horizontal branch to the right: draws a line then a sub-chain going down from its end
        const len = el.len ?? 60;
        const style = el.style || 'leader';
        out += lineSeg(x, cy, x + len, cy, style);
        if (n) { out += label(x + len / 2, cy - 9, n, { anchor: 'middle' }); }
        const sub = renderChain(el.chain || [], x + len, cy, { ...ctx, flip: true, side: 'right', lastLabelY: ctx.lastLabelY });
        out += sub.svg;
        maxX = Math.max(maxX, sub.maxX, x + len);
        ctx.lastLabelY = Math.max(ctx.lastLabelY, sub.lastLabelY ?? 0);
        if (el.sideAfter) ctx.side = el.sideAfter;
        break;
      }
      case 'threeway': {
        out += lineSeg(x, cy, x, cy + 12);
        out += shapes.threeway(x, cy + 12 + 9);
        out += label(x - 16, cy + 21, n || 'Three-way swivel', { anchor: 'end' }); ctx.minX = Math.min(ctx.minX ?? 0, x - 16 - 120);
        const cyS = cy + 21;
        // right branch
        if (el.right) {
          const len = el.right.len ?? 70;
          out += lineSeg(x + 12, cyS, x + len, cyS, el.right.style || 'leader');
          if (el.right.label) out += label(x + 12 + (len - 12) / 2, cyS - 9, el.right.label, { anchor: 'middle', size: 10 });
          const sub = renderChain(el.right.chain || [], x + len, cyS, { ...ctx, flip: true, side: 'right', lastLabelY: -100 });
          out += sub.svg;
          maxX = Math.max(maxX, sub.maxX, x + len + 40);
        }
        ctx.side = 'left';
        cy = cyS + 12;
        break;
      }
      case 'dropper': {
        // dropper loop with hook out to the right
        out += lineSeg(x, cy, x, cy + 10);
        out += `<path d="M${x} ${cy + 10} c 10 -4 22 -2 30 4 c -8 6 -20 8 -30 4" fill="none" stroke="${C.line}" stroke-width="1.6"/>`;
        out += label(x - 16, cy + 14, n || 'Dropper loop', { anchor: 'end' }); ctx.minX = Math.min(ctx.minX ?? 0, x - 16 - 120);
        const sub = renderChain(el.chain || [{ el: 'hook' }], x + 30, cy + 14, { ...ctx, flip: true, side: 'right', lastLabelY: -100 });
        out += sub.svg;
        maxX = Math.max(maxX, sub.maxX);
        ctx.side = 'left';
        cy += 18;
        break;
      }
      case 'bouncer': {
        // bottom bouncer: vertical wire with weight, arm going right
        out += lineSeg(x, cy, x, cy + 8);
        const top = cy + 8;
        out += shapes.wire(x, top, x, top + 70);
        out += `<ellipse cx="${x}" cy="${top + 45}" rx="6" ry="11" fill="${C.lead}"/>`;
        out += shapes.wire(x, top, x + 30, top + 4);
        out += `<circle cx="${x + 30}" cy="${top + 4}" r="3" fill="none" stroke="${C.metalDark}" stroke-width="1.4"/>`;
        out += label(x - 16, cy + 50, n || 'Bottom bouncer', { anchor: 'end' }); ctx.minX = Math.min(ctx.minX ?? 0, x - 16 - 120);
        const len = el.len ?? 70;
        out += lineSeg(x + 33, top + 4, x + len, top + 4, 'leader');
        if (el.leaderLabel) out += label(x + 33 + (len - 33) / 2, top - 6, el.leaderLabel, { anchor: 'middle', size: 10 });
        const sub = renderChain(el.chain || [], x + len, top + 4, { ...ctx, flip: true, side: 'right', lastLabelY: -100 });
        out += sub.svg;
        maxX = Math.max(maxX, sub.maxX, x + len + 40);
        ctx.side = 'left';
        cy = top + 70;
        break;
      }
      case 'harness': {
        out += lineSeg(x, cy, x, cy + 10); cy += 10;
        out += shapes.clevis(x, cy + 6); out += shapes.blade(x, cy + 6); lbl(n || 'Colorado blade', 6, x + 26); cy += 16;
        const num = el.beads ?? 5;
        for (let i = 0; i < num; i++) { out += shapes.bead(x, cy + 4 + i * 8, 0.9, i % 2 ? '#f2c94c' : '#e0642a'); }
        lbl(`${num} beads`, 4 + (num - 1) * 4); cy += num * 8 + 2;
        out += lineSeg(x, cy, x, cy + 8, 'leader'); cy += 8;
        out += shapes.hook(x, cy + 2, 0.9, { bait: 'crawler' }); lbl('Front hook', 8); cy += 26;
        out += lineSeg(x, cy, x, cy + 10, 'leader'); cy += 10;
        out += shapes.hook(x, cy + 2, 0.9); lbl('Rear hook', 8); cy += 30;
        break;
      }
      case 'text': out += label(el.x ?? x + 26, cy + (el.dy ?? 0), n, { size: el.size || 10 }); break;
      case 'gap': cy += el.len ?? 10; break;
      default: break;
    }
  }
  return { svg: out, endY: cy, maxX, lastLabelY: ctx.lastLabelY };
}

export function renderRigSvg(diagram, opts = {}) {
  const chain = diagram.chain || [];
  const hasLeft = chain.some((e) => ['threeway', 'dropper', 'bouncer'].includes(e.el) || e.sideAfter);
  const x = diagram.x ?? (hasLeft ? 150 : CX);
  const ctx = {};
  const { svg: inner, endY, maxX } = renderChain(chain, x, 16, ctx);
  const shift = ctx.minX !== undefined && ctx.minX < 10 ? 10 - ctx.minX : 0;
  const svg = shift ? `<g transform="translate(${shift} 0)">${inner}</g>` : inner;
  const w = Math.max(320, Math.ceil(maxX + 20 + shift));
  const h = Math.ceil(endY + 20);
  const title = opts.title ? `<title>${esc(opts.title)} diagram</title>` : '';
  const rx = x + shift;
  const rod = `<path d="M${rx - 14} 4 q14 6 28 0" fill="none" stroke="${C.metalDark}" stroke-width="2" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(opts.title || 'Rig')} diagram">${title}<rect width="${w}" height="${h}" fill="${opts.bg || 'transparent'}"/>${rod}${svg}</svg>`;
}
