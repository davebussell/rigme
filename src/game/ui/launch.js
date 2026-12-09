// Backing the trailer down the ramp. Off-axle hitch kinematics, feet.
import { h, fitCanvas } from './dom.js';

export function launchGame(root, { lakeName, launchName, onDone, onSkip }) {
  const cv = h('canvas', { class: 'lg-canvas', 'aria-label': 'Boat ramp, top-down view' });
  const status = h('p', { class: 'lg-status', role: 'status' }, 'Back the trailer straight down the ramp until the boat floats.');
  const hold = (label, set, cls) => {
    const b = h('button', { type: 'button', class: 'g-btn lg-ctl ' + (cls || '') }, label);
    const on = (e) => { e.preventDefault(); set(true); b.classList.add('down'); };
    const off = () => { set(false); b.classList.remove('down'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
    return b;
  };
  const keys = { left: false, right: false, rev: false, fwd: false };
  const wheel = h('div', { class: 'lg-wheel', 'aria-hidden': 'true' });
  const panel = h('div', { class: 'lg-panel' },
    h('div', { class: 'lg-head' }, h('h1', null, `${launchName}`), h('p', { class: 'muted' }, lakeName)),
    status,
    h('div', { class: 'lg-ctls' },
      hold('Wheel left', (v) => (keys.left = v)), wheel, hold('Wheel right', (v) => (keys.right = v)),
      hold('Reverse', (v) => (keys.rev = v), 'primary'), hold('Forward', (v) => (keys.fwd = v))),
    h('details', { class: 'lg-tip', open: true }, h('summary', null, 'How to back a trailer'),
      h('p', null, 'Put one hand at the bottom of the steering wheel. Move that hand the way you want the back of the trailer to go. Make small corrections, go slow, and pull forward to straighten out if it starts to jackknife.'),
      h('p', { class: 'small muted' }, 'Keys: arrow left and right steer, down reverses, up drives forward.')),
    h('div', { class: 'lg-actions' }, h('button', { type: 'button', class: 'g-btn ghost', onclick: () => { stop(); onSkip(); } }, 'Skip and launch')));
  root.append(h('div', { class: 'lg' }, h('div', { class: 'lg-stage' }, cv), panel));

  const Lt = 11, dh = 3.5, Lr = 17;
  let st, done = false, raf, last = performance.now(), floatT = 0, tries = 1;
  const reset = (msg) => {
    st = { x: 30, y: 112, th: Math.PI / 2 + 0.55, phi: Math.PI / 2 + 0.35, d: 0, v: 0 };
    if (msg) { status.textContent = msg + ' Try again.'; status.className = 'lg-status bad'; tries++; }
  };
  reset();
  const kd = (e) => {
    const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'rev', ArrowUp: 'fwd' }[e.key];
    if (k) { keys[k] = e.type === 'keydown'; e.preventDefault(); }
  };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', kd);
  function stop() { done = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); }

  function step(dt) {
    if (keys.left) st.d = Math.max(-0.55, st.d - dt * 1.2);
    else if (keys.right) st.d = Math.min(0.55, st.d + dt * 1.2);
    else st.d *= Math.pow(0.35, dt);
    const tv = keys.rev ? -7 : keys.fwd ? 7 : 0;
    st.v += (tv - st.v) * Math.min(1, dt * 4);
    const { v, d } = st;
    st.x += v * Math.cos(st.th) * dt; st.y += v * Math.sin(st.th) * dt;
    const dth = v / Lt * Math.tan(d);
    st.th += dth * dt;
    st.phi += (v / Lr * Math.sin(st.th - st.phi) - dh * dth / Lr * Math.cos(st.th - st.phi)) * dt;
    const hx = st.x - dh * Math.cos(st.th), hy = st.y - dh * Math.sin(st.th);
    const tx = hx - Lr * Math.cos(st.phi), ty = hy - Lr * Math.sin(st.phi);
    st.hx = hx; st.hy = hy; st.tx = tx; st.ty = ty;
    let ang = st.th - st.phi; while (ang > Math.PI) ang -= 2 * Math.PI; while (ang < -Math.PI) ang += 2 * Math.PI;
    if (Math.abs(ang) > 1.15) return reset('Jackknifed.');
    if (ty < 46 && Math.abs(tx) > 8.5) return reset('The trailer went off the side of the ramp.');
    if (st.y < 14) return reset('The truck is in the water!');
    if (st.x < -70 || st.x > 70 || st.y > 160 || ty > 175) return reset('Out of the parking lot.');
    let pa = st.phi - Math.PI / 2; while (pa > Math.PI) pa -= 2 * Math.PI; while (pa < -Math.PI) pa += 2 * Math.PI;
    if (ty < -2 && Math.abs(tx) < 7 && Math.abs(pa) < 0.32) {
      done = true; status.textContent = tries === 1 ? 'First try. The boat floats off the trailer.' : 'Nice. The boat floats off the trailer.'; status.className = 'lg-status good';
    }
  }
  function draw() {
    const { w, h: H, dpr } = fitCanvas(cv);
    const ctx = cv.getContext('2d');
    const s = Math.min(w / 150, H / 190), ox = w / 2, oy = H * 0.2;
    const P = (x, y) => [ox + x * s, oy + y * s];
    ctx.fillStyle = '#5b6266'; ctx.fillRect(0, 0, w, H);
    ctx.fillStyle = '#2d6f8c'; ctx.fillRect(0, 0, w, oy);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; for (let i = 0; i < 12; i++) ctx.fillRect((i * 97 + performance.now() * 0.01) % w, oy * (0.2 + (i % 4) * 0.2), 24 * dpr, 2 * dpr);
    // grass verge
    ctx.fillStyle = '#6f8a4a'; ctx.fillRect(0, oy, ox - 10 * s, 50 * s); ctx.fillRect(ox + 10 * s, oy, w, 50 * s);
    // ramp (into the water)
    ctx.fillStyle = '#a7a49c'; const [rx, ry] = P(-8, -25); ctx.fillRect(rx, ry, 16 * s, 75 * s);
    ctx.fillStyle = 'rgba(45,111,140,0.55)'; ctx.fillRect(rx, ry, 16 * s, 25 * s);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; for (let y = -25; y < 50; y += 3) { const [a, b] = P(-8, y); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + 16 * s, b); ctx.stroke(); }
    // dock
    ctx.fillStyle = '#8a6a44'; const [dx, dy] = P(-13, -30); ctx.fillRect(dx, dy, 4 * s, 45 * s);
    // lot lines
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2 * dpr;
    for (let i = 0; i < 6; i++) { const [a, b] = P(-60 + i * 12, 140); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a, b + 20 * s); ctx.stroke(); }
    // trailer + boat
    ctx.save(); const [tx, ty] = P(st.tx, st.ty); ctx.translate(tx, ty); ctx.rotate(st.phi);
    ctx.fillStyle = '#2a2d30'; ctx.fillRect(-2 * s, -4 * s, Lr * s + 2 * s, 8 * s);
    ctx.fillStyle = floatT > 0 ? 'rgba(0,0,0,0)' : '#f3f1ea';
    if (floatT <= 0) { ctx.beginPath(); ctx.moveTo(-6 * s, -4.2 * s); ctx.lineTo(13 * s, -4.2 * s); ctx.quadraticCurveTo(19 * s, 0, 13 * s, 4.2 * s); ctx.lineTo(-6 * s, 4.2 * s); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#0f4c5c'; ctx.fillRect(-2 * s, -2.5 * s, 7 * s, 5 * s); }
    ctx.fillStyle = '#111'; ctx.fillRect(-1 * s, -5 * s, 3 * s, 1.2 * s); ctx.fillRect(-1 * s, 3.8 * s, 3 * s, 1.2 * s);
    ctx.restore();
    if (floatT > 0) {
      const k = Math.min(1, floatT / 1.6); const bx = st.tx + Math.cos(st.phi) * -14 * k, by = st.ty + Math.sin(st.phi) * -14 * k;
      ctx.save(); const [px, py] = P(bx, by); ctx.translate(px, py); ctx.rotate(st.phi);
      ctx.fillStyle = '#f3f1ea'; ctx.beginPath(); ctx.moveTo(-6 * s, -4.2 * s); ctx.lineTo(13 * s, -4.2 * s); ctx.quadraticCurveTo(19 * s, 0, 13 * s, 4.2 * s); ctx.lineTo(-6 * s, 4.2 * s); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#0f4c5c'; ctx.fillRect(-2 * s, -2.5 * s, 7 * s, 5 * s);
      ctx.restore();
    }
    // truck
    ctx.save(); const [cx, cy] = P(st.x, st.y); ctx.translate(cx, cy); ctx.rotate(st.th);
    ctx.fillStyle = '#b8392b'; ctx.fillRect(-4 * s, -3.4 * s, 18 * s, 6.8 * s);
    ctx.fillStyle = '#1d2a33'; ctx.fillRect(4 * s, -3 * s, 5 * s, 6 * s);
    ctx.fillStyle = '#111'; for (const [ax, ay] of [[0, -3.9], [0, 3.1], [Lt, -3.9], [Lt, 3.1]]) { ctx.save(); ctx.translate(ax * s, ay * s + 0.4 * s); if (ax === Lt) ctx.rotate(st.d); ctx.fillRect(-1.4 * s, -0.4 * s, 2.8 * s, 0.9 * s); ctx.restore(); }
    ctx.restore();
    // target hint
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([6 * dpr, 6 * dpr]); const [ax2, ay2] = P(0, -6); const [bx2, by2] = P(0, 48); ctx.beginPath(); ctx.moveTo(ax2, ay2); ctx.lineTo(bx2, by2); ctx.stroke(); ctx.setLineDash([]);
    wheel.style.transform = `rotate(${st.d * 360 / 0.55 * 0.5}deg)`;
  }
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!done) step(dt);
    else { floatT += dt; if (floatT > 2.2) { stop(); onDone({ tries }); return; } }
    draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  return stop;
}
