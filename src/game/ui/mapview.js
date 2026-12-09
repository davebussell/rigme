// Lake chart: depth shading, contours, shoreline, labels, launches, boat and course.
import { fitCanvas } from './dom.js';

const STOPS = [[0, [214, 236, 241]], [0.18, [168, 214, 228]], [0.4, [104, 170, 199]], [0.65, [44, 110, 146]], [1, [13, 52, 80]]];
function depthColor(t) {
  for (let i = 1; i < STOPS.length; i++) {
    if (t <= STOPS[i][0]) {
      const [t0, a] = STOPS[i - 1], [t1, b] = STOPS[i], f = (t - t0) / (t1 - t0);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    }
  }
  return STOPS[STOPS.length - 1][1];
}
const LAND = '#e6dcc0', SHORE = '#6f6a55';

export class MapView {
  constructor(canvas, lake, { onTap, onPan } = {}) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.lake = lake; this.onTap = onTap; this.onPan = onPan;
    this.follow = true; this.ptrs = new Map(); this.trail = [];
    this.buildBase(); this.buildPaths();
    this.fitDone = false;
    this.bind();
  }
  buildBase() {
    const L = this.lake, img = new ImageData(L.w, L.h), d = img.data;
    for (let i = 0; i < L.w * L.h; i++) {
      const o = i * 4;
      if (L.bot[i] === 255) { d[o + 3] = 0; continue; }
      let [r, g, b] = depthColor(Math.sqrt(L.depth[i] / L.maxFt));
      const bt = L.bot[i];
      if (bt === 3) { r = r * 0.62 + 120 * 0.38; g = g * 0.62 + 168 * 0.38; b = b * 0.62 + 110 * 0.38; }
      else if (bt === 4) { r = r * 0.62 + 112 * 0.38; g = g * 0.62 + 120 * 0.38; b = b * 0.62 + 78 * 0.38; }
      else if (bt === 5) { r = r * 0.5 + 160 * 0.5; g = g * 0.5 + 190 * 0.5; b = b * 0.5 + 110 * 0.5; }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    this.base = document.createElement('canvas'); this.base.width = L.w; this.base.height = L.h;
    this.base.getContext('2d').putImageData(img, 0, 0);
  }
  buildPaths() {
    const L = this.lake, k = L.cell;
    this.water = new Path2D();
    for (const r of L.shore) {
      this.water.moveTo(r[0] * k, r[1] * k);
      for (let i = 2; i < r.length; i += 2) this.water.lineTo(r[i] * k, r[i + 1] * k);
      this.water.closePath();
    }
    const levels = [...new Set(L.contours.map((c) => c.ft))].sort((a, b) => a - b);
    const majorEvery = levels.length > 7 ? 2 : 1;
    this.contours = levels.map((ft, i) => {
      const p = new Path2D(); const lab = [];
      for (const c of L.contours) if (c.ft === ft) {
        const q = c.p; p.moveTo(q[0] * k, q[1] * k);
        for (let j = 2; j < q.length; j += 2) p.lineTo(q[j] * k, q[j + 1] * k);
        if (q.length > 60) { const m = Math.floor(q.length / 4) * 2; lab.push([q[m] * k, q[m + 1] * k]); }
      }
      return { ft, p, major: i % majorEvery === majorEvery - 1, lab };
    });
  }
  fit() {
    const { w, h } = fitCanvas(this.c); this.cw = w; this.ch = h;
    const L = this.lake;
    this.s = Math.min(w / L.Wm, h / L.Hm) * 0.96; this.cx = L.Wm / 2; this.cy = L.Hm / 2;
    this.minS = this.s * 0.8; this.maxS = Math.max(this.s * 60, 0.35 * (window.devicePixelRatio || 1));
    this.fitDone = true;
  }
  zoomTo(x, y, s) { this.cx = x; this.cy = y; this.s = Math.min(this.maxS, Math.max(this.minS, s)); }
  zoom(f, px, py) {
    const [wx, wy] = this.toWorld(px ?? this.cw / 2, py ?? this.ch / 2);
    const s2 = Math.min(this.maxS, Math.max(this.minS, this.s * f));
    this.cx = wx - ((px ?? this.cw / 2) - this.cw / 2) / s2; this.cy = wy - ((py ?? this.ch / 2) - this.ch / 2) / s2; this.s = s2;
  }
  toWorld(px, py) { return [(px - this.cw / 2) / this.s + this.cx, (py - this.ch / 2) / this.s + this.cy]; }
  toScreen(x, y) { return [(x - this.cx) * this.s + this.cw / 2, (y - this.cy) * this.s + this.ch / 2]; }
  bind() {
    const c = this.c, dpr = () => this.cw / c.getBoundingClientRect().width;
    let start = null, moved = false, pinch = null;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId); this.ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (this.ptrs.size === 1) { start = [e.offsetX, e.offsetY, this.cx, this.cy]; moved = false; }
      if (this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: this.s }; moved = true; }
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.ptrs.has(e.pointerId)) return;
      this.ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
      const k = dpr();
      if (this.ptrs.size === 2 && pinch) {
        const [a, b] = [...this.ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        this.zoom((pinch.s * d / pinch.d) / this.s, (a[0] + b[0]) / 2 * k, (a[1] + b[1]) / 2 * k);
        this.follow = false; return;
      }
      if (start) {
        const dx = (e.offsetX - start[0]) * k, dy = (e.offsetY - start[1]) * k;
        if (Math.hypot(dx, dy) > 7 * k) moved = true;
        if (moved) { this.cx = start[2] - dx / this.s; this.cy = start[3] - dy / this.s; this.follow = false; this.onPan && this.onPan(); }
      }
    });
    const up = (e) => {
      const had = this.ptrs.has(e.pointerId); this.ptrs.delete(e.pointerId);
      if (this.ptrs.size < 2) pinch = null;
      if (had && !moved && start && this.ptrs.size === 0) { const k = dpr(); const [wx, wy] = this.toWorld(e.offsetX * k, e.offsetY * k); this.onTap && this.onTap(wx, wy); }
      if (this.ptrs.size === 0) start = null;
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); const k = dpr(); this.zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX * k, e.offsetY * k); this.follow = false; }, { passive: false });
  }
  draw(st) {
    const { w, h, dpr } = fitCanvas(this.c);
    if (!this.fitDone || w !== this.cw || h !== this.ch) { const keep = this.fitDone; const [cx, cy, s] = [this.cx, this.cy, this.s]; this.fit(); if (keep) { this.cx = cx; this.cy = cy; this.s = Math.max(this.minS, s); } }
    const ctx = this.ctx, L = this.lake;
    if (this.follow && st.boat) { this.cx += (st.boat.x - this.cx) * 0.12; this.cy += (st.boat.y - this.cy) * 0.12; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = LAND; ctx.fillRect(0, 0, w, h);
    ctx.setTransform(this.s, 0, 0, this.s, w / 2 - this.cx * this.s, h / 2 - this.cy * this.s);
    ctx.save();
    ctx.clip(this.water, 'evenodd');
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.base, 0, 0, L.Wm, L.Hm);
    const px = 1 / this.s;
    const zoomed = this.s * L.Wm / w;
    for (const c of this.contours) {
      if (!c.major && zoomed < 1.6) continue;
      ctx.lineWidth = (c.major ? 1.1 : 0.7) * dpr * px;
      ctx.strokeStyle = c.major ? 'rgba(10,45,65,0.42)' : 'rgba(10,45,65,0.24)';
      ctx.stroke(c.p);
    }
    if (st.scan) { for (const m of st.scan) { ctx.fillStyle = m.c; ctx.beginPath(); ctx.arc(m.x, m.y, 2.2 * dpr * px, 0, 6.3); ctx.fill(); } }
    ctx.restore();
    ctx.lineWidth = 1.3 * dpr * px; ctx.strokeStyle = SHORE; ctx.stroke(this.water);
    // trail
    if (this.trail.length > 1) {
      ctx.beginPath(); ctx.moveTo(this.trail[0][0], this.trail[0][1]);
      for (const p of this.trail) ctx.lineTo(p[0], p[1]);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5 * dpr * px; ctx.stroke();
    }
    // course
    if (st.path && st.path.length > 1) {
      ctx.setLineDash([6 * dpr * px, 5 * dpr * px]);
      ctx.beginPath(); ctx.moveTo(st.boat.x, st.boat.y);
      for (const p of st.path) ctx.lineTo(p[0], p[1]);
      ctx.strokeStyle = '#e0642a'; ctx.lineWidth = 2 * dpr * px; ctx.stroke(); ctx.setLineDash([]);
      const e = st.path[st.path.length - 1];
      ctx.beginPath(); ctx.arc(e[0], e[1], 6 * dpr * px, 0, 6.3); ctx.strokeStyle = '#e0642a'; ctx.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // contour labels
    if (zoomed > 3) {
      ctx.font = `${10 * dpr}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const c of this.contours) for (const [x, y] of c.lab) {
        const [sx, sy] = this.toScreen(x, y); if (sx < 0 || sy < 0 || sx > w || sy > h) continue;
        const t = String(c.ft); const tw = ctx.measureText(t).width + 6 * dpr;
        ctx.fillStyle = 'rgba(214,236,241,0.85)'; ctx.fillRect(sx - tw / 2, sy - 7 * dpr, tw, 14 * dpr);
        ctx.fillStyle = '#123f57'; ctx.fillText(t, sx, sy);
      }
    }
    // labels
    if (zoomed > 1.3) {
      ctx.font = `italic ${11 * dpr}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center';
      for (const lb of L.labels) {
        const [sx, sy] = this.toScreen(lb.x * L.cell, lb.y * L.cell);
        if (sx < 0 || sy < 0 || sx > w || sy > h) continue;
        ctx.fillStyle = lb.kind === 'island' || lb.kind === 'islet' ? '#4d4a3a' : '#1d5a78';
        ctx.fillText(lb.name, sx, sy);
      }
    }
    // launches
    ctx.font = `600 ${11 * dpr}px Inter, system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const l of L.launches) {
      const [sx, sy] = this.toScreen((l.x + 0.5) * L.cell, (l.y + 0.5) * L.cell);
      ctx.fillStyle = '#0f4c5c'; ctx.beginPath(); ctx.arc(sx, sy, 5 * dpr, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(sx - 1.5 * dpr, sy - 3 * dpr, 3 * dpr, 6 * dpr);
      if (zoomed > 2) { ctx.fillStyle = 'rgba(230,220,192,0.9)'; const tw = ctx.measureText(l.name).width; ctx.fillRect(sx + 7 * dpr, sy - 8 * dpr, tw + 6 * dpr, 16 * dpr); ctx.fillStyle = '#0f4c5c'; ctx.fillText(l.name, sx + 10 * dpr, sy); }
    }
    // waypoints
    for (const wp of st.waypoints || []) {
      const [sx, sy] = this.toScreen(wp.x, wp.y);
      ctx.fillStyle = '#d6402e'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.arc(sx, sy - 9 * dpr, 5 * dpr, 2.4, 0.74, false); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy - 9 * dpr, 2 * dpr, 0, 6.3); ctx.fill();
    }
    // tapped point
    if (st.probe) {
      const [sx, sy] = this.toScreen(st.probe.x, st.probe.y);
      ctx.strokeStyle = '#0f4c5c'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(sx, sy, 7 * dpr, 0, 6.3); ctx.stroke();
    }
    // boat
    if (st.boat) {
      const [sx, sy] = this.toScreen(st.boat.x, st.boat.y);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(st.boat.hdg);
      const k = 1.15 * dpr;
      if (st.boat.speed > 0.2) { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.moveTo(-8 * k, -4 * k); ctx.lineTo(-22 * k, -9 * k); ctx.moveTo(-8 * k, 4 * k); ctx.lineTo(-22 * k, 9 * k); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(11 * k, 0); ctx.quadraticCurveTo(4 * k, -6 * k, -8 * k, -5 * k); ctx.lineTo(-8 * k, 5 * k); ctx.quadraticCurveTo(4 * k, 6 * k, 11 * k, 0); ctx.closePath();
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2 * dpr; ctx.strokeStyle = '#e0642a'; ctx.stroke();
      ctx.restore();
      if (st.boat.anchored) { ctx.fillStyle = '#0f4c5c'; ctx.font = `700 ${11 * dpr}px Inter`; ctx.textAlign = 'center'; ctx.fillText(st.boat.ice ? 'hole' : 'anchored', sx, sy + 17 * dpr); }
    }
    // scale bar
    const target = 120 * dpr / this.s; const nice = [50, 100, 200, 500, 1000, 2000, 5000, 10000].find((v) => v >= target) || 10000;
    const bw = nice * this.s;
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(10 * dpr, h - 26 * dpr, bw + 12 * dpr, 18 * dpr);
    ctx.fillStyle = '#16232b'; ctx.fillRect(16 * dpr, h - 14 * dpr, bw, 2 * dpr);
    ctx.font = `${10 * dpr}px Inter`; ctx.textAlign = 'left'; ctx.fillText(nice >= 1000 ? `${nice / 1000} km` : `${nice} m`, 16 * dpr, h - 20 * dpr);
  }
}
