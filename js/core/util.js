/** Utilitários compartilhados entre DOM e 3D. */
import { ART_RATIO } from '../art.js';

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
export const pad2 = (n) => String(n).padStart(2, '0');
export const now = () => performance.now();

/** Curva de cobertura medida na referência (t → c), smoothstep entre os pontos. */
export function makeCover(T, C) {
  return function cover(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let i = 1;
    while (i < T.length - 1 && t > T[i]) i++;
    const k = (t - T[i - 1]) / (T[i] - T[i - 1]);
    return C[i - 1] + (C[i] - C[i - 1]) * (k * k * (3 - 2 * k));
  };
}

/** cubic-bezier(x1, y1, x2, y2) como função de easing (para GSAP sem plugins). */
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) { const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= (sx(t) - x) / d; }
    return sy(Math.min(1, Math.max(0, t)));
  };
}

/** Geometria de uma peça (desktop + mobile) em px de design. */
export function pieceGeometry(p, slots, ratio) {
  const r = ratio || ART_RATIO[p.art] || 1;
  const w = p.w, h = w / r;
  let cx, cy, mw;
  if (p.m) { cx = p.m[0]; cy = p.m[1]; mw = p.m[2]; }
  else {
    const slot = slots[p.slot];
    if (slot) { cx = slot.cx; cy = slot.cy; mw = w * slot.k; }
    else { cx = p.x + w / 2; cy = p.y + h / 2; mw = w; }
  }
  const mh = mw / r;
  return { x: p.x, y: p.y, w, h, cx: p.x + w / 2, cy: p.y + h / 2, mx: cx - mw / 2, my: cy - mh / 2, mw, mh, mcx: cx, mcy: cy };
}

export function shadowFor(g, mobile) {
  const x = mobile ? g.mx : g.x, y = mobile ? g.my : g.y, w = mobile ? g.mw : g.w, h = mobile ? g.mh : g.h;
  const sw = w * 1.25, sh = w * 0.17;
  return { x: x + w / 2 + w * 0.06 - sw / 2, y: y + h + w * 0.3 - sh / 2, w: sw, h: sh };
}

export function el(tag, cls, parent) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (parent) parent.appendChild(node);
  return node;
}

export function cssVars(node, map) {
  for (const k in map) node.style.setProperty('--' + k, typeof map[k] === 'number' ? String(Math.round(map[k] * 100) / 100) : map[k]);
}

/** WebGL2 disponível e utilizável? */
export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch (e) { return false; }
}
