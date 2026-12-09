// Side view under the boat: water, bottom, cover, your rig and the fish around it.
import { fitCanvas } from './dom.js';
import { drawFish } from './fishart.js';

function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }

export class Underwater {
  constructor(canvas) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.parts = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() }));
    this.t = 0; this.seed = 1; this.splash = 0;
  }
  setSpot(seed) { this.seed = Math.floor(seed) || 1; }
  draw(dt, st) {
    // st: { bottom, bottomType, slope, clarity, period, effLight, ice, session, fight, rigKind, baitId, baitZ, bobber, agents, boatX, retrieveLeft, moving, depthMode }
    this.t += dt;
    const { w, h, dpr } = fitCanvas(this.c);
    const ctx = this.ctx;
    const bottom = st.bottom || 10;
    const want = Math.max(12, Math.min(50, bottom * 1.15 + 3));
    const ppf = Math.min(h / want, w / 30);
    const Hft = h / ppf;
    let top;
    const focus = st.fight ? st.fight.a.z : (st.baitZ ?? bottom * 0.5);
    if (bottom + 3 > Hft) top = Math.max(0, Math.min(bottom + 3 - Hft, focus - Hft * 0.55));
    else top = Math.max(-Hft * 0.45, bottom + 3 - Hft);
    const X = (ft) => w / 2 + ft * ppf, Y = (z) => (z - top) * ppf;
    // water
    const night = st.period === 'night', dim = night ? 0.25 : st.period === 'day' ? 1 : 0.6;
    const murk = Math.max(0, Math.min(1, (6 - st.clarity) / 5));
    const g = ctx.createLinearGradient(0, 0, 0, h);
    const shallow = [Math.round((90 + 40 * murk) * dim), Math.round((165 + 10 * murk) * dim), Math.round((185 - 70 * murk) * dim)];
    const deep = [Math.round((12 + 25 * murk) * dim), Math.round((50 + 25 * murk) * dim), Math.round((70 - 25 * murk) * dim)];
    const f0 = Math.min(1, top / 80), f1 = Math.min(1, (top + Hft) / 80);
    const mix = (f) => `rgb(${shallow.map((v, i) => Math.round(v + (deep[i] - v) * f)).join(',')})`;
    const ySurf = Math.max(0, Y(0));
    g.addColorStop(0, mix(f0)); g.addColorStop(1, mix(f1));
    ctx.fillStyle = g; ctx.fillRect(0, ySurf, w, h - ySurf);
    if (ySurf > 0) {
      const sky = { dawn: ['#f3b58a', '#c9d7e6'], day: ['#9cc8e8', '#e3eef5'], dusk: ['#5a4a7a', '#f2a46b'], night: ['#0c1424', '#23304a'] }[st.period] || ['#9cc8e8', '#e3eef5'];
      const sg = ctx.createLinearGradient(0, 0, 0, ySurf);
      sg.addColorStop(0, st.ice ? '#dfe8ee' : sky[0]); sg.addColorStop(1, st.ice ? '#f4f7f9' : sky[1]);
      ctx.fillStyle = sg; ctx.fillRect(0, 0, w, ySurf);
      // far shore and treeline
      const R2 = rng(this.seed + 99);
      ctx.fillStyle = night ? '#0a1410' : st.ice ? '#5f6f68' : '#2f4a33';
      ctx.beginPath(); ctx.moveTo(0, ySurf);
      for (let x = 0; x <= w; x += 10 * dpr) ctx.lineTo(x, ySurf - (6 + R2() * 16 + Math.sin(x * 0.01 + this.seed) * 6) * dpr);
      ctx.lineTo(w, ySurf); ctx.fill();
      if (st.ice) { ctx.fillStyle = '#f2f6f8'; ctx.fillRect(0, ySurf - 3 * dpr, w, 3 * dpr); }
    }
    // light rays
    if (top < 6 && !night && !st.ice) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, ySurf, w, h - ySurf); ctx.clip();
      ctx.save(); ctx.globalAlpha = 0.07 * dim;
      for (let i = 0; i < 5; i++) {
        const x0 = ((i * 0.23 + this.t * 0.01) % 1.2) * w - w * 0.1;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x0, ySurf); ctx.lineTo(x0 + 40 * dpr, ySurf); ctx.lineTo(x0 + 140 * dpr, h); ctx.lineTo(x0 + 80 * dpr, h); ctx.fill();
      }
      ctx.restore(); ctx.restore();
    }
    // particles
    ctx.fillStyle = `rgba(255,255,255,${0.12 + 0.12 * murk})`;
    for (const p of this.parts) {
      p.y += dt * 0.004 * p.s; p.x += dt * 0.006 * (st.moving ? -6 : 0.3) * p.s;
      if (p.y > 1) p.y = 0; if (p.x < 0) p.x = 1; if (p.x > 1) p.x = 0;
      const py = ySurf + p.y * (h - ySurf); ctx.fillRect(p.x * w, py, 1.4 * dpr * p.s, 1.4 * dpr * p.s);
    }
    // surface / ice
    if (top <= 0) {
      ctx.save(); ctx.translate(0, ySurf);
      if (st.ice) {
        ctx.fillStyle = '#e9f2f5'; ctx.fillRect(0, 0, w, 1.4 * ppf);
        ctx.fillStyle = '#c9dbe2'; ctx.fillRect(0, 1.4 * ppf, w, 0.25 * ppf);
        ctx.fillStyle = mix(0); ctx.fillRect(X(-0.6), 0, 1.2 * ppf, 1.7 * ppf);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (let x = 0; x < w; x += 6 * dpr) ctx.fillRect(x, Math.sin(x * 0.03 + this.t * 2) * 1.5 * dpr + 1 * dpr, 4 * dpr, 1.5 * dpr);
        // boat hull
        const bx = st.boatX != null ? X(st.boatX) : X(-6);
        ctx.fillStyle = '#d9d4c4'; ctx.beginPath(); ctx.moveTo(bx - 9 * ppf, 0); ctx.lineTo(bx + 9 * ppf, 0); ctx.lineTo(bx + 6 * ppf, 1.3 * ppf); ctx.lineTo(bx - 7 * ppf, 1.1 * ppf); ctx.fill();
        if (st.boatX == null || Math.abs(st.boatX) < 40) { ctx.fillStyle = '#20313a'; ctx.fillRect(bx - 0.25 * ppf, 1.1 * ppf, 0.5 * ppf, 0.6 * ppf); }
        ctx.fillStyle = '#d9d4c4'; ctx.fillRect(bx - 8 * ppf, -1.6 * ppf, 16 * ppf, 1.6 * ppf);
      }
      ctx.restore();
    }
    // bottom profile
    const R = rng(this.seed);
    const slope = Math.min(0.6, st.slope || 0) * (this.seed % 2 ? 1 : -1);
    const bz = (ft) => bottom + slope * ft * 0.8 + Math.sin(ft * 0.13 + this.seed) * 0.4;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) { const ft = (x - w / 2) / ppf; ctx.lineTo(x, Y(bz(ft))); }
    ctx.lineTo(w, h); ctx.closePath();
    const bt = st.bottomType;
    ctx.fillStyle = { mud: '#3e3a2c', sand: '#8a7c58', rock: '#4a4844', gravel: '#5e584c', weeds: '#3c3a2a', timber: '#3a3428', reeds: '#4a4430' }[bt] || '#3e3a2c';
    ctx.fill();
    if (bt === 'sand') { ctx.strokeStyle = 'rgba(255,240,200,0.15)'; for (let i = 0; i < 12; i++) { const ft = -40 + i * 7; ctx.beginPath(); ctx.moveTo(X(ft), Y(bz(ft)) + 4 * dpr); ctx.quadraticCurveTo(X(ft + 2), Y(bz(ft)) + 1 * dpr, X(ft + 4), Y(bz(ft)) + 4 * dpr); ctx.stroke(); } }
    if (bt === 'rock' || bt === 'gravel') {
      for (let i = 0; i < (bt === 'rock' ? 16 : 40); i++) {
        const ft = -42 + R() * 84, r = (bt === 'rock' ? 0.8 + R() * 2.2 : 0.2 + R() * 0.4) * ppf, y = Y(bz(ft));
        ctx.fillStyle = `rgb(${90 + R() * 40 | 0},${85 + R() * 35 | 0},${78 + R() * 30 | 0})`;
        ctx.beginPath(); ctx.ellipse(X(ft), y, r * 1.2, r * 0.8, R() - 0.5, Math.PI, 0); ctx.fill();
      }
    }
    if (bt === 'weeds' || bt === 'reeds' || (st.edge && bt !== 'timber')) {
      const tall = bt === 'reeds' ? bottom : Math.min(bottom - 0.5, 2 + R() * 4);
      const n = bt === 'weeds' || bt === 'reeds' ? 26 : 9;
      for (let i = 0; i < n; i++) {
        const ft = bt === 'weeds' || bt === 'reeds' ? -42 + R() * 84 : (R() < 0.5 ? -42 + R() * 20 : 22 + R() * 20);
        const y0 = Y(bz(ft)), len = (tall * (0.5 + R() * 0.6)) * ppf, sway = Math.sin(this.t * 1.2 + i) * 6 * dpr;
        ctx.strokeStyle = bt === 'reeds' ? '#8aa356' : `rgba(${70 + R() * 40 | 0},${130 + R() * 40 | 0},${60 + R() * 30 | 0},0.85)`;
        ctx.lineWidth = (bt === 'reeds' ? 3 : 2) * dpr;
        ctx.beginPath(); ctx.moveTo(X(ft), y0); ctx.quadraticCurveTo(X(ft) + sway, y0 - len * 0.5, X(ft) + sway * 1.4, y0 - len); ctx.stroke();
      }
    }
    if (bt === 'timber') {
      for (let i = 0; i < 5; i++) {
        const ft = -38 + i * 18 + R() * 8, y0 = Y(bz(ft)), top2 = Y(Math.max(0, bottom - 6 - R() * 18));
        ctx.strokeStyle = '#2a241b'; ctx.lineWidth = (0.5 + R() * 0.5) * ppf;
        ctx.beginPath(); ctx.moveTo(X(ft), y0); ctx.lineTo(X(ft) + R() * 6, top2); ctx.stroke();
        ctx.lineWidth = 0.18 * ppf;
        for (let b = 0; b < 4; b++) { const yy = y0 + (top2 - y0) * (0.3 + b * 0.17); ctx.beginPath(); ctx.moveTo(X(ft), yy); ctx.lineTo(X(ft) + (b % 2 ? 1 : -1) * (2 + R() * 3) * ppf, yy - 1.5 * ppf); ctx.stroke(); }
      }
    }
    // thermocline hint
    if (st.thermo && st.thermo > top && st.thermo < top + Hft) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, Y(st.thermo) - 4 * dpr, w, 8 * dpr);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = `${10 * dpr}px Inter`; ctx.textAlign = 'left'; ctx.fillText('thermocline', 6 * dpr, Y(st.thermo) - 6 * dpr);
    }
    // fish (behind the rig)
    for (const a of st.agents || []) {
      if (a.state === 'hooked') continue;
      const len = Math.max(13 * dpr, (a.len / 12) * ppf * 1.25);
      const facing = a.state === 'approach' || a.state === 'inspect' || a.state === 'take' ? (a.x > 0 ? -1 : 1) : (a.vx >= 0 ? 1 : -1);
      const dist = Math.abs(a.x);
      const alpha = Math.max(0.45, Math.min(1, 1.2 - dist / (st.clarity * 3.28 * 3 + 10)));
      drawFish(ctx, a.id, X(a.x), Y(a.z), len, { facing, wob: a.wob, alpha });
    }
    // rig and line
    this.drawRig(ctx, st, X, Y, ppf, dpr, top, bz);
    // fight
    if (st.fight) {
      const f = st.fight, a = f.a;
      const fx = Math.min(38, 4 + f.dist * 0.45);
      const jumping = f.jumping > 0;
      const fz = jumping ? -1.2 : a.z;
      const len = Math.max(16 * dpr, (a.len / 12) * ppf * 1.3);
      const rodX = X(-8), rodY = top <= 0 ? Y(0) - 3 * ppf : 0;
      ctx.strokeStyle = f.tension > f.breakLb * 0.85 ? '#ff8a6a' : 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath(); ctx.moveTo(rodX, rodY); ctx.quadraticCurveTo((rodX + X(fx)) / 2, Y((fz + 0) / 2) + (f.tension < 0.5 ? 20 * dpr : 0), X(fx) - len * 0.45, Y(fz)); ctx.stroke();
      drawFish(ctx, a.id, X(fx), Y(fz), len, { facing: -1, wob: this.t * (8 + f.pull), angle: jumping ? -0.5 : Math.sin(this.t * 7) * 0.12 });
      if (jumping && top <= 0) { this.splash = 0.5; }
    }
    if (this.splash > 0) {
      this.splash -= dt; ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 9; i++) ctx.fillRect(X(10 + i - 4), Y(-Math.random() * 2) , 2 * dpr, 2 * dpr);
    }
    // depth labels when the surface is off screen
    if (top > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = `${10 * dpr}px Inter`; ctx.textAlign = 'left';
      const step = Hft > 60 ? 20 : 10;
      for (let z = Math.ceil(top / step) * step; z < top + Hft; z += step) { ctx.fillRect(0, Y(z), 6 * dpr, 1); ctx.fillText(`${z} ft`, 8 * dpr, Y(z) + 4 * dpr); }
    }
  }

  drawRig(ctx, st, X, Y, ppf, dpr, top, bz) {
    if (!st.session || st.fight) return;
    const s = st.session, rig = s.rig, z = st.baitZ;
    const bob = st.bobber || 0;
    ctx.lineWidth = 1 * dpr; ctx.strokeStyle = 'rgba(235,240,245,0.75)';
    const baitX = rig.kind === 'troll' ? 6 : 0;
    const wig = Math.sin(this.t * 6) * 0.3;
    let bx = baitX + wig * (s.baitOn ? 1 : 0), by = z;
    if (s.take) { bx += Math.min(6, s.take.t * 0.8); if (rig.kind === 'float') by += Math.min(2, s.take.t * 0.6); }
    if (rig.kind === 'float' || rig.id === 'tip-up-rig') {
      const fz = (rig.kind === 'float' ? (s.take ? 0.6 + Math.min(2.5, s.take.t) : bob * 0.6) : 0);
      if (top <= 0 && !st.ice) {
        ctx.beginPath(); ctx.moveTo(X(0), Y(fz)); ctx.lineTo(X(bx), Y(by)); ctx.stroke();
        ctx.fillStyle = '#d6402e'; ctx.beginPath(); ctx.ellipse(X(0), Y(fz) - 0.2 * ppf, 0.45 * ppf, 0.7 * ppf, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f5f2ea'; ctx.beginPath(); ctx.ellipse(X(0), Y(fz) + 0.35 * ppf, 0.45 * ppf, 0.35 * ppf, 0, 0, Math.PI); ctx.fill();
      } else { ctx.beginPath(); ctx.moveTo(X(0), Y(top)); ctx.lineTo(X(bx), Y(by)); ctx.stroke(); }
      ctx.fillStyle = '#6b6f72'; ctx.beginPath(); ctx.arc(X(bx * 0.7), Y(by - 1.5), 0.22 * ppf, 0, 6.3); ctx.fill();
    } else if (rig.kind === 'troll') {
      ctx.beginPath(); ctx.moveTo(0, Y(Math.max(top, 0))); ctx.lineTo(X(bx - 6), Y(by - 1)); ctx.lineTo(X(bx), Y(by)); ctx.stroke();
      if (rig.id === 'downrigger') { ctx.strokeStyle = 'rgba(200,200,200,0.6)'; ctx.beginPath(); ctx.moveTo(X(-14), Y(top)); ctx.lineTo(X(-14), Y(by + 1)); ctx.stroke(); ctx.fillStyle = '#9aa0a6'; ctx.beginPath(); ctx.arc(X(-14), Y(by + 1), 0.6 * ppf, 0, 6.3); ctx.fill(); }
      if (rig.id === 'bottom-bouncer-rig') { ctx.strokeStyle = '#c9a64b'; ctx.beginPath(); ctx.moveTo(X(bx - 6), Y(by - 1)); ctx.lineTo(X(bx - 7), Y(bz(bx - 7))); ctx.stroke(); }
    } else if (rig.kind === 'cast') {
      const from = st.boatX != null ? st.boatX : -30;
      ctx.beginPath(); ctx.moveTo(X(from), Y(Math.max(top, 0))); ctx.lineTo(X(bx), Y(by)); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(X(-6), Y(Math.max(top, 0))); ctx.lineTo(X(bx - (rig.id === 'lindy-rig' ? 4 : 0)), Y(rig.id === 'drop-shot-rig' ? bz(0) : by)); ctx.stroke();
      if (rig.id === 'lindy-rig' || rig.id === 'split-shot-rig' || rig.id === 'hi-lo-rig' || rig.id === 'slip-sinker-rig' || rig.id === 'drop-shot-rig' || rig.id === 'carolina-rig') {
        const sx = rig.id === 'lindy-rig' || rig.id === 'carolina-rig' ? bx - 4 : bx;
        const sz = rig.id === 'drop-shot-rig' || rig.id === 'lindy-rig' || rig.id === 'slip-sinker-rig' || rig.id === 'carolina-rig' ? bz(sx) - 0.3 : by - 1;
        ctx.fillStyle = '#7a7f83'; ctx.beginPath(); ctx.ellipse(X(sx), Y(sz), 0.35 * ppf, 0.25 * ppf, 0, 0, 6.3); ctx.fill();
        if (rig.id === 'drop-shot-rig') { ctx.beginPath(); ctx.moveTo(X(sx), Y(sz)); ctx.lineTo(X(bx), Y(by)); ctx.stroke(); }
        if (rig.id === 'lindy-rig' || rig.id === 'carolina-rig') { ctx.beginPath(); ctx.moveTo(X(sx), Y(sz)); ctx.quadraticCurveTo(X((sx + bx) / 2), Y(by + 0.3), X(bx), Y(by)); ctx.stroke(); }
      }
    }
    if (s.baitOn && !s.fouled) this.drawBait(ctx, s.baitId, X(bx), Y(by), ppf, dpr);
    else if (s.fouled) { ctx.fillStyle = '#5f8f4a'; ctx.fillRect(X(bx) - 0.6 * ppf, Y(by) - 0.4 * ppf, 1.2 * ppf, 0.9 * ppf); }
    else { ctx.strokeStyle = '#c8ccd0'; ctx.beginPath(); ctx.arc(X(bx), Y(by) - 0.2 * ppf, 0.25 * ppf, 0, Math.PI); ctx.stroke(); }
  }

  drawBait(ctx, id, x, y, ppf, dpr) {
    const k = Math.max(ppf, 3 * dpr), t = this.t;
    ctx.save(); ctx.translate(x, y);
    const silver = (len, ht) => { ctx.fillStyle = '#cfd6da'; ctx.beginPath(); ctx.ellipse(0, 0, len, ht, Math.sin(t * 8) * 0.15, 0, 6.3); ctx.fill(); ctx.fillStyle = '#5a6a74'; ctx.fillRect(-len, -ht * 0.7, len * 2, ht * 0.5); };
    switch (id) {
      case 'minnow': silver(1.1 * k, 0.28 * k); break;
      case 'minnow-s': silver(0.7 * k, 0.2 * k); break;
      case 'deadbait': silver(2.2 * k, 0.5 * k); break;
      case 'leech': ctx.strokeStyle = '#1c1a18'; ctx.lineWidth = 0.35 * k; ctx.beginPath(); for (let i = 0; i <= 8; i++) ctx.lineTo(-1 * k + i * 0.25 * k, Math.sin(t * 7 + i) * 0.25 * k); ctx.stroke(); break;
      case 'crawler': case 'harness': case 'worm-piece':
        ctx.strokeStyle = '#b86a6a'; ctx.lineWidth = 0.3 * k; ctx.beginPath(); for (let i = 0; i <= 8; i++) ctx.lineTo(-1.2 * k + i * (id === 'worm-piece' ? 0.12 : 0.3) * k, Math.sin(t * 5 + i * 0.8) * 0.2 * k); ctx.stroke();
        if (id === 'harness') { ctx.fillStyle = '#e6c34a'; ctx.beginPath(); ctx.ellipse(-1.6 * k, 0, 0.4 * k * Math.abs(Math.sin(t * 12)), 0.25 * k, 0, 0, 6.3); ctx.fill(); }
        break;
      case 'waxworm': ctx.fillStyle = '#efe6c8'; ctx.beginPath(); ctx.ellipse(0, 0, 0.35 * k, 0.15 * k, 0, 0, 6.3); ctx.fill(); break;
      case 'cutbait': ctx.fillStyle = '#c0a59a'; ctx.fillRect(-0.5 * k, -0.3 * k, 1 * k, 0.6 * k); break;
      case 'worm': case 'creature': case 'finesse': case 'tube': case 'grub':
        ctx.strokeStyle = id === 'grub' ? '#e2d35a' : '#6d6a35'; ctx.lineWidth = (id === 'tube' ? 0.4 : 0.28) * k; ctx.beginPath();
        for (let i = 0; i <= 8; i++) ctx.lineTo(-1 * k + i * (id === 'finesse' ? 0.15 : 0.27) * k, Math.sin(t * 4 + i) * 0.15 * k); ctx.stroke();
        ctx.fillStyle = '#3a3d40'; ctx.beginPath(); ctx.arc(-1 * k, 0, 0.22 * k, 0, 6.3); ctx.fill(); break;
      case 'spoon': case 'jig-spoon': case 'glow-spoon':
        ctx.rotate(Math.sin(t * 9) * 0.6);
        ctx.fillStyle = id === 'glow-spoon' ? '#b6f5a0' : id === 'spoon' ? '#e34234' : '#d9dfe3';
        ctx.beginPath(); ctx.ellipse(0, 0, 0.9 * k, 0.32 * k, 0, 0, 6.3); ctx.fill();
        if (id === 'spoon') { ctx.fillStyle = '#fff'; ctx.fillRect(-0.15 * k, -0.32 * k, 0.3 * k, 0.64 * k); }
        break;
      case 'crank-s': case 'crank-m': case 'crank-d': case 'stickbait': case 'jig-rap':
        ctx.rotate(Math.sin(t * 10) * 0.15);
        ctx.fillStyle = id === 'jig-rap' ? '#d6d03a' : id === 'stickbait' ? '#c5ccd2' : '#e07a2f';
        ctx.beginPath(); ctx.ellipse(0, 0, 1.1 * k, 0.32 * k, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#20313a'; ctx.fillRect(-1.1 * k, -0.32 * k, 2.2 * k, 0.12 * k);
        if (id !== 'jig-rap') { ctx.fillStyle = 'rgba(220,230,240,0.7)'; ctx.fillRect(1 * k, 0, (id === 'crank-d' ? 0.8 : 0.4) * k, 0.12 * k); }
        break;
      case 'spinnerbait': case 'bucktail':
        ctx.fillStyle = id === 'bucktail' ? '#2c2a28' : '#e5e2d0'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-1.6 * k, -0.4 * k); ctx.lineTo(-1.6 * k, 0.4 * k); ctx.fill();
        ctx.fillStyle = '#d8b94a'; ctx.beginPath(); ctx.ellipse(0.6 * k, -0.6 * k, 0.45 * k * Math.abs(Math.sin(t * 14)), 0.25 * k, 0, 0, 6.3); ctx.fill(); break;
      case 'topwater': ctx.fillStyle = '#4f7a35'; ctx.beginPath(); ctx.ellipse(0, -0.2 * k, 0.8 * k, 0.4 * k, 0, 0, 6.3); ctx.fill(); break;
      case 'dodger': ctx.fillStyle = '#d9dfe3'; ctx.save(); ctx.rotate(Math.sin(t * 3) * 0.5); ctx.fillRect(-2.6 * k, -0.35 * k, 1.4 * k, 0.7 * k); ctx.restore(); ctx.fillStyle = '#e04a6a'; ctx.beginPath(); ctx.arc(0, 0, 0.25 * k, 0, 6.3); ctx.fill(); break;
      case 'hoochie': ctx.fillStyle = '#e46ea2'; ctx.beginPath(); ctx.moveTo(0.4 * k, 0); ctx.lineTo(-0.8 * k, -0.35 * k); ctx.lineTo(-0.8 * k, 0.35 * k); ctx.fill(); ctx.fillStyle = '#c8ced2'; ctx.fillRect(-3 * k, -0.4 * k, 1.5 * k, 0.8 * k); break;
      case 'streamer': ctx.fillStyle = '#dfe6ea'; ctx.beginPath(); ctx.moveTo(0.5 * k, 0); ctx.lineTo(-1.6 * k, -0.25 * k + Math.sin(t * 6) * 0.1 * k); ctx.lineTo(-1.6 * k, 0.25 * k); ctx.fill(); break;
      default: ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(0, 0, 0.3 * k, 0, 6.3); ctx.fill();
    }
    ctx.restore();
  }
}
