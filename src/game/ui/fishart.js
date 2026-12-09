// Parametric fish illustrations for the underwater view and catch cards.
import { SPECIES } from '../data/species.js';

const P = {
  walleye: { hr: 0.2, ph: 0.045, th: 0.14, fork: 0.06, top: 0.08, bot: 0.12, snout: 0.05, eye: 0.034, spiny: [0.22, -0.02, 0.09], soft: [-0.06, -0.26, 0.07], anal: [-0.12, -0.27], adipose: false },
  sauger: { hr: 0.17, ph: 0.04, th: 0.12, fork: 0.05, top: 0.08, bot: 0.12, snout: 0.05, eye: 0.03, spiny: [0.22, -0.02, 0.08], soft: [-0.06, -0.26, 0.06], anal: [-0.12, -0.27] },
  perch: { hr: 0.26, ph: 0.05, th: 0.13, fork: 0.05, top: 0.1, bot: 0.14, snout: 0.03, eye: 0.034, spiny: [0.26, 0.0, 0.11], soft: [-0.05, -0.25, 0.08], anal: [-0.1, -0.26] },
  pike: { hr: 0.14, ph: 0.04, th: 0.12, fork: 0.045, top: -0.05, bot: 0.0, snout: 0.12, eye: 0.026, soft: [-0.16, -0.31, 0.08], anal: [-0.16, -0.31] },
  muskie: { hr: 0.15, ph: 0.045, th: 0.13, fork: 0.04, top: -0.04, bot: 0.02, snout: 0.12, eye: 0.024, soft: [-0.16, -0.31, 0.08], anal: [-0.15, -0.31] },
  'bass-lm': { hr: 0.28, ph: 0.06, th: 0.13, fork: 0.015, top: 0.06, bot: 0.1, snout: 0.02, eye: 0.034, mouth: 0.16, spiny: [0.22, 0.0, 0.09], soft: [-0.02, -0.25, 0.1], anal: [-0.1, -0.25], notch: 0.6 },
  'bass-sm': { hr: 0.27, ph: 0.06, th: 0.13, fork: 0.015, top: 0.06, bot: 0.1, snout: 0.02, eye: 0.032, mouth: 0.11, spiny: [0.22, 0.0, 0.09], soft: [-0.02, -0.25, 0.1], anal: [-0.1, -0.25], notch: 0.3 },
  crappie: { hr: 0.4, ph: 0.055, th: 0.13, fork: 0.03, top: 0.0, bot: 0.04, snout: 0.03, eye: 0.04, spiny: [0.06, -0.1, 0.1], soft: [-0.1, -0.27, 0.13], anal: [0.0, -0.27] },
  bluegill: { hr: 0.5, ph: 0.06, th: 0.14, fork: 0.02, top: 0.02, bot: 0.02, snout: 0.01, eye: 0.04, spiny: [0.14, -0.05, 0.12], soft: [-0.06, -0.26, 0.12], anal: [-0.04, -0.27], ear: true },
  catfish: { hr: 0.19, ph: 0.04, th: 0.15, fork: 0.11, top: 0.18, bot: 0.12, snout: 0.0, eye: 0.022, flatHead: true, spiny: [0.2, 0.12, 0.12], anal: [-0.08, -0.3], adipose: true, whisk: 4 },
  laketrout: { hr: 0.2, ph: 0.045, th: 0.14, fork: 0.11, top: 0.06, bot: 0.08, snout: 0.03, eye: 0.028, soft: [0.12, -0.02, 0.1], anal: [-0.12, -0.24], adipose: true },
  whitefish: { hr: 0.24, ph: 0.04, th: 0.14, fork: 0.12, top: 0.06, bot: 0.08, snout: 0.01, eye: 0.03, small: true, soft: [0.12, -0.02, 0.11], anal: [-0.12, -0.24], adipose: true },
  rainbow: { hr: 0.22, ph: 0.05, th: 0.13, fork: 0.03, top: 0.05, bot: 0.08, snout: 0.03, eye: 0.03, soft: [0.1, -0.04, 0.09], anal: [-0.12, -0.24], adipose: true },
  brown: { hr: 0.22, ph: 0.055, th: 0.13, fork: 0.01, top: 0.05, bot: 0.08, snout: 0.03, eye: 0.03, soft: [0.1, -0.04, 0.09], anal: [-0.12, -0.24], adipose: true },
  kokanee: { hr: 0.23, ph: 0.04, th: 0.13, fork: 0.08, top: 0.05, bot: 0.07, snout: 0.03, eye: 0.03, soft: [0.1, -0.04, 0.09], anal: [-0.12, -0.24], adipose: true },
  salmon: { hr: 0.23, ph: 0.045, th: 0.13, fork: 0.05, top: 0.05, bot: 0.07, snout: 0.03, eye: 0.03, soft: [0.1, -0.04, 0.09], anal: [-0.12, -0.24], adipose: true },
  burbot: { hr: 0.15, ph: 0.04, th: 0.09, fork: -0.03, top: 0.12, bot: 0.12, snout: 0.02, eye: 0.026, soft: [0.12, -0.32, 0.03], long: true, anal: [0.02, -0.32], chin: true },
};

function seeded(n) { let s = n * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

function body(ctx, p, wob) {
  const H = p.hr / 2, tw = Math.sin(wob) * 0.035;
  const nose = 0.5, ped = -0.33;
  ctx.beginPath();
  ctx.moveTo(nose, p.flatHead ? -0.01 : 0.005);
  ctx.bezierCurveTo(nose - 0.02 - p.snout, -H * (p.flatHead ? 0.7 : 0.55), 0.2 + p.top * 0.5, -H * 1.02, p.top * 0.5, -H);
  ctx.bezierCurveTo(-0.15, -H * 0.95, ped + 0.08, -p.ph * 1.2, ped, -p.ph + tw * 0.3);
  // tail
  ctx.lineTo(-0.5, -p.th + tw);
  ctx.quadraticCurveTo(-0.5 + Math.max(0.02, p.fork), tw, -0.5, p.th + tw);
  ctx.lineTo(ped, p.ph + tw * 0.3);
  ctx.bezierCurveTo(ped + 0.1, p.ph * 1.4, -0.1, H * 1.05, p.bot * 0.4, H);
  ctx.bezierCurveTo(0.25, H * 0.95, nose - 0.04, H * 0.4, nose, p.flatHead ? 0.02 : 0.012);
  ctx.closePath();
}

function fin(ctx, x0, x1, base, height, up = -1) {
  ctx.beginPath();
  ctx.moveTo(x0, base);
  ctx.quadraticCurveTo((x0 * 0.7 + x1 * 0.3), base + up * height * 1.1, x1, base + up * height * 0.15);
  ctx.lineTo(x1, base);
  ctx.closePath();
}

export function drawFish(ctx, spId, x, y, lenPx, o = {}) {
  const sp = SPECIES[spId]; if (!sp) return;
  const p = P[sp.art] || P.walleye, c = sp.colors;
  const face = o.facing || 1, wob = o.wob || 0, detail = lenPx >= 26;
  ctx.save();
  ctx.translate(x, y);
  if (o.angle) ctx.rotate(o.angle);
  ctx.scale(lenPx * face, lenPx);
  ctx.globalAlpha = o.alpha ?? 1;
  const H = p.hr / 2;
  // fins behind body
  ctx.fillStyle = c.fin; ctx.globalAlpha *= 0.85;
  if (p.spiny) { fin(ctx, p.spiny[0], p.spiny[1], -H * 0.8, p.spiny[2]); ctx.fill(); }
  if (p.soft) { fin(ctx, p.soft[0], p.soft[1], -H * (p.long ? 0.75 : 0.8), p.soft[2]); ctx.fill(); }
  if (p.anal) { fin(ctx, p.anal[0], p.anal[1], H * 0.75, p.long ? 0.03 : 0.07, 1); ctx.fill(); }
  if (p.adipose) { ctx.beginPath(); ctx.ellipse(-0.26, -p.ph - 0.012, 0.025, 0.014, 0, Math.PI, 0); ctx.fill(); }
  // pelvic
  ctx.fillStyle = sp.art === 'perch' || sp.art === 'laketrout' ? '#d9772f' : c.fin;
  fin(ctx, 0.2, 0.1, H * 0.85, 0.06, 1); ctx.fill();
  ctx.globalAlpha = o.alpha ?? 1;
  // body gradient
  body(ctx, p, wob);
  const g = ctx.createLinearGradient(0, -H, 0, H);
  g.addColorStop(0, c.back); g.addColorStop(0.45, c.side); g.addColorStop(1, c.belly);
  ctx.fillStyle = g; ctx.fill();
  if (detail) {
    ctx.save(); body(ctx, p, wob); ctx.clip();
    pattern(ctx, sp.art, p, c, spId);
    // sheen
    const s = ctx.createLinearGradient(0, -H, 0, H * 0.2);
    s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.6, 'rgba(255,255,255,0.12)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = s; ctx.fillRect(-0.5, -H, 1, H * 1.2);
    ctx.restore();
    // gill and mouth
    ctx.strokeStyle = 'rgba(20,25,20,0.45)'; ctx.lineWidth = 1.4 / lenPx;
    ctx.beginPath(); ctx.moveTo(0.3, -H * 0.55); ctx.quadraticCurveTo(0.26, 0, 0.3, H * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.5, 0.012); ctx.lineTo(0.5 - (p.mouth || (p.small ? 0.03 : 0.07)), 0.02); ctx.stroke();
    if (p.whisk) { ctx.strokeStyle = c.back; ctx.lineWidth = 1.2 / lenPx; for (let i = 0; i < p.whisk; i++) { ctx.beginPath(); ctx.moveTo(0.48, 0.02); ctx.quadraticCurveTo(0.56, 0.03 + i * 0.02, 0.6 - i * 0.02, 0.07 + i * 0.03); ctx.stroke(); } }
    if (p.chin) { ctx.strokeStyle = c.back; ctx.beginPath(); ctx.moveTo(0.47, 0.03); ctx.lineTo(0.47, 0.07); ctx.stroke(); }
    if (p.ear) { ctx.fillStyle = '#1a1f22'; ctx.beginPath(); ctx.ellipse(0.27, -0.02, 0.03, 0.022, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // eye
  ctx.fillStyle = c.eye; ctx.beginPath(); ctx.arc(0.43 - p.snout * 0.6, -H * 0.38, p.eye, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0.435 - p.snout * 0.6, -H * 0.38, p.eye * 0.55, 0, Math.PI * 2); ctx.fill();
  if (sp.art === 'walleye' || sp.art === 'sauger') { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(0.425 - p.snout * 0.6, -H * 0.42, p.eye * 0.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function pattern(ctx, art, p, c, seedKey) {
  const H = p.hr / 2, R = seeded(seedKey.length * 7);
  const dot = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill(); };
  switch (art) {
    case 'walleye': case 'sauger':
      for (let i = 0; i < 5; i++) {
        const x = 0.24 - i * 0.12, g = ctx.createRadialGradient(x, -H * 0.7, 0, x, -H * 0.7, H * 0.75);
        g.addColorStop(0, 'rgba(40,35,15,0.32)'); g.addColorStop(1, 'rgba(40,35,15,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 0.08, -H, 0.16, H * 1.2);
      }
      if (art === 'sauger') for (let i = 0; i < 12; i++) dot(0.3 - R() * 0.6, -H * 0.2 + R() * H * 0.6, 0.012, 'rgba(40,35,15,0.4)');
      if (art === 'walleye') { ctx.fillStyle = '#f4f1e4'; ctx.beginPath(); ctx.moveTo(-0.47, p.th * 0.55); ctx.lineTo(-0.5, p.th + 0.01); ctx.lineTo(-0.43, p.th * 0.6); ctx.fill(); }
      break;
    case 'perch':
      ctx.fillStyle = 'rgba(40,50,15,0.55)';
      for (let i = 0; i < 7; i++) { const x = 0.24 - i * 0.085; ctx.beginPath(); ctx.moveTo(x - 0.018, -H); ctx.lineTo(x + 0.018, -H); ctx.lineTo(x + 0.008, H * 0.45); ctx.lineTo(x - 0.008, H * 0.45); ctx.fill(); }
      break;
    case 'pike':
      for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) dot(0.3 - i * 0.075 - (r % 2) * 0.035, -H * 0.55 + r * H * 0.38, 0.018, 'rgba(235,230,180,0.55)');
      break;
    case 'muskie':
      ctx.fillStyle = 'rgba(45,45,25,0.45)';
      for (let i = 0; i < 9; i++) { const x = 0.3 - i * 0.075; ctx.beginPath(); ctx.ellipse(x, -H * 0.15, 0.014, H * 0.75, 0, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'bass-lm':
      ctx.fillStyle = 'rgba(25,40,15,0.55)';
      ctx.beginPath(); ctx.moveTo(0.32, -0.01);
      for (let i = 0; i <= 10; i++) { const x = 0.32 - i * 0.064; ctx.lineTo(x, -0.02 + Math.sin(i * 1.7) * 0.012); }
      for (let i = 10; i >= 0; i--) { const x = 0.32 - i * 0.064; ctx.lineTo(x, 0.035 + Math.cos(i * 1.3) * 0.012); }
      ctx.fill();
      break;
    case 'bass-sm':
      ctx.fillStyle = 'rgba(55,40,15,0.3)';
      for (let i = 0; i < 9; i++) { const x = 0.25 - i * 0.065; ctx.fillRect(x, -H, 0.03, H * 1.4); }
      break;
    case 'crappie':
      for (let i = 0; i < 55; i++) dot(0.35 - R() * 0.75, -H + R() * H * 1.7, 0.01 + R() * 0.012, 'rgba(25,30,25,0.6)');
      break;
    case 'bluegill':
      ctx.fillStyle = 'rgba(30,45,45,0.3)';
      for (let i = 0; i < 7; i++) ctx.fillRect(0.22 - i * 0.075, -H, 0.035, H * 1.3);
      break;
    case 'catfish':
      for (let i = 0; i < 14; i++) dot(0.3 - R() * 0.6, -H * 0.6 + R() * H * 0.9, 0.01, 'rgba(25,30,35,0.55)');
      break;
    case 'laketrout':
      for (let i = 0; i < 70; i++) dot(0.4 - R() * 0.9, -H + R() * H * 1.5, 0.009 + R() * 0.006, 'rgba(236,236,214,0.75)');
      break;
    case 'rainbow':
      ctx.fillStyle = c.stripe; ctx.globalAlpha *= 0.55; ctx.fillRect(-0.5, -0.02, 0.85, 0.05); ctx.globalAlpha /= 0.55;
      for (let i = 0; i < 40; i++) dot(0.3 - R() * 0.8, -H + R() * H * 1.1, 0.007, 'rgba(20,20,20,0.7)');
      break;
    case 'brown':
      for (let i = 0; i < 26; i++) dot(0.32 - R() * 0.7, -H + R() * H * 1.4, 0.011, 'rgba(25,18,10,0.75)');
      for (let i = 0; i < 8; i++) { const x = 0.25 - R() * 0.55, y = -H * 0.1 + R() * H * 0.7; dot(x, y, 0.016, 'rgba(240,230,200,0.6)'); dot(x, y, 0.009, c.red); }
      break;
    case 'salmon':
      ctx.strokeStyle = 'rgba(30,35,40,0.7)'; ctx.lineWidth = 0.008;
      for (let i = 0; i < 22; i++) { const x = 0.32 - R() * 0.7, y = -H + R() * H * 0.9; ctx.beginPath(); ctx.moveTo(x - 0.008, y - 0.008); ctx.lineTo(x + 0.008, y + 0.008); ctx.moveTo(x + 0.008, y - 0.008); ctx.lineTo(x - 0.008, y + 0.008); ctx.stroke(); }
      break;
    case 'burbot':
      for (let i = 0; i < 40; i++) dot(0.4 - R() * 0.9, -H + R() * H * 1.6, 0.015 + R() * 0.01, 'rgba(45,38,18,0.4)');
      break;
    default: break;
  }
}
