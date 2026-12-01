/**
 * MonsterStage — palco fullscreen em DOM.
 *
 * Cada sabor tem duas seções sincronizadas:
 *   · fundo (atrás do canvas 3D): cor, luz-chave, piso, palavra monumental e sombras
 *   · frente (sobre o canvas): peças grandes desfocadas dos cantos
 * No modo 2D (sem WebGL) a lata e as peças nítidas também ficam no DOM, como na versão anterior.
 */
import { el, cssVars, pieceGeometry, shadowFor } from './util.js';
import { renderArt } from '../art.js';

const BACK_LAYERS_3D = ['word', 'shadow'];
const BACK_LAYERS_2D = ['word', 'shadow', 'can', 'fruit'];

export class MonsterStage {
  constructor({ config, back, front, mode }) {
    this.C = config;
    this.S = config.scene;
    this.M = config.motion;
    this.back = back;
    this.front = front;
    this.mode = mode;               // '3d' | '2d'
    this.slides = [];
    this.mqMobile = window.matchMedia('(orientation: portrait), (max-width: 820px) and (min-height: 501px)');
    this.geo = { u: 1, fy: 0, frameW: 1440, mobile: this.mqMobile.matches, vw: innerWidth, vh: innerHeight };
  }

  build() {
    const N = this.C.variants.length;
    this.C.variants.forEach((v, i) => {
      const backSec = this.section(this.back, v, i, N, true);
      const frontSec = this.section(this.front, v, i, N, false);
      // seção (janela que desliza) + miolo (contra-desliza): a varredura vira só transform, sem repintura
      const backInner = el('div', 'slide-inner', backSec);
      const frontInner = el('div', 'slide-inner', frontSec);
      const layers = {};
      const backFrame = el('div', 'frame', backInner);
      const frontFrame = el('div', 'frame', frontInner);
      for (const name of this.mode === '3d' ? BACK_LAYERS_3D : BACK_LAYERS_2D) layers[name] = el('div', 'layer layer-' + name, backFrame);
      layers.corner = el('div', 'layer layer-corner', frontFrame);

      const word = el('p', 'word', layers.word);
      word.textContent = v.word;
      word.setAttribute('aria-hidden', 'true');

      // sombras de piso (lata + peças apoiadas), com a própria paralaxe da referência
      for (const sh of this.S.canShadow) {
        const b = el('div', 'blob', layers.shadow);
        const g = { x: sh.cx - sh.w / 2, y: sh.cy - sh.h / 2, w: sh.w, h: sh.h };
        cssVars(b, { x: g.x, y: g.y, w: g.w, h: g.h, mx: g.x, my: g.y, mw: g.w, mh: g.h, o: Math.min(1, sh.strength) });
        if (sh.strength > 1) b.classList.add('blob-contact');
      }

      let img = null;
      if (this.mode === '2d') img = this.buildCan2D(v, i, layers.can);

      const corners = [];
      v.pieces.forEach((p, k) => {
        const geo = pieceGeometry(p, this.S.mobileSlots);
        if (p.shadow) {
          const d = shadowFor(geo, false), m = shadowFor(geo, true);
          const b = el('div', 'blob' + (p.mobileHide ? ' blob-mhide' : ''), layers.shadow);
          cssVars(b, { x: d.x, y: d.y, w: d.w, h: d.h, mx: m.x, my: m.y, mw: m.w, mh: m.h });
        }
        const isCorner = p.layer === 'corner';
        if (!isCorner && this.mode === '3d') return;
        const piece = this.buildPiece(p, geo, isCorner ? layers.corner : layers.fruit, v, isCorner);
        if (isCorner) corners.push({ piece, index: k });
      });

      this.slides.push({ v, back: backSec, front: frontSec, backInner, frontInner, layers, word, img, corners });
    });
  }

  section(root, v, i, N, isBack) {
    const s = el('section', 'slide', root);
    if (isBack) {
      s.id = 'slide-' + v.id;
      s.setAttribute('aria-roledescription', 'slide');
      s.setAttribute('aria-label', `${i + 1} de ${N}: ${v.name}`);
    } else {
      s.setAttribute('aria-hidden', 'true');
    }
    const c = v.colors;
    cssVars(s, { bg: c.bg, light: c.light, floor: c.floor, vignette: c.vignette, shadow: c.shadow, 'word-a': c.word[0], 'word-b': c.word[1] || c.word[0] });
    return s;
  }

  buildCan2D(v, i, layer) {
    const c = v.can;
    const s = Math.sqrt((600 * 239.6) / (c.can[0] * c.can[1]));
    const w = c.img[0] * s, h = c.img[1] * s;
    const wrap = el('div', 'can', layer);
    cssVars(wrap, { x: 720 - w / 2, y: 728 + c.pad * s - h, w, h });
    const img = el('img', 'can-img', wrap);
    img.alt = c.alt;
    img.width = c.img[0];
    img.height = c.img[1];
    img.decoding = 'async';
    img.draggable = false;
    if (i === 0) img.setAttribute('fetchpriority', 'high');
    img.addEventListener('error', () => { if (c.fallback && !img.src.endsWith(c.fallback)) img.src = c.fallback; }, { once: true });
    img.src = c.src;
    return img;
  }

  buildPiece(p, geo, layer, v, isCorner) {
    const outer = el('div', 'piece' + (p.mirror ? ' is-mirror' : ''), layer);
    cssVars(outer, { x: geo.x, y: geo.y, w: geo.w, h: geo.h, mx: geo.mx, my: geo.my, mw: geo.mw, mh: geo.mh });
    const inner = el('div', 'piece-art', outer);
    // 3D: os cantos recebem a renderização do modelo (impostor) logo depois; até lá ficam vazios
    if (this.mode === '2d' || !isCorner) {
      const a2 = p.art2d || p.art;
      const out = p.src ? { url: p.src } : renderArt(a2, v.art[a2], p.seed || 1);
      inner.style.backgroundImage = `url("${out.url}")`;
    }
    const B = this.M.bob;
    cssVars(inner, {
      rot: (p.rot || 0) + 'deg',
      dur: (B.minDur + Math.random() * (B.maxDur - B.minDur)).toFixed(2) + 's',
      delay: (-Math.random() * B.maxDelay).toFixed(2) + 's',
      amp: B.amp, tilt: B.tilt + 'deg',
    });
    return inner;
  }

  setCornerImage(i, k, img) {
    const c = this.slides[i].corners[k];
    if (!c) return;
    c.piece.style.backgroundImage = `url("${img.url}")`;
    c.piece.classList.toggle('is-preblurred', !!img.preblurred);
  }

  /* ---------------------------------------------------------------- layout */

  layout() {
    const vw = innerWidth, vh = innerHeight, S = this.S;
    const mobile = this.mqMobile.matches;
    let u, fy = 0;
    if (mobile) {
      const mb = S.mobile;
      u = Math.min(vw / mb.base, (vh - mb.reserve) / mb.rows, vh / mb.heightFit);
      fy = mb.nudge;
    } else {
      u = Math.min(vw / S.frame[0], vh / S.frame[1]);
    }
    u = Math.max(0.05, u);
    const root = document.documentElement;
    root.style.setProperty('--u', u + 'px');
    root.style.setProperty('--fy', fy + 'px');
    this.geo = { u, fy, frameW: S.frame[0] * u, mobile, vw, vh };
    return this.geo;
  }

  words() { return this.slides.map((s) => ({ node: s.word, text: s.v.word, tune: s.v.title })); }

  /* ---------------------------------------------------------------- estado */

  each(i, fn) { const s = this.slides[i]; fn(s.back); fn(s.front); }

  setCurrent(i) {
    this.slides.forEach((s, k) => {
      for (const sec of [s.back, s.front]) {
        sec.classList.toggle('is-current', k === i);
        sec.classList.remove('is-incoming', 'is-moving');
      }
    });
  }

  setIncoming(i) { this.each(i, (sec) => sec.classList.add('is-incoming', 'is-moving')); }
  setMoving(i) { this.each(i, (sec) => sec.classList.add('is-moving')); }

  /** janela deslocada em x px com o miolo compensando: equivale a um recorte, mas é só composição na GPU */
  mask(sec, inner, x) {
    const t = x ? `translate3d(${x.toFixed(2)}px,0,0)` : '';
    sec.style.transform = t;
    inner.style.transform = x ? `translate3d(${(-x).toFixed(2)}px,0,0)` : '';
  }

  /** recorte do slide que sai (fundo + frente) e recorte complementar da frente do que entra */
  clip(from, c, dir, to) {
    const vw = this.geo.vw, s = this.slides[from];
    const xa = -dir * c * vw;                        // a janela do slide antigo encolhe para o lado oposto à entrada
    this.mask(s.back, s.backInner, xa);
    this.mask(s.front, s.frontInner, xa);
    if (to == null) return;
    // a camada da frente não tem fundo opaco: a peça do sabor novo só aparece na área já revelada
    const t = this.slides[to];
    this.mask(t.front, t.frontInner, dir * (1 - c) * vw);
  }

  offset(i, name, px) {
    const layer = this.slides[i].layers[name];
    if (layer) layer.style.transform = px ? `translate3d(${px.toFixed(2)}px,0,0)` : '';
  }

  finish(from, to) {
    for (const k of [from, to]) {
      const s = this.slides[k];
      this.mask(s.back, s.backInner, 0);
      this.mask(s.front, s.frontInner, 0);
    }
    for (const k of [from, to]) for (const name in this.slides[k].layers) this.offset(k, name, 0);
    this.setCurrent(to);
  }
}
