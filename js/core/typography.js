/**
 * MonsterTypography — palavra monumental atrás da lata.
 * Mede a fonte carregada (altura das maiúsculas e linha de base), encaixa cada palavra
 * no quadro (regra da referência para palavras longas) e mantém todas na mesma linha de capitulares.
 */
export class MonsterTypography {
  constructor(scene) {
    this.scene = scene;
    this.W = scene.word;
    this.metrics = { cap: 0.72, base: 0.86 };
    this.adv = new Map();
    this.probe = null;
  }

  measure() {
    this.adv.clear();
    if (!this.probe) {
      this.probe = document.createElement('div');
      this.probe.className = 'word';
      this.probe.setAttribute('aria-hidden', 'true');
      this.probe.style.cssText = 'position:absolute;left:-99999px;top:0;right:auto;font-size:100px;visibility:hidden;';
      document.body.appendChild(this.probe);
    }
    const p = this.probe;
    p.style.letterSpacing = '0';
    p.innerHTML = '<span style="display:inline-block;width:0;height:0;vertical-align:baseline"></span>H';
    const base = (p.firstChild.getBoundingClientRect().top - p.getBoundingClientRect().top) / 100;
    if (base > 0.5 && base < 1.3) this.metrics.base = base;
    try {
      const family = getComputedStyle(p).fontFamily;
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = `${getComputedStyle(p).fontWeight} 100px ${family}`;
      const cap = ctx.measureText('H').actualBoundingBoxAscent / 100;
      if (cap > 0.5 && cap < 0.95) this.metrics.cap = cap;
    } catch (e) { /* mantém o padrão */ }
  }

  advance(text, ls) {
    const key = text + '|' + ls;
    if (this.adv.has(key)) return this.adv.get(key);
    const p = this.probe;
    p.textContent = text;
    p.style.letterSpacing = ls + 'em';
    const w = p.getBoundingClientRect().width - ls * 100;
    this.adv.set(key, w);
    return w;
  }

  /** tune (opcional, por palavra): { size, tracking, trackingTight, y } */
  fit(text, maxInk, fitInk, tune = {}) {
    const size = tune.size || this.W.size;
    const tr = tune.tracking != null ? tune.tracking : this.W.tracking;
    const trT = tune.trackingTight != null ? tune.trackingTight : this.W.trackingTight;
    if ((this.advance(text, tr) * size) / 100 <= maxInk) return { size, ls: tr };
    return { size: Math.min(size, (fitInk / this.advance(text, trT)) * 100), ls: trT };
  }

  /** words: [{ node, text, tune }] */
  layout(words, u, mobile, vw) {
    const visible = Math.min(this.scene.frame[0], vw / u) * this.W.mobileFit;
    for (const w of words) {
      const t = w.tune || {};
      const f = mobile ? this.fit(w.text, visible * 0.95, visible, t) : this.fit(w.text, this.W.maxInk, this.W.fitInk, t);
      const F = f.size;
      const baseline = this.scene.capLine + (t.y || 0) + (this.metrics.cap * F) / 2;
      const top = baseline - this.metrics.base * F;
      w.node.style.fontSize = (F * u).toFixed(2) + 'px';
      w.node.style.top = (top * u).toFixed(2) + 'px';
      w.node.style.letterSpacing = f.ls + 'em';
      w.node.style.textIndent = f.ls + 'em';
    }
  }
}
