/**
 * DynamicTheme — identidade cromática por sabor.
 * Aplica tokens no documento e vira a cor da interface elemento a elemento
 * no instante em que a borda da varredura passa por cada um.
 */
export class DynamicTheme {
  constructor(variants) {
    this.variants = variants;
    this.meta = document.querySelector('meta[name="theme-color"]');
    this.job = null;
  }

  nodes() { return Array.from(document.querySelectorAll('.ui .ink')); }

  applyInk(node, v) {
    node.style.setProperty('--ink', v.colors.ink);
    node.style.setProperty('--ink-shadow', v.colors.inkShadow);
    node.style.setProperty('--accent', v.colors.accent);
  }

  applyAll(v) {
    this.nodes().forEach((n) => this.applyInk(n, v));
    this.setDocument(v);
  }

  setDocument(v) {
    if (this.meta) this.meta.setAttribute('content', v.colors.theme);
    document.body.style.backgroundColor = v.colors.bg;
    document.documentElement.style.setProperty('--active-bg', v.colors.bg);
  }

  /** extras: Map(node → callback) executado quando aquele nó vira */
  prepare(v, dir, extras) {
    const vw = window.innerWidth;
    const list = this.nodes().map((node) => {
      const r = node.getBoundingClientRect();
      return { node, x: r.left + r.width / 2, done: false };
    });
    this.job = { v, dir, vw, list, extras: extras || new Map() };
  }

  update(cov) {
    const j = this.job;
    if (!j) return;
    const edge = j.dir > 0 ? (1 - cov) * j.vw : cov * j.vw;
    for (const item of j.list) {
      if (item.done) continue;
      if (j.dir > 0 ? edge <= item.x : edge >= item.x) this.flip(item);
    }
  }

  flip(item) {
    const j = this.job;
    item.done = true;
    this.applyInk(item.node, j.v);
    const fn = j.extras.get(item.node);
    if (fn) fn();
  }

  complete() {
    const j = this.job;
    if (!j) return;
    for (const item of j.list) if (!item.done) this.flip(item);
    this.setDocument(j.v);
    this.job = null;
  }
}
