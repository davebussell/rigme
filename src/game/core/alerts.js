// Sounds (Web Audio, synthesised), vibration, title flash and notifications.
let ac = null, enabledSound = true, flashT = null, baseTitle = '';
function ctx() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
export function setSound(on) { enabledSound = on; }
export function unlockAudio() { ctx(); }
function tone(f, t0, dur, type = 'sine', vol = 0.15, f2) {
  const a = ctx(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, a.currentTime + t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, a.currentTime + t0 + dur);
  g.gain.setValueAtTime(0.0001, a.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(vol, a.currentTime + t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + dur);
  o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + 0.05);
}
function noise(t0, dur, vol = 0.2, hp = 1500) {
  const a = ctx(); if (!a) return;
  const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  s.buffer = buf; s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + t0);
}
export function sfx(kind) {
  if (!enabledSound) return;
  try {
    if (kind === 'nibble') { noise(0, 0.03, 0.12, 3000); noise(0.12, 0.03, 0.1, 3000); }
    else if (kind === 'take') { tone(220, 0, 0.18, 'triangle', 0.2, 440); noise(0.05, 0.05, 0.15, 2500); }
    else if (kind === 'drag') { for (let i = 0; i < 14; i++) noise(i * 0.035, 0.02, 0.12, 4000); }
    else if (kind === 'flag') { tone(1320, 0, 0.6, 'sine', 0.18); tone(1980, 0.02, 0.5, 'sine', 0.08); tone(1320, 0.35, 0.6, 'sine', 0.14); }
    else if (kind === 'catch') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.14)); }
    else if (kind === 'lost') { tone(330, 0, 0.25, 'sawtooth', 0.06, 165); }
    else if (kind === 'splash') { noise(0, 0.35, 0.18, 400); }
    else if (kind === 'click') { noise(0, 0.015, 0.08, 5000); }
    else if (kind === 'motor') { tone(70, 0, 0.6, 'sawtooth', 0.03, 90); }
  } catch (e) { /* audio unavailable */ }
}
export function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignore */ } }
export function flashTitle(text) {
  if (!baseTitle) baseTitle = document.title;
  clearInterval(flashT);
  let on = false;
  flashT = setInterval(() => { document.title = (on = !on) ? text : baseTitle; }, 900);
  const stop = () => { if (!document.hidden) { clearInterval(flashT); document.title = baseTitle; document.removeEventListener('visibilitychange', stop); } };
  document.addEventListener('visibilitychange', stop);
  if (!document.hidden) setTimeout(() => { clearInterval(flashT); document.title = baseTitle; }, 3000);
}
let swReg = null;
export async function enableNotifications() {
  if (!('Notification' in window)) return 'unsupported';
  let p = Notification.permission;
  if (p === 'default') p = await Notification.requestPermission();
  if (p === 'granted' && 'serviceWorker' in navigator) {
    try { swReg = await navigator.serviceWorker.register('/game-sw.js', { scope: '/play/' }); } catch (e) { swReg = null; }
  }
  return p;
}
export async function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = swReg || (await navigator.serviceWorker?.getRegistration('/play/'));
    if (reg) { await reg.showNotification(title, { body, tag: 'rigme-bite', renotify: true, icon: '/favicon.svg', badge: '/favicon.svg' }); return true; }
    new Notification(title, { body, tag: 'rigme-bite', icon: '/favicon.svg' });
    return true;
  } catch (e) { return false; }
}
