// Fish finder: scrolling 2D sonar, down imaging, and an ice flasher dial.
import { fitCanvas } from './dom.js';

const LUT2D = [[8, 30, 62], [24, 86, 170], [52, 170, 80], [236, 214, 58], [226, 64, 43]];
const LUTDI = [[10, 20, 30], [70, 62, 48], [150, 128, 90], [222, 188, 120], [252, 236, 200]];
function col(lut, v) {
  v = Math.max(0, Math.min(0.999, v)) * (lut.length - 1);
  const i = Math.floor(v), f = v - i, a = lut[i], b = lut[i + 1];
  return `rgb(${a[0] + (b[0] - a[0]) * f | 0},${a[1] + (b[1] - a[1]) * f | 0},${a[2] + (b[2] - a[2]) * f | 0})`;
}
const HARD = { rock: 1, gravel: 0.85, sand: 0.6, timber: 0.55, weeds: 0.45, reeds: 0.45, mud: 0.3 };
const nice = (v) => [10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1200, 1600, 2000].find((n) => n >= v) || 2000;

export class Sonar {
  constructor(canvas) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.cols = []; this.range = 30; this.acc = 0; this.mode = '2d'; this.margin = 30;
    this.arches = [];
    this.flasherSpin = 0;
  }
  reset() { this.cols = []; this.arches = []; this.dirty = true; }
  setMode(m) { if (m !== this.mode) { this.mode = m; this.dirty = true; } }
  // Add an incoming mark (fish passing under while driving) as an arch over n columns.
  arch(z, size) { this.arches.push({ z, size, n: 0, len: 8 + Math.floor(size * 10) }); }
  push(c) {
    const add = [];
    for (const a of this.arches) {
      const t = (a.n / a.len) * 2 - 1; // -1..1
      add.push({ z: a.z + t * t * Math.max(1.2, a.z * 0.08), s: a.size * (1 - 0.35 * Math.abs(t)) });
      a.n++;
    }
    this.arches = this.arches.filter((a) => a.n <= a.len);
    c.marks = (c.marks || []).concat(add);
    this.cols.push(c);
    if (this.cols.length > 1400) this.cols.splice(0, this.cols.length - 1400);
  }
  frame(dt, pxPerSec, mk) {
    const { w, h, dpr } = fitCanvas(this.c);
    const ctx = this.ctx;
    if (this.mode === 'flasher') return this.drawFlasher(dt, mk(), w, h, dpr);
    const m = this.margin * dpr, W = w - m;
    this.acc += dt * pxPerSec * dpr;
    let n = Math.floor(this.acc); this.acc -= n;
    if (n > W) n = W;
    for (let i = 0; i < n; i++) this.push(mk());
    // auto range
    const recent = this.cols.slice(-Math.max(1, Math.floor(W))).reduce((a, c) => Math.max(a, c.d || 0), 5);
    const want = nice(recent * 1.18 + 2);
    if (want !== this.range && (want > this.range || want < this.range * 0.7)) { this.range = want; this.dirty = true; }
    if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.dirty = true; }
    const yOf = (z) => (z / this.range) * h;
    const drawCol = (x, c) => {
      const lut = this.mode === 'di' ? LUTDI : LUT2D;
      ctx.fillStyle = this.mode === 'di' ? '#0a1622' : '#081e3e';
      ctx.fillRect(x, 0, 1, h);
      // surface clutter
      ctx.fillStyle = col(lut, 0.35 + Math.random() * 0.2); ctx.fillRect(x, 0, 1, (2 + Math.random() * 4) * dpr);
      if (c.thermo) { if (Math.random() < 0.35) { ctx.fillStyle = col(lut, 0.22); ctx.fillRect(x, yOf(c.thermo) + (Math.random() - 0.5) * 6 * dpr, 1, 2 * dpr); } }
      if (c.bait != null) { ctx.fillStyle = this.mode === 'di' ? '#fff3d0' : '#dfe8ff'; ctx.fillRect(x, yOf(c.bait) - dpr, 1, 2 * dpr); }
      if (c.cloud) { for (let k = 0; k < 6; k++) { ctx.fillStyle = col(lut, 0.3 + Math.random() * 0.15); ctx.fillRect(x, yOf(c.cloud + (Math.random() - 0.5) * 4), 1, dpr); } }
      for (const mk2 of c.marks || []) {
        const y = yOf(mk2.z), th = (2 + mk2.s * 4) * dpr;
        ctx.fillStyle = col(lut, 0.45 + mk2.s * 0.55); ctx.fillRect(x, y - th / 2, 1, th);
      }
      if (!c.d) return;
      const yb = yOf(c.d), hard = HARD[c.bottom] ?? 0.4;
      if (c.weeds) { ctx.fillStyle = this.mode === 'di' ? 'rgba(190,170,120,0.8)' : 'rgba(80,190,90,0.85)'; const top = yOf(Math.max(0.5, c.d - c.weeds)); ctx.fillRect(x, top, 1, yb - top); }
      if (c.timber) { ctx.fillStyle = col(lut, 0.85); const top = yOf(Math.max(0.5, c.d - c.timber)); ctx.fillRect(x, top, 1, yb - top); }
      const thick = (4 + hard * 10) * dpr;
      const g = ctx.createLinearGradient(0, yb, 0, yb + thick * 3);
      g.addColorStop(0, col(lut, 0.75 + hard * 0.25)); g.addColorStop(0.25, col(lut, 0.55 + hard * 0.3)); g.addColorStop(0.6, col(lut, 0.3)); g.addColorStop(1, this.mode === 'di' ? '#0a1622' : '#081e3e');
      ctx.fillStyle = g; ctx.fillRect(x, yb, 1, thick * 3);
      if (c.bottom === 'rock' && Math.random() < 0.3) { ctx.fillStyle = col(lut, 1); ctx.fillRect(x, yb - 2 * dpr, 1, 3 * dpr); }
    };
    if (this.dirty) {
      this.dirty = false;
      const start = Math.max(0, this.cols.length - Math.floor(W));
      ctx.fillStyle = '#081e3e'; ctx.fillRect(0, 0, w, h);
      for (let i = start, x = W - (this.cols.length - start); i < this.cols.length; i++, x++) drawCol(x, this.cols[i]);
    } else if (n > 0) {
      ctx.drawImage(this.c, n, 0, W - n, h, 0, 0, W - n, h);
      for (let i = 0; i < n; i++) drawCol(W - n + i, this.cols[this.cols.length - n + i]);
    }
    // depth scale margin
    ctx.fillStyle = this.mode === 'di' ? '#0d1a26' : '#0a2547'; ctx.fillRect(W, 0, m, h);
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `${10 * dpr}px Inter, sans-serif`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let k = 1; k <= 4; k++) { const z = this.range * k / 4; const y = Math.min(h - 7 * dpr, yOf(z)); ctx.fillText(String(Math.round(z)), w - 4 * dpr, y); ctx.fillRect(W, yOf(z), 4 * dpr, 1); }
  }
  drawFlasher(dt, c, w, h, dpr) {
    const ctx = this.ctx;
    ctx.fillStyle = '#0b1d2a'; ctx.fillRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.44, cx = w / 2, cy = h / 2;
    const range = nice((c.d || 20) * 1.15 + 2); this.range = range;
    const ang = (z) => -Math.PI / 2 + (z / range) * Math.PI * 2;
    ctx.lineWidth = R * 0.16;
    ctx.strokeStyle = '#122b3c'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.3); ctx.stroke();
    const seg = (z, len, color) => { ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(cx, cy, R, ang(z) - len, ang(z) + len); ctx.stroke(); };
    seg(0.4, 0.06, '#2f8f4a');
    if (c.d) { seg(c.d, 0.05, '#e2402b'); seg(c.d + range * 0.012, 0.035, '#ecd23a'); seg(c.d + range * 0.03, 0.03, '#34aa50'); }
    for (const m of c.marks || []) seg(m.z, 0.015 + m.s * 0.03, m.s > 0.6 ? '#e2402b' : m.s > 0.35 ? '#ecd23a' : '#34aa50');
    if (c.bait != null) seg(c.bait, 0.018, '#dfe8ff');
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = `${10 * dpr}px Inter`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let k = 0; k < 4; k++) { const z = range * k / 4; const a = ang(z); ctx.fillText(String(Math.round(z)), cx + Math.cos(a) * (R + R * 0.2), cy + Math.sin(a) * (R + R * 0.2)); }
    ctx.font = `700 ${18 * dpr}px Inter`; ctx.fillStyle = '#f2b134'; ctx.fillText(`${Math.round(c.d || 0)} ft`, cx, cy);
  }
}
