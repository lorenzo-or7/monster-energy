/**
 * Monster Energy · experiência 3D — ponto de entrada.
 *
 * Ordem de montagem:
 *  1. Navegação e assinatura (DOM, sempre disponíveis).
 *  2. WebGL presente? Carrega Three.js sob demanda e monta o primeiro sabor (MonsterWorld).
 *     Sem WebGL, ou se algo falhar, a experiência segue no modo 2D (latas em imagem + arte vetorial).
 *  3. Palco DOM, tipografia, tema e coreografia; impostores 3D para os cantos desfocados.
 *  4. Abertura; demais sabores carregados em segundo plano.
 */
import { CONFIG } from './config.js';
import { hasWebGL, now } from './core/util.js';
import { MonsterStage } from './core/stage.js';
import { MonsterTypography } from './core/typography.js';
import { DynamicTheme } from './core/theme.js';
import { FlavorNavigation } from './core/navigation.js';
import { FlavorTransition } from './core/transition.js';
import { OR7Signature } from './core/signature.js';

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const $ = (id) => document.getElementById(id);
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('tempo esgotado')), ms))]);

const app = { world: null, stage: null, nav: null, transition: null, ready: false, pending: false, mode: '2d' };

function setLoader(p) {
  const bar = $('loaderBar');
  if (bar) bar.style.transform = `scaleX(${Math.max(0.04, Math.min(1, p))})`;
}

/** Sabor pronto para entrar em cena: modelo 3D montado e cantos renderizados. */
const prepared = new Map();
function prepare(i) {
  if (!app.world) return Promise.resolve();
  if (!prepared.has(i)) {
    prepared.set(i, (async () => {
      await app.world.ensure(i);
      const v = CONFIG.variants[i];
      try {
        const urls = await app.world.corners(v);
        urls.forEach((u, k) => app.stage.setCornerImage(i, k, u));
      } catch (e) { console.warn('[monster] cantos 3D indisponíveis para', v.id, e); }
    })());
  }
  return prepared.get(i);
}

async function request(to, dir, byUser) {
  const { transition, nav, world } = app;
  if (!app.ready || app.pending || transition.busy || to === nav.index) return;
  if (world) {
    app.pending = true;
    try { await prepare(to); } finally { app.pending = false; }
  }
  const from = nav.index;
  if (!transition.go(from, to, dir, nav.extrasFor(to))) return;
  nav.activate(to, byUser);
}

async function boot() {
  const gsap = window.gsap;
  const V = CONFIG.variants;
  setLoader(0.1);

  new OR7Signature(CONFIG.brand).apply();
  const nav = (app.nav = new FlavorNavigation({
    config: CONFIG,
    onRequest: (to, dir, byUser) => request(to, dir, byUser),
    onPointer: (x, y) => { if (app.world) app.world.setPointer(x, y); },
  }));
  nav.build();
  const first = nav.readUrl();

  // tipografia e layout antes do 3D (a câmera depende do enquadramento)
  const fontsReady = document.fonts
    ? Promise.all([
        document.fonts.load('400 100px "Pirata One"'),
        document.fonts.load('800 30px "Big Shoulders Display"'),
        document.fonts.load('500 16px Barlow'),
        document.fonts.load('600 16px "Barlow Condensed"'),
      ]).catch(() => {})
    : Promise.resolve();

  const want3d = params.get('mode') !== '2d' && hasWebGL();
  const probeStage = new MonsterStage({ config: CONFIG, back: $('stage'), front: $('stageFront'), mode: '3d' });
  if (want3d) {
    try {
      setLoader(0.25);
      const { MonsterWorld } = await withTimeout(import('./three/world.js'), 15000);
      setLoader(0.55);
      const world = new MonsterWorld({ canvas: $('gl'), config: CONFIG });
      await withTimeout(world.init(first), 15000);
      performance.mark('monster:world');
      world.layout(probeStage.layout());
      app.world = world;
      app.mode = '3d';
      setLoader(0.8);
    } catch (e) {
      console.warn('[monster] modo 3D indisponível, seguindo em 2D:', e);
      try { if (app.world) app.world.dispose(); } catch (err) { /* nada */ }
      app.world = null;
    }
  }
  root.classList.add(app.mode === '3d' ? 'is-3d' : 'is-2d');

  const stage = (app.stage = new MonsterStage({ config: CONFIG, back: $('stage'), front: $('stageFront'), mode: app.mode }));
  stage.build();
  const typo = new MonsterTypography(CONFIG.scene);
  const theme = new DynamicTheme(V);
  const transition = (app.transition = new FlavorTransition({ config: CONFIG, stage, theme, world: app.world }));

  const applyReduce = () => {
    const r = mqReduce.matches || params.get('motion') === 'reduce';
    transition.reduce = r; nav.reduce = r;
    if (app.world) app.world.reduce = r;
    root.classList.toggle('reduce-motion', r);
  };
  applyReduce();
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', applyReduce);

  const layout = () => {
    const geo = stage.layout();
    typo.layout(stage.words(), geo.u, geo.mobile, geo.vw);
    if (app.world) app.world.layout(geo);
    nav.placeLine(false);
  };
  let raf = 0;
  const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); };
  window.addEventListener('resize', onResize);
  if (stage.mqMobile.addEventListener) stage.mqMobile.addEventListener('change', onResize);

  theme.applyAll(V[first]);
  nav.init(first);
  await withTimeout(fontsReady, 4000).catch(() => {});
  typo.measure();
  layout();

  if (app.world) {
    await prepare(first);        // cantos do primeiro sabor antes da abertura
    app.world.start();
  }
  setLoader(1);

  transition.onSettled = () => nav.writeUrl();
  nav.isBusy = () => transition.busy || app.pending;
  if (gsap) gsap.ticker.add(() => nav.tick());

  performance.mark('monster:intro');
  transition.intro(first, [$('brand'), $('tabs'), $('meta'), $('prev'), $('cta'), $('next'), $('signature')]);
  app.ready = true;
  nav.ready = true;
  nav.cycleStart = now() + CONFIG.motion.intro.duration;

  if (app.world) {
    // demais sabores em segundo plano, começando pelo próximo da fila do autoplay
    // a montagem de um sabor é um bloco síncrono (~dezenas de ms): nunca durante abertura ou troca
    const idle = () => new Promise((ok) => (window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 600 }) : setTimeout(ok, 120)));
    const calm = async () => {
      for (;;) {
        await idle();
        if (!transition.tl && !app.pending) return;
        await new Promise((ok) => setTimeout(ok, 200));
      }
    };
    (async () => {
      await new Promise((ok) => setTimeout(ok, CONFIG.motion.intro.duration + 300));
      for (let d = 1; d < V.length; d++) { await calm(); await prepare((first + d) % V.length); }
    })();
  }

  // API pública (integrações e QA)
  window.MonsterSlider = {
    get index() { return nav.index; },
    get mode() { return app.mode; },
    next: () => request(nav.nextOf(nav.index), 1, true),
    prev: () => request(nav.prevOf(nav.index), -1, true),
    goTo: (idOrIndex) => {
      const i = typeof idOrIndex === 'number' ? idOrIndex : V.findIndex((v) => v.id === idOrIndex);
      if (i >= 0 && i !== nav.index) return request(i, i > nav.index ? 1 : -1, true);
    },
    pause: () => nav.togglePause(true),
    resume: () => nav.togglePause(false),
    timeline: () => transition.tl,
    render: () => app.world && app.world.render(),
    world: app.world,
  };
  if (params.get('debug') === 'perf') import('./core/perfhud.js').then((m) => m.mountPerfHUD(app.world));
  window.addEventListener('pagehide', () => { if (app.world) app.world.stop(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted && app.world) app.world.start(); });
}

boot().catch((e) => {
  console.error('[monster] falha ao iniciar', e);
  root.classList.remove('is-loading');
});
