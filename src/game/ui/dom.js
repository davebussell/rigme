// Tiny DOM helpers.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

let toastT = null;
export function toast(msg, kind = '') {
  let t = $('#g-toast');
  if (!t) { t = h('div', { id: 'g-toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.className = 'g-toast show ' + kind;
  t.textContent = msg;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.className = 'g-toast'; }, 4200);
}

export function modal(title, body, { wide = false, onClose } = {}) {
  const prev = document.activeElement;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', key); prev && prev.focus && prev.focus(); onClose && onClose(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  const box = h('div', { class: 'g-modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'g-modal-head' }, h('h2', null, title), h('button', { class: 'g-x', 'aria-label': 'Close', onclick: close }, '×')),
    h('div', { class: 'g-modal-body' }, body));
  const wrap = h('div', { class: 'g-scrim', onclick: (e) => { if (e.target === wrap) close(); } }, box);
  document.body.append(wrap);
  document.addEventListener('keydown', key);
  setTimeout(() => { const f = box.querySelector('button:not(.g-x), input, select, a'); (f || box.querySelector('.g-x')).focus(); }, 30);
  return { close, box };
}

export function fmtLb(w) {
  if (w < 1) return `${Math.round(w * 16)} oz`;
  const lb = Math.floor(w), oz = Math.round((w - lb) * 16);
  return oz === 16 ? `${lb + 1} lb` : oz ? `${lb} lb ${oz} oz` : `${lb} lb`;
}
export const fmtIn = (l) => `${l.toFixed(1)} in`;
export function stars(n) { return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
export function chips(options, value, onPick, cls = '') {
  const wrap = h('div', { class: 'g-chips ' + cls, role: 'radiogroup' });
  for (const [v, label] of options) {
    const b = h('button', { type: 'button', class: 'g-chip' + (v === value ? ' on' : ''), role: 'radio', 'aria-checked': v === value ? 'true' : 'false', onclick: () => {
      wrap.querySelectorAll('.g-chip').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); });
      b.classList.add('on'); b.setAttribute('aria-checked', 'true'); onPick(v);
    } }, label);
    wrap.append(b);
  }
  return wrap;
}
export function fitCanvas(c) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const r = c.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width * dpr)), hh = Math.max(1, Math.round(r.height * dpr));
  if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; }
  return { w, h: hh, dpr };
}
