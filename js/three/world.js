/**
 * MonsterWorld — a cena WebGL única da experiência.
 *
 *  · Um só canvas entre o palco de fundo (DOM) e a camada de cantos (DOM).
 *  · Câmera calibrada para que o plano da lata coincida com o quadro 1440×900 da referência:
 *    1 unidade = 1 px de design. Palavra, sombras e peças DOM continuam alinhadas ao 3D.
 *  · Cada sabor é montado sob demanda (lata + ingredientes) e só os sabores em cena são desenhados.
 *  · A varredura da referência é reproduzida em 3D por planos de corte que passam pela câmera
 *    e pela borda do wipe: lata antiga e nova nunca se sobrepõem.
 */
import * as THREE from 'three';
import { AtmosphereFX } from './atmosphere.js';
import { MonsterCan3D } from './can.js';
import { IngredientField3D, createIngredient, disposeObject, setIceRefraction } from './ingredients.js';
import { pieceGeometry } from '../core/util.js';
import { ART_RATIO } from '../art.js';

const rad = THREE.MathUtils.degToRad;
const SIZE_FIT = 0.88;          // a arte 2D ocupava ~88% da caixa; mantém a mesma presença

export class MonsterWorld {
  constructor({ canvas, config }) {
    this.canvas = canvas;
    this.C = config;
    this.S = config.scene;
    this.M = config.motion;
    this.slots = [];
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.reduce = false;
    this.lost = false;
    this.geo = null;
    this.quality = { scale: 1, samples: 0, sum: 0 };
    this.tick = this.tick.bind(this);
    this.basis = { right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0), back: new THREE.Vector3(0, 0, 1) };
  }

  async init(first) {
    // em telas de alta densidade o próprio DPR já suaviza as bordas: MSAA ali só custa banda de memória
    const aa = (window.devicePixelRatio || 1) < 1.5;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: aa, powerPreference: 'high-performance' }));
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.localClippingEnabled = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.S.camera.fov, 1, 10, 20000);
    this.atmo = new AtmosphereFX(r, this.scene);
    this.loader = new THREE.TextureLoader();
    // aparelhos de toque com tela pequena: pula efeitos de detalhe fino (condensação)
    this.lowPower = window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
    if (this.C.variants.some((v) => v.pieces.some((p) => p.art === 'ice'))) this.buildIceRefraction();

    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.scene.environment = this.atmo.buildEnvironment();
    });

    const res = await fetch(this.C.render.labels);
    if (!res.ok) throw new Error('labels.json indisponível');
    this.labels = await res.json();

    this.C.variants.forEach((v, i) => {
      const root = new THREE.Group();
      root.visible = false;
      root.name = 'variant-' + v.id;
      const canGroup = new THREE.Group(), canPivot = new THREE.Group();
      canGroup.add(canPivot);
      root.add(canGroup);
      this.scene.add(root);
      this.slots.push({
        v, i, root, canGroup, canPivot, can: null, field: null, ready: null,
        plane: new THREE.Plane(new THREE.Vector3(0, 0, 0), 1),
        par: { can: 0, fruit: 0 },
        cm: { yaw: 0, shift: 0, scale: 1, lean: 0 },
        canBase: new THREE.Vector3(),
      });
    });
    await this.ensure(first);
    this.atmo.set(this.C.variants[first]);
  }

  /** Monta o sabor i (carrega a textura do rótulo); idempotente. */
  ensure(i) {
    const s = this.slots[i];
    if (s.ready) return s.ready;
    s.ready = (async () => {
      const v = s.v;
      const meta = this.labels[v.can.key];
      const load = (url) => this.loader.loadAsync(url).catch(() => { console.warn('[monster] textura indisponível:', url); return null; });
      const [tex, orm] = await Promise.all([load(v.can.label), load(v.can.label.replace(/\.webp$/, '-orm.webp'))]);
      s.can = new MonsterCan3D({
        profile: meta.profile, fLabel: meta.fLabel, label: tex, orm,
        height: this.S.can.height, ratio: this.S.can.heightOverR,
        colors: { lid: v.can.lid, tab: v.can.tab, seam: v.can.seam, fill: meta.fill },
        finish: v.can.finish, anisotropy: this.renderer.capabilities.getMaxAnisotropy(),
        condensation: !!v.can.condensation && !this.lowPower,
      });
      s.can.setClip(s.plane);
      s.canPivot.add(s.can.group);
      s.field = new IngredientField3D(v, this.S, this.S.depth);
      s.field.setClip(s.plane);
      s.root.add(s.field.group);
      if (this.geo) this.layoutSlot(s);
      // texturas geradas de forma assíncrona (ex.: corte do morango) precisam existir antes do envio
      if (s.field.ready) await s.field.ready;
      // compila os shaders deste sabor sem bloquear a página (KHR_parallel_shader_compile)
      await this.renderer.compileAsync(this.scene, this.camera);
      // envia as texturas à GPU agora: era isso que travava o primeiro quadro de cada sabor
      this.uploadTextures(s.root);
    })();
    return s.ready;
  }

  /**
   * Gelo: sem refração real (o fundo é DOM), o gelo refrata um estúdio claro no tom do Ultra White,
   * renderizado uma única vez em cube map de 256 px.
   */
  buildIceRefraction() {
    const env = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color('#d9e4ea'), side: THREE.BackSide }));
    env.add(room);
    const strip = (w, h, x, y, z, k, hex = 0xffffff) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    // softboxes claras + bandeiras negras: o contraste é o que faz o gelo parecer transparente
    strip(2, 11, -7, 0.5, 3, 3.2); strip(1.2, 11, 7, 0.4, 2, 2.2); strip(9, 3, 0, 6.8, 0.5, 2);
    strip(1.6, 12, -3.5, 0, 8, 1, 0x1a2530); strip(1.1, 12, 4.5, 0, 7, 1, 0x1a2530); strip(12, 1.2, 0, -5.5, 6, 1, 0x2a3640);
    strip(1.4, 12, 8, 0, -4, 1, 0x223040);
    const rt = new THREE.WebGLCubeRenderTarget(256);
    rt.texture.mapping = THREE.CubeRefractionMapping;
    const cam = new THREE.CubeCamera(0.1, 100, rt);
    env.add(cam);
    cam.update(this.renderer, env);
    env.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    this.iceRT = rt;
    setIceRefraction(rt.texture);
  }

  uploadTextures(root) {
    const seen = new Set();
    root.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const k of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'alphaMap', 'emissiveMap', 'clearcoatNormalMap']) {
          const t = m[k];
          if (t && !seen.has(t)) { seen.add(t); this.renderer.initTexture(t); }
        }
      }
    });
  }

  /* ------------------------------------------------------------- layout */

  layout(geo) {
    this.geo = geo;
    this.dirty = true;
    const { u, fy, vw, vh, mobile } = geo;
    const cap = mobile ? this.C.render.mobileMaxDpr : this.C.render.maxDpr;
    const dpr = Math.max(this.C.render.minDpr, Math.min(window.devicePixelRatio || 1, cap) * this.quality.scale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(vw, vh, false);
    const fov = this.S.camera.fov, p = rad(this.S.camera.pitch);
    const visH = vh / u;
    const D = visH / 2 / Math.tan(rad(fov) / 2);
    this.D = D;
    const cam = this.camera;
    cam.fov = fov;
    cam.aspect = vw / vh;
    cam.near = D * 0.25;
    cam.far = D * 4;
    cam.position.set(0, D * Math.sin(p), D * Math.cos(p));
    cam.up.set(0, 1, 0);
    cam.lookAt(0, 0, 0);
    cam.setViewOffset(vw, vh, 0, -fy, vw, vh);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.basis.up.set(0, Math.cos(p), -Math.sin(p));
    this.basis.back.set(0, Math.sin(p), Math.cos(p));
    for (const s of this.slots) if (s.can) this.layoutSlot(s);
  }

  toWorld(x, y, z, out = new THREE.Vector3()) {
    const b = this.basis;
    return out.set(0, 0, 0).addScaledVector(b.right, x - 720).addScaledVector(b.up, 450 - y).addScaledVector(b.back, z);
  }

  layoutSlot(s) {
    const mobile = this.geo.mobile, SC = this.S.can;
    // no celular algumas peças saem: menos objetos, leitura mais limpa e menos custo
    for (const it of s.field.items) it.anchor.visible = !(mobile && it.p.mobileHide);
    this.toWorld(SC.centerX, SC.centerY, 0, s.canBase);
    for (const it of s.field.items) {
      const g = pieceGeometry(it.p, this.S.mobileSlots);
      const cx = mobile ? g.mcx : g.cx, cy = mobile ? g.mcy : g.cy, w = mobile ? g.mw : g.w;
      const ratio = ART_RATIO[it.p.art] || 1;
      const size = Math.max(w, w / ratio) * SIZE_FIT;
      const z = it.z * (mobile ? 0.6 : 1);
      it.base = this.toWorld(cx, cy, z);
      it.baseScale = (size * (this.D - z)) / this.D;   // compensa a perspectiva: mesmo tamanho aparente da composição
      it.depth = z;
    }
  }

  /* ------------------------------------------------------------- estado */

  show(i, on) { this.slots[i].root.visible = on; }

  setCurrent(i) {
    this.dirty = true;
    this.slots.forEach((s, k) => {
      s.root.visible = k === i;
      this.setClip(k, null);
      s.par.can = s.par.fruit = 0;
      s.cm.yaw = 0; s.cm.shift = 0; s.cm.scale = 1; s.cm.lean = 0;
      if (s.field) for (const it of s.field.items) Object.assign(it.tw, { z: 0, rx: 0, ry: 0, s: 1 });
    });
    this.current = i;
  }

  setClip(i, keep, ndcX) {
    const pl = this.slots[i].plane;
    if (!keep) { pl.normal.set(0, 0, 0); pl.constant = 1; return; }
    const cam = this.camera, v = this._clipV || (this._clipV = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
    v[0].set(ndcX, -1, 0.5).unproject(cam);
    v[1].set(ndcX, 1, 0.5).unproject(cam);
    pl.setFromCoplanarPoints(cam.position, v[0], v[1]);
    v[2].set(ndcX - 0.3, 0, 0.5).unproject(cam);
    if ((keep === 'left') !== pl.distanceToPoint(v[2]) > 0) pl.negate();
  }

  /** px de tela → unidades de design no plano da lata */
  setParallax(i, part, px) { this.slots[i].par[part] = px / this.geo.u; }

  /* ---------------------------------------------------- coreografia (GSAP) */

  /**
   * Profundidade segura atrás da lata: o cilindro ocupa z ∈ [−R, R]; uma peça de tamanho s
   * só cruza a lata sem tocá-la se estiver além de −(R + s/2).
   */
  safeDepth(it) { return -(this.S.can.height / this.S.can.heightOverR + it.baseScale * 0.6 + 40) - (it.depth || 0); }

  begin(from, to, dir) {
    const A = this.slots[from], B = this.slots[to], C = this.M.can;
    A.root.visible = true; B.root.visible = true;
    B.cm.yaw = dir * rad(C.enterTurn);
    B.cm.shift = 0; B.cm.scale = C.settleScale; B.cm.lean = dir * rad(3);
    B.field.items.forEach((it, k) => {
      const r = Math.sin((k + 1) * 12.9898 + to) * 43758.5453; const f = r - Math.floor(r);
      // as peças chegam pelo lado de entrada; as que cruzam a área da lata vêm por trás dela
      it.crosses = it.side === -dir;
      Object.assign(it.tw, { z: this.safeDepth(it) - f * 60, rx: (f - 0.5) * 0.9, ry: dir * (0.5 + f * 0.4), s: 1 });
    });
  }

  choreograph(tl, from, to, dir) {
    const A = this.slots[from], B = this.slots[to], C = this.M.can, I = this.M.ingredients;
    // saída com peso: leve antecipação no sentido contrário, depois o giro e o deslocamento
    tl.to(A.cm, { yaw: dir * rad(3), duration: 0.14, ease: 'sine.out' }, 0);
    tl.to(A.cm, { yaw: -dir * rad(C.exitTurn), duration: C.exitDuration, ease: 'power2.inOut' }, 0.12);
    tl.to(A.cm, { shift: -dir * C.exitShift, lean: -dir * rad(2.5), duration: C.exitDuration + 0.1, ease: 'power2.in' }, 0.06);
    A.field.items.forEach((it) => {
      // recuam para trás da lata antes que a deriva as aproxime dela
      tl.to(it.tw, { z: this.safeDepth(it), ry: -dir * I.spin, duration: C.exitDuration, ease: 'power2.in' }, 0);
    });
    tl.to(B.cm, { yaw: 0, duration: C.enterDuration, ease: 'power3.out' }, C.enterDelay);
    tl.to(B.cm, { lean: 0, duration: C.enterDuration * 1.1, ease: 'power2.out' }, C.enterDelay + 0.1);
    tl.to(B.cm, { scale: 1, duration: C.enterDuration * 0.9, ease: 'power2.out' }, C.enterDelay + 0.22);
    B.field.items.forEach((it, k) => {
      // quem cruza a lata só avança ao plano final quando a paralaxe já o levou para fora dela (k ≈ 0,85)
      const at = it.crosses ? 0.84 : I.enterDelay + k * I.stagger;
      tl.to(it.tw, { rx: 0, ry: 0, duration: I.enterDuration, ease: 'power3.out' }, I.enterDelay + k * I.stagger);
      tl.to(it.tw, { z: 0, duration: I.enterDuration * (it.crosses ? 0.8 : 1), ease: 'power3.out' }, at);
    });
    this.atmo.tweenTo(tl, B.v, 0.28, 0.72);
    this.atmo.choreograph(tl, dir, this.M);
  }

  /** chamada a cada quadro da varredura */
  wipe(from, to, dir, c) {
    const ndc = dir > 0 ? 1 - 2 * c : 2 * c - 1;
    this.setClip(from, dir > 0 ? 'left' : 'right', ndc);
    this.setClip(to, dir > 0 ? 'right' : 'left', ndc);
  }

  end(from, to) {
    const A = this.slots[from];
    A.root.visible = false;
    A.cm.yaw = 0; A.cm.shift = 0; A.cm.scale = 1; A.cm.lean = 0;
    A.par.can = A.par.fruit = 0;
    for (const it of A.field.items) Object.assign(it.tw, { z: 0, rx: 0, ry: 0, s: 1 });
    this.setClip(from, null);
    this.setClip(to, null);
    this.current = to;
  }

  intro(tl, i) {
    const s = this.slots[i], I = this.M.ingredients;
    // a abertura entra pela direita (como a referência): mesmo giro limitado à área coberta pela foto
    s.cm.yaw = rad(this.M.can.enterTurn); s.cm.scale = 1.04; s.cm.lean = rad(3);
    tl.to(s.cm, { yaw: 0, duration: 1.6, ease: 'power3.out' }, 0.05);
    tl.to(s.cm, { scale: 1, lean: 0, duration: 1.4, ease: 'power2.out' }, 0.2);
    s.field.items.forEach((it, k) => {
      // as peças da esquerda cruzam a lata vindo da direita: entram por trás e só avançam no fim
      Object.assign(it.tw, { z: this.safeDepth(it), rx: 0.5 - k * 0.2, ry: 0.6 });
      tl.to(it.tw, { rx: 0, ry: 0, duration: 1.2, ease: 'power3.out' }, 0.12 + k * 0.06);
      tl.to(it.tw, { z: 0, duration: 1.0, ease: 'power3.out' }, it.side < 0 ? 0.62 : 0.15 + k * 0.06);
    });
    this.atmo.state.envRot = 1.3;
    tl.to(this.atmo.state, { envRot: 0, duration: 1.9, ease: 'power2.out' }, 0);
  }

  /* ---------------------------------------------------------- impostores */

  /**
   * Cantos desfocados: renderiza cada peça grande do sabor v isolada e devolve as imagens.
   * Compila de forma assíncrona; o desenho usa o canvas principal e a cena é redesenhada
   * na mesma tarefa, então nenhum quadro vazio chega à tela.
   */
  async corners(v, size = 300) {
    const items = v.pieces.filter((p) => p.layer === 'corner').map((p) => {
      const obj = createIngredient(p.art, v.art[p.art], p.seed).object;
      obj.rotation.z = rad(p.rot || 0);
      obj.rotation.y = 0.35;
      if (p.mirror) obj.scale.x *= -1;
      obj.visible = false;
      return obj;
    });
    const tmp = new THREE.Group();
    items.forEach((o) => tmp.add(o));
    this.scene.add(tmp);
    await this.renderer.compileAsync(this.scene, this.camera);

    // margem em volta do objeto para o desfoque gravado não ser cortado (o DOM amplia 132% para compensar)
    const E = 0.79;
    const cam = new THREE.OrthographicCamera(-E, E, E, -E, -10, 10);
    cam.position.copy(this.basis.back).multiplyScalar(5);
    cam.lookAt(0, 0, 0);
    const r = this.renderer, dpr = r.getPixelRatio();
    const corners = v.pieces.filter((p) => p.layer === 'corner');
    const snap = this.atmo.snapshot();
    this.atmo.set(v);
    this.atmo.frame();
    const env = this.scene.environmentRotation.y;
    this.scene.environmentRotation.y = 0;
    const hidden = this.slots.map((s) => s.root.visible);
    this.slots.forEach((s) => (s.root.visible = false));
    const prevVp = r.getViewport(new THREE.Vector4());
    const urls = items.map((obj, k) => {
      obj.visible = true;
      r.setScissorTest(true);
      r.setViewport(0, 0, size, size);
      r.setScissor(0, 0, size, size);
      r.clear();
      r.render(this.scene, cam);
      const out = document.createElement('canvas');
      out.width = out.height = Math.round(size * Math.min(dpr, 1.5));
      const ctx = out.getContext('2d');
      // mesmo desfoque que o CSS aplicava (9 px de design sobre a largura da peça), agora gravado uma vez
      const blur = (9 * (0.6 / E) * out.width) / (corners[k].w || 250);
      let preblurred = false;
      if ('filter' in ctx) { ctx.filter = `blur(${blur.toFixed(1)}px)`; preblurred = ctx.filter.startsWith('blur'); }
      ctx.drawImage(this.canvas, 0, this.canvas.height - size * dpr, size * dpr, size * dpr, 0, 0, out.width, out.height);
      obj.visible = false;
      let url = out.toDataURL('image/webp', 0.86);
      if (!url.startsWith('data:image/webp')) url = out.toDataURL('image/png');
      return { url, preblurred };
    });
    r.setScissorTest(false);
    r.setViewport(prevVp);
    this.slots.forEach((s, k) => (s.root.visible = hidden[k]));
    this.scene.environmentRotation.y = env;
    this.atmo.restore(snap);
    this.scene.remove(tmp);
    disposeObject(tmp);
    this.render();                         // redesenha a cena na mesma tarefa (sem quadro vazio)
    return urls;
  }

  /* ------------------------------------------------------------- quadro */

  setPointer(x, y) { this.pointer.tx = x; this.pointer.ty = y; if (!this.reduce) this.dirty = true; }

  update(t) {
    const P = this.pointer, C = this.M.can;
    const k = this.reduce ? 1 : 0.06;
    P.x += (P.tx - P.x) * k;
    P.y += (P.ty - P.y) * k;
    this.atmo.pointer(this.reduce ? 0 : P.x, this.reduce ? 0 : P.y);
    const time = this.reduce ? 0 : t;
    const right = this.basis.right, up = this.basis.up, back = this.basis.back;
    for (const s of this.slots) {
      if (!s.root.visible || !s.can) continue;
      const sway = rad(C.idleSway) * Math.sin(time * 0.9);
      s.canPivot.rotation.set(rad(C.pointerPitch) * -P.y, s.cm.yaw + sway + rad(C.pointerYaw) * P.x, s.cm.lean || 0);
      s.canPivot.scale.setScalar(s.cm.scale);
      s.canGroup.position.copy(s.canBase).addScaledVector(right, s.par.can + s.cm.shift);
      s.field.group.position.copy(right).multiplyScalar(s.par.fruit);
      for (const it of s.field.items) {
        if (!it.base) continue;
        const a = it.amb;
        it.anchor.position.copy(it.base).addScaledVector(right, -P.x * it.depth * 0.08).addScaledVector(up, P.y * it.depth * 0.05);
        it.anchor.scale.setScalar(it.baseScale * it.tw.s);
        it.motion.position.copy(back).multiplyScalar(it.tw.z / it.baseScale);   // dentro da âncora escalada
        it.motion.rotation.set(it.tw.rx, it.tw.ry, 0);
        it.spin.position.copy(up).multiplyScalar((a.amp / it.baseScale) * Math.sin((time * Math.PI * 2) / a.period + a.phase));
        if (it.kind === 'spin') it.spin.rotation.set(a.ox + time * a.sx, a.oy + time * a.sy, a.tilt * Math.sin(time * 0.7 + a.phase));
        else if (it.kind === 'sway') it.spin.rotation.set(0.25 * Math.sin(time * 0.5 + a.ox), a.oy + time * a.sy * 0.6, a.tilt * Math.sin(time * 0.6 + a.phase));
        else it.spin.rotation.set(0.16 * Math.sin(time * 0.55 + a.ox), 0.32 * Math.sin(time * 0.42 + a.oy), a.tilt * Math.sin(time * 0.6 + a.phase));
      }
    }
  }

  render(t = performance.now() / 1000) {
    if (this.lost || !this.geo) return;
    this.update(t);
    this.atmo.frame();
    this.renderer.render(this.scene, this.camera);
  }

  /** gsap.ticker: (tempo em s, delta em ms). Com movimento reduzido, só redesenha quando algo muda. */
  tick(time, delta) {
    if (this.reduce && !this.dirty) return;
    this.dirty = false;
    this.render(time);
    if (!this.C.render.adaptive || document.visibilityState !== 'visible') return;
    const q = this.quality;
    if (delta > 0 && delta < 250) { q.sum += delta; q.samples++; }
    if (q.samples >= 120) {
      const avg = q.sum / q.samples;
      q.sum = 0; q.samples = 0;
      if (avg > 21 && this.renderer.getPixelRatio() > this.C.render.minDpr + 0.01) {
        q.scale = Math.max(0.5, q.scale - 0.2);
        this.layout(this.geo);
      }
    }
  }

  start() { window.gsap.ticker.add(this.tick); }

  stop() { window.gsap.ticker.remove(this.tick); }

  dispose() {
    this.stop();
    for (const s of this.slots) {
      if (s.can) s.can.dispose();
      if (s.field) s.field.dispose();
    }
    this.atmo.dispose();
    if (this.iceRT) this.iceRT.dispose();
    this.renderer.dispose();
  }
}
