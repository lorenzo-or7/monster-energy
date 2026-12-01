/**
 * FlavorTransition — coreografia de troca de sabor (timeline GSAP).
 *
 * Base preservada da referência (aplicada a cada quadro a partir de um único relógio t):
 *   · 970 ms de varredura com a curva de cobertura medida (recorte do slide que sai)
 *   · slide que sai deriva −dir · c · 0,14 · largura
 *   · slide que entra assenta a partir de t = 0,5 com easeOutQuad em 0,42 e fatores por camada
 * Sobre essa base, a cena 3D acrescenta (world.choreograph): giro de saída da lata com
 * deslocamento lateral, luz acompanhando, giro de entrada da lata nova, reflexo de estúdio
 * atravessando a lata ao assentar e ingredientes chegando de profundidades diferentes.
 */
import { makeCover, easeOutQuad, clamp01, cubicBezier } from './util.js';

export class FlavorTransition {
  constructor({ config, stage, theme, world }) {
    this.C = config;
    this.M = config.motion;
    this.stage = stage;
    this.theme = theme;
    this.world = world;
    this.cover = makeCover(this.M.coverT, this.M.coverC);
    this.tl = null;
    this.wiping = false;
    this.reduce = false;
    this.layers = stage.mode === '3d' ? ['word', 'shadow', 'corner'] : ['word', 'shadow', 'can', 'fruit', 'corner'];
  }

  get busy() { return this.wiping; }

  /** Finaliza instantaneamente qualquer timeline pendente (ex.: a lata ainda assentando). */
  settle() {
    if (this.tl) { const tl = this.tl; this.tl = null; tl.progress(1); tl.kill(); }
  }

  go(from, to, dir, extras) {
    if (this.wiping || from === to) return false;
    this.settle();
    const gsap = window.gsap, M = this.M, F = M.factors, S = this.stage, Wd = this.world;
    const W = S.geo.frameW;

    if (this.reduce || !gsap) {
      S.setCurrent(to);
      if (Wd) { Wd.setCurrent(to); Wd.atmo.set(this.C.variants[to]); }
      this.theme.prepare(this.C.variants[to], dir, extras);
      this.theme.complete();
      return true;
    }

    this.wiping = true;
    S.setIncoming(to);
    S.setMoving(from);
    for (const name of this.layers) S.offset(to, name, dir * F[name] * W);
    S.clip(from, 0, dir, to);
    if (Wd) {
      Wd.begin(from, to, dir);
      Wd.setParallax(to, 'can', dir * F.can * W);
      Wd.setParallax(to, 'fruit', dir * F.fruit * W);
    }
    this.theme.prepare(this.C.variants[to], dir, extras);

    const P = { t: 0 };
    const tl = gsap.timeline({ onComplete: () => this.finish(from, to, tl) });
    tl.to(P, {
      t: 1, duration: M.duration / 1000, ease: 'none',
      onUpdate: () => this.frame(from, to, dir, P.t, W),
      onComplete: () => { this.wiping = false; },
    }, 0);
    if (Wd) Wd.choreograph(tl, from, to, dir);
    this.tl = tl;
    return true;
  }

  frame(from, to, dir, t, W) {
    const M = this.M, F = M.factors, S = this.stage, Wd = this.world;
    const c = this.cover(t);
    S.clip(from, c, dir, to);
    const ax = -dir * c * M.drift * W;
    const k = easeOutQuad(clamp01((t - M.arriveStart) / M.arriveSpan));
    for (const name of this.layers) {
      S.offset(from, name, ax);
      S.offset(to, name, k >= 1 ? 0 : dir * (1 - k) * F[name] * W);
    }
    if (Wd) {
      Wd.wipe(from, to, dir, c);
      Wd.setParallax(from, 'can', ax);
      Wd.setParallax(from, 'fruit', ax);
      Wd.setParallax(to, 'can', dir * (1 - k) * F.can * W);
      Wd.setParallax(to, 'fruit', dir * (1 - k) * F.fruit * W);
    }
    this.theme.update(c);
  }

  finish(from, to, tl) {
    if (this.tl === tl) this.tl = null;
    this.wiping = false;
    this.stage.finish(from, to);
    if (this.world) this.world.end(from, to);
    this.theme.complete();
    if (this.onSettled) this.onSettled(to);
  }

  /** Abertura: camadas da referência + entrada da lata 3D + interface escalonada. */
  intro(i, uiNodes) {
    const gsap = window.gsap, M = this.M, F = M.factors, S = this.stage, Wd = this.world;
    S.setCurrent(i);
    if (Wd) Wd.setCurrent(i);
    document.documentElement.classList.remove('is-loading');
    if (this.reduce || !gsap) return;
    const W = S.geo.frameW, I = M.intro;
    const ease = cubicBezier(...I.ease);
    const P = { k: 0 };
    const tl = gsap.timeline({ onComplete: () => { if (this.tl === tl) this.tl = null; } });
    const apply = () => {
      const e = ease(P.k);
      for (const name of this.layers) S.offset(i, name, (1 - e) * F[name] * W);
      if (Wd) { Wd.setParallax(i, 'can', (1 - e) * F.can * W); Wd.setParallax(i, 'fruit', (1 - e) * F.fruit * W); }
    };
    apply();
    tl.to(P, { k: 1, duration: I.duration / 1000, ease: 'none', onUpdate: apply }, 0);
    if (Wd) Wd.intro(tl, i);
    uiNodes.forEach((node, n) => {
      if (!node) return;
      tl.fromTo(node, { opacity: 0, '--rise': '14px' }, { opacity: 1, '--rise': '0px', duration: I.uiDuration / 1000, ease, clearProps: 'opacity' }, (I.uiDelays[Math.min(n, I.uiDelays.length - 1)] + Math.max(0, n - I.uiDelays.length + 1) * 80) / 1000);
    });
    this.tl = tl;
  }
}
