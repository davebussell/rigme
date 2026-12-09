// A playable lake: modelled depth grid + bottom types + vector shoreline.
// Coordinates are metres from the top-left of the play area (x east, y south).

export const BOTTOM = ['mud', 'sand', 'rock', 'weeds', 'timber', 'reeds', 'gravel'];
export const BOTTOM_LABEL = { mud: 'Soft bottom: mud', sand: 'Sand', rock: 'Hard bottom: rock', weeds: 'Weeds', timber: 'Standing timber', reeds: 'Reeds and grass', gravel: 'Hard bottom: gravel', land: 'Land' };
const M2FT = 3.28084;

async function loadPixels(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('map image ' + res.status);
  const blob = await res.blob();
  let bmp;
  try { bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
  catch (e) { bmp = await createImageBitmap(blob); }
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  return ctx.getImageData(0, 0, bmp.width, bmp.height).data;
}

export class Lake {
  static async load(slug) {
    const [meta, px] = await Promise.all([
      fetch(`/game/lakes/${slug}.json`).then((r) => { if (!r.ok) throw new Error('lake ' + r.status); return r.json(); }),
      loadPixels(`/game/lakes/${slug}.png`),
    ]);
    return new Lake(meta, px);
  }

  constructor(meta, px) {
    Object.assign(this, meta);
    const n = this.w * this.h;
    this.depth = new Float32Array(n); // feet, 0 on land
    this.bot = new Uint8Array(n); // 255 land
    for (let i = 0; i < n; i++) {
      const v = px[i * 4], b = px[i * 4 + 1];
      if (v === 0) { this.depth[i] = 0; this.bot[i] = 255; }
      else { const u = (v - 1) / 253; this.depth[i] = Math.max(0.6, this.maxD * u * u * M2FT); this.bot[i] = b; }
    }
    this.maxFt = this.maxD * M2FT;
    this.Wm = this.w * this.cell; this.Hm = this.h * this.cell;
    this._derive();
  }

  _derive() {
    const { w, h, depth, bot, cell } = this;
    const n = w * h;
    // slope (ft of depth per ft of distance)
    this.slope = new Float32Array(n);
    const cf = cell * M2FT;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (bot[i] === 255) continue;
      const dx = (depth[i + 1] - depth[i - 1]) / (2 * cf);
      const dy = (depth[i + w] - depth[i - w]) / (2 * cf);
      this.slope[i] = Math.hypot(dx, dy);
    }
    // neighbourhood mean depth (about 300 m) via integral image, water cells only
    const r = Math.max(2, Math.round(300 / cell));
    const S = new Float64Array((w + 1) * (h + 1)), C = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let rs = 0, rc = 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (bot[i] !== 255) { rs += depth[i]; rc++; }
        S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + rs;
        C[(y + 1) * (w + 1) + x + 1] = C[y * (w + 1) + x + 1] + rc;
      }
    }
    this.relief = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (bot[i] === 255) continue;
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      const s = S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0];
      const c = C[y1 * (w + 1) + x1] - C[y0 * (w + 1) + x1] - C[y1 * (w + 1) + x0] + C[y0 * (w + 1) + x0];
      this.relief[i] = depth[i] - s / Math.max(1, c); // negative: shallower than surroundings (hump/flat top)
    }
    // weed edge: within 2 cells of weeds/reeds/timber cover but not in it
    this.edge = new Uint8Array(n);
    const cover = (b) => b === 3 || b === 5 || b === 4;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (bot[i] === 255 || cover(bot[i])) continue;
      let near = 0;
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && cover(bot[yy * w + xx])) { near = 1; break; }
      }
      this.edge[i] = near;
    }
    // distance to shore in cells (approx, 2-pass chamfer) for nav and coaching
    const D = new Float32Array(n).fill(1e9);
    for (let i = 0; i < n; i++) if (bot[i] === 255) D[i] = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; let v = D[i];
      if (x > 0) v = Math.min(v, D[i - 1] + 1); if (y > 0) v = Math.min(v, D[i - w] + 1);
      if (x > 0 && y > 0) v = Math.min(v, D[i - w - 1] + 1.414); if (x < w - 1 && y > 0) v = Math.min(v, D[i - w + 1] + 1.414);
      D[i] = v;
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x; let v = D[i];
      if (x < w - 1) v = Math.min(v, D[i + 1] + 1); if (y < h - 1) v = Math.min(v, D[i + w] + 1);
      if (x < w - 1 && y < h - 1) v = Math.min(v, D[i + w + 1] + 1.414); if (x > 0 && y < h - 1) v = Math.min(v, D[i + w - 1] + 1.414);
      D[i] = v;
    }
    this.shoreDist = D;
    // lake centre (mean of water cells) for wind exposure
    let sx = 0, sy = 0, c = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (bot[y * w + x] !== 255) { sx += x; sy += y; c++; }
    this.cx = (sx / c) * cell; this.cy = (sy / c) * cell;
  }

  idx(x, y) {
    const gx = Math.floor(x / this.cell), gy = Math.floor(y / this.cell);
    if (gx < 0 || gy < 0 || gx >= this.w || gy >= this.h) return -1;
    return gy * this.w + gx;
  }
  isWater(x, y) { const i = this.idx(x, y); return i >= 0 && this.bot[i] !== 255; }
  depthAt(x, y) {
    const gx = x / this.cell - 0.5, gy = y / this.cell - 0.5;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const g = (xx, yy) => (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) ? 0 : this.depth[yy * this.w + xx];
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
  }
  bottomAt(x, y) { const i = this.idx(x, y); return i < 0 || this.bot[i] === 255 ? 'land' : BOTTOM[this.bot[i]] || 'mud'; }

  // Structure description at a point, used by fish and the coach.
  features(x, y) {
    const i = this.idx(x, y);
    if (i < 0 || this.bot[i] === 255) return null;
    const d = this.depthAt(x, y);
    let s = 0;
    const gx = Math.floor(x / this.cell), gy = Math.floor(y / this.cell);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = gx + dx, yy = gy + dy;
      if (xx >= 0 && yy >= 0 && xx < this.w && yy < this.h) s = Math.max(s, this.slope[yy * this.w + xx]);
    }
    const rel = this.relief[i];
    const bottom = BOTTOM[this.bot[i]] || 'mud';
    const drop = Math.min(1, s / 0.06);
    const hump = Math.min(1, Math.max(0, -rel / (0.15 * d + 3)));
    const hole = Math.min(1, Math.max(0, rel / (0.15 * d + 3)));
    const edge = this.edge[i] ? 1 : 0;
    const shoreM = this.shoreDist[i] * this.cell;
    const flat = s < 0.012 ? 1 : 0;
    return { depth: d, bottom, slope: s, drop, hump, hole, edge, shoreM, flat, relief: rel };
  }

  describe(f) {
    if (!f) return 'Land';
    const bits = [];
    if (f.hump > 0.5) bits.push('on top of a hump');
    else if (f.drop > 0.6) bits.push('on a drop-off');
    else if (f.hole > 0.5) bits.push('in a basin hole');
    else if (f.flat) bits.push('on a flat');
    if (f.edge) bits.push('beside a weed edge');
    return bits.join(', ');
  }

  // Wind exposure: 1 on the downwind side of the lake, 0 upwind.
  downwind(x, y, windFromDeg) {
    const to = (windFromDeg + 180) * Math.PI / 180;
    const vx = Math.sin(to), vy = -Math.cos(to);
    const dx = x - this.cx, dy = y - this.cy;
    const L = Math.hypot(this.Wm, this.Hm) / 2;
    return Math.max(0, Math.min(1, 0.5 + (dx * vx + dy * vy) / L));
  }

  // A* over the grid (8-way), avoiding water shallower than minFt. Returns metre waypoints.
  path(ax, ay, bx, by, minFt = 2) {
    const { w, h, cell } = this;
    const ok = (i) => this.bot[i] !== 255 && this.depth[i] >= minFt;
    const sx = Math.floor(ax / cell), sy = Math.floor(ay / cell);
    let tx = Math.floor(bx / cell), ty = Math.floor(by / cell);
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return null;
    if (!ok(ty * w + tx)) {
      // nearest navigable cell to target
      let best = null;
      for (let r = 1; r < 40 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = tx + dx, yy = ty + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && ok(yy * w + xx)) { const d2 = dx * dx + dy * dy; if (!best || d2 < best[0]) best = [d2, xx, yy]; }
      }
      if (!best) return null;
      tx = best[1]; ty = best[2];
    }
    const start = sy * w + sx, goal = ty * w + tx;
    const g = new Float32Array(w * h).fill(Infinity), came = new Int32Array(w * h).fill(-1);
    const open = new Heap();
    g[start] = 0; open.push(start, 0);
    const hfn = (i) => Math.hypot((i % w) - tx, Math.floor(i / w) - ty);
    const N = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let found = false, iter = 0;
    const closed = new Uint8Array(w * h);
    while (open.size && iter++ < 3000000) {
      const cur = open.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goal) { found = true; break; }
      const cx = cur % w, cy = (cur / w) | 0;
      for (const [dx, dy, c] of N) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (!ok(ni) && ni !== start) continue;
        const ng = g[cur] + c + (this.depth[ni] < minFt * 2 ? 0.6 : 0);
        if (ng < g[ni]) { g[ni] = ng; came[ni] = cur; open.push(ni, ng + hfn(ni)); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let c = goal; c !== -1; c = came[c]) cells.push(c);
    cells.reverse();
    // string-pull smoothing by line of sight
    const pts = cells.map((c) => [((c % w) + 0.5) * cell, (((c / w) | 0) + 0.5) * cell]);
    const out = [[ax, ay]];
    let k = 0;
    while (k < pts.length - 1) {
      let j = pts.length - 1;
      const [px, py] = out[out.length - 1];
      while (j > k + 1 && !this.clear(px, py, pts[j][0], pts[j][1], minFt)) j--;
      out.push(pts[j]); k = j;
    }
    if (this.clear(out[out.length - 1][0], out[out.length - 1][1], bx, by, minFt) && this.isWater(bx, by)) out.push([bx, by]);
    return out;
  }
  clear(ax, ay, bx, by, minFt) {
    const L = Math.hypot(bx - ax, by - ay), steps = Math.ceil(L / (this.cell * 0.5));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, i = this.idx(ax + (bx - ax) * t, ay + (by - ay) * t);
      if (i < 0 || this.bot[i] === 255 || this.depth[i] < minFt) return false;
    }
    return true;
  }
  toLonLat(x, y) {
    return [this.origin.lon + x / this.origin.kx, this.origin.lat - y / this.origin.ky];
  }
}

class Heap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(k, p) {
    const K = this.k, P = this.p; K.push(k); P.push(p);
    let i = K.length - 1;
    while (i > 0) { const j = (i - 1) >> 1; if (P[j] <= P[i]) break; [K[i], K[j]] = [K[j], K[i]]; [P[i], P[j]] = [P[j], P[i]]; i = j; }
  }
  pop() {
    const K = this.k, P = this.p, top = K[0], lk = K.pop(), lp = P.pop();
    if (K.length) {
      K[0] = lk; P[0] = lp; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < K.length && P[l] < P[m]) m = l;
        if (r < K.length && P[r] < P[m]) m = r;
        if (m === i) break;
        [K[i], K[m]] = [K[m], K[i]]; [P[i], P[m]] = [P[m], P[i]]; i = m;
      }
    }
    return top;
  }
}
