/**
 * FlavorNavigation — abas, setas (com o nome do sabor vizinho), contador, autoplay com barra
 * de progresso e pausa, teclado, swipe, ponteiro e link direto por sabor (#id).
 * Não decide a troca: pede ao controlador via onRequest(to, dir, byUser).
 */
import { pad2, now, clamp01 } from './util.js';

export class FlavorNavigation {
  constructor({ config, onRequest, onPointer }) {
    this.C = config;
    this.V = config.variants;
    this.N = this.V.length;
    this.M = config.motion;
    this.onRequest = onRequest;
    this.onPointer = onPointer;
    this.index = 0;
    this.paused = false;
    this.cycleStart = 0;
    this.lastInteraction = -Infinity;
    this.ready = false;
    this.isBusy = () => false;
    this.$ = (id) => document.getElementById(id);
    this.dom = {
      tabs: this.$('tabs'), track: this.$('tabsTrack'), line: this.$('tabsLine'),
      countNow: this.$('countNow'), countTotal: this.$('countTotal'), count: this.$('count'),
      bar: this.$('progressBar'), auto: this.$('auto'),
      cta: this.$('cta'), ctaLabel: this.$('ctaLabel'), ctaFull: this.$('ctaFull'),
      prev: this.$('prev'), next: this.$('next'), prevName: this.$('prevName'), nextName: this.$('nextName'),
      live: this.$('live'), ui: this.$('ui'), stage: this.$('stage'),
    };
    this.tabs = [];
    this.reduce = false;
  }

  build() {
    this.V.forEach((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab ink';
      b.setAttribute('aria-controls', 'slide-' + v.id);
      b.setAttribute('aria-label', v.name);
      b.innerHTML = '<span class="tab-full"></span><span class="tab-short"></span>';
      b.firstChild.textContent = v.tab;
      b.lastChild.textContent = v.short || v.word;
      b.addEventListener('click', () => {
        this.interact();
        if (i !== this.index) this.onRequest(i, i > this.index ? 1 : -1, true);
      });
      this.dom.track.insertBefore(b, this.dom.line);
      this.tabs.push(b);
    });
    this.dom.countTotal.textContent = pad2(this.N);
    this.bind();
  }

  /* ------------------------------------------------------------- estado */

  readUrl() {
    const id = decodeURIComponent(location.hash.replace('#', ''));
    const i = this.V.findIndex((v) => v.id === id);
    if (new URLSearchParams(location.search).get('autoplay') === '0') this.togglePause(true);
    return i >= 0 ? i : 0;
  }

  writeUrl() {
    if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#' + this.V[this.index].id);
  }

  prevOf(i) { return (i - 1 + this.N) % this.N; }
  nextOf(i) { return (i + 1) % this.N; }

  /** estado inicial (sem animação) */
  init(i) {
    this.index = i;
    this.tabs.forEach((t, k) => t.setAttribute('aria-current', k === i ? 'true' : 'false'));
    this.placeLine(false);
    const v = this.V[i];
    this.dom.ctaFull.textContent = v.cta.label;
    this.dom.cta.href = v.cta.href;
    this.dom.countNow.textContent = pad2(i + 1);
    this.setNeighbors(i, false);
  }

  /** início de uma troca: abas e indicador imediatamente (como na referência) */
  activate(i, byUser) {
    this.index = i;
    this.cycleStart = now();
    this.tabs.forEach((t, k) => t.setAttribute('aria-current', k === i ? 'true' : 'false'));
    this.placeLine(!this.reduce);
    if (byUser) this.dom.live.textContent = `${this.V[i].name}, ${i + 1} de ${this.N}`;
  }

  setNeighbors(i, animate) {
    const p = this.V[this.prevOf(i)], n = this.V[this.nextOf(i)];
    this.swap(this.dom.prevName, p.short || p.word, animate);
    this.swap(this.dom.nextName, n.short || n.word, animate);
    this.dom.prev.setAttribute('aria-label', `Sabor anterior: ${p.name}`);
    this.dom.next.setAttribute('aria-label', `Próximo sabor: ${n.name}`);
  }

  /** callbacks disparados quando a borda da varredura alcança cada elemento */
  extrasFor(i) {
    const v = this.V[i], d = this.dom;
    return new Map([
      [d.cta, () => { d.cta.href = v.cta.href; this.swap(d.ctaFull, v.cta.label, true, d.ctaLabel); }],
      [d.count, () => this.swap(d.countNow, pad2(i + 1), true)],
      [d.prev, () => { const p = this.V[this.prevOf(i)]; this.swap(d.prevName, p.short || p.word, true); d.prev.setAttribute('aria-label', `Sabor anterior: ${p.name}`); }],
      [d.next, () => { const n = this.V[this.nextOf(i)]; this.swap(d.nextName, n.short || n.word, true); d.next.setAttribute('aria-label', `Próximo sabor: ${n.name}`); }],
    ]);
  }

  swap(node, text, animate, target) {
    const t = target || node;
    if (!animate || this.reduce || !window.gsap) { node.textContent = text; return; }
    const gsap = window.gsap;
    gsap.killTweensOf(t);
    gsap.timeline()
      .to(t, { yPercent: -60, opacity: 0, duration: 0.17, ease: 'power2.in' })
      .add(() => { node.textContent = text; })
      .fromTo(t, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.32, ease: 'power3.out' });
  }

  placeLine(animate) {
    const tab = this.tabs[this.index];
    if (!tab) return;
    const line = this.dom.line;
    if (!animate) line.style.transition = 'none';
    line.style.width = tab.offsetWidth + 'px';
    line.style.transform = `translateX(${tab.offsetLeft}px)`;
    if (!animate) { void line.offsetWidth; line.style.transition = ''; }
    const nav = this.dom.tabs;
    if (nav.scrollWidth > nav.clientWidth + 1) {
      const target = tab.offsetLeft + this.dom.track.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
      nav.scrollTo({ left: target, behavior: animate ? 'smooth' : 'auto' });
    }
  }

  /* ---------------------------------------------------------- autoplay */

  interact() { this.lastInteraction = now(); }

  togglePause(force) {
    this.paused = typeof force === 'boolean' ? force : !this.paused;
    const a = this.dom.auto;
    a.setAttribute('aria-pressed', String(this.paused));
    a.setAttribute('aria-label', this.paused ? 'Retomar troca automática' : 'Pausar troca automática');
    if (!this.paused) this.cycleStart = now();
  }

  tick() {
    let progress = 0;
    if (this.ready && !this.paused && document.visibilityState === 'visible') {
      const t = now();
      const startAt = Math.max(this.cycleStart, this.lastInteraction + this.M.idleAfterInteraction);
      const busy = this.isBusy();
      progress = busy ? 0 : clamp01((t - startAt) / this.M.autoplay);
      if (!busy && t >= startAt + this.M.autoplay) this.onRequest(this.nextOf(this.index), 1, false);
    }
    const v = Math.round(progress * 400) / 400;
    if (v !== this._bar) { this._bar = v; this.dom.bar.style.transform = `scaleX(${v})`; }
  }

  /* ---------------------------------------------------------- entradas */

  bind() {
    const d = this.dom;
    d.prev.addEventListener('click', () => { this.interact(); this.onRequest(this.prevOf(this.index), -1, true); });
    d.next.addEventListener('click', () => { this.interact(); this.onRequest(this.nextOf(this.index), 1, true); });
    d.auto.addEventListener('click', () => this.togglePause());
    d.cta.addEventListener('click', () => this.interact());
    d.ui.addEventListener('focusin', () => this.interact());

    document.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') { this.interact(); this.onRequest(this.nextOf(this.index), 1, true); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { this.interact(); this.onRequest(this.prevOf(this.index), -1, true); e.preventDefault(); }
    });

    let sx = null, sy = 0;
    d.stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    window.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) > this.M.swipeThreshold && Math.abs(dx) > Math.abs(dy)) {
        this.interact();
        if (dx < 0) this.onRequest(this.nextOf(this.index), 1, true);
        else this.onRequest(this.prevOf(this.index), -1, true);
      }
    });
    window.addEventListener('pointercancel', () => { sx = null; });

    if (this.onPointer && window.matchMedia('(pointer: fine)').matches) {
      window.addEventListener('pointermove', (e) => {
        this.onPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
      }, { passive: true });
      document.addEventListener('pointerleave', () => this.onPointer(0, 0));
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.cycleStart = now(); });
  }
}
