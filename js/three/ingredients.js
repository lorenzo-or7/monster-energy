/**
 * IngredientField3D — elementos tridimensionais de cada sabor (V3).
 *
 * Direção por sabor (modelos próprios, sem bancos de terceiros):
 *  · Original      lâminas rasgadas de energia (vidro verde translúcido com núcleo) + fio de líquido
 *  · Ultra White   gelo derretido com relevo fosco, fraturas e bolhas; cristais; microgotas
 *  · Ultra Violet  fitas de cetim e gavinhas metálicas (os arabescos da lata) + fio de líquido violeta
 *  · Dreams        morangos com sementes 3D instanciadas, sépalas serrilhadas e corte anatômico
 *  · Mango Loco    fatia de manga com casca, cubos fibrosos, fio de suco e cempasúchil
 * Tudo sob a mesma luz da lata (AtmosphereFX); emissivo só onde o conceito pede (núcleo de energia).
 * São recursos visuais conceituais, não declarações sobre a composição dos produtos.
 *
 * Cada fábrica devolve { object, kind } com o objeto normalizado (maior dimensão em X/Y = 1).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BERRY_OUTLINE } from '../art.js';

/* ------------------------------------------------------------ utilitários */

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash3(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const col = (h) => new THREE.Color(h);
const mixC = (a, b, t) => col(a).lerp(col(b), t);

function normalize(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  obj.position.sub(center);
  const outer = new THREE.Group();
  outer.add(obj);
  outer.scale.setScalar(1 / Math.max(size.x, size.y, 1e-6));
  return outer;
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/** normal map de relevo fino (geada, poros) a partir de ruído — compartilhado */
const shared = {};
function microNormal(key, scale, strength) {
  if (shared[key]) return shared[key];
  const S = 128, [c, g] = canvas(S, S), img = g.createImageData(S, S);   // 128 px repetidos: mesmo relevo, 4× mais barato
  const h = (x, y) => vnoise((x / S) * scale, (y / S) * scale, 0.5, 7) * 0.7 + vnoise((x / S) * scale * 3.1, (y / S) * scale * 3.1, 1.5, 9) * 0.3;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (h((x + 1) % S, y) - h((x - 1 + S) % S, y)) * strength, dy = (h(x, (y + 1) % S) - h(x, (y - 1 + S) % S)) * strength;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize(), i = (y * S + x) * 4;
    img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = n.z * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return (shared[key] = tex(c, false));
}

/**
 * Varredura com seção variável ao longo de uma curva.
 * section(t, a) → [x, y] no plano normal/binormal (a = ângulo da seção, 0..2π)
 */
function sweep(curve, segs, radial, section, closedEnds = true) {
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [], uv = [], idx = [];
  const P = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const [x, y] = section(t, a);
      pos.push(P.x + N.x * x + B.x * y, P.y + N.y * x + B.y * y, P.z + N.z * x + B.z * y);
      uv.push(t, j / radial);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ===================================================== ORIGINAL — energia bruta */

/** lasca de energia: vidro verde estilhaçado — contorno angular alongado, entalhe de quebra, bisel nítido */
function blade(c, seed) {
  const r = rng(seed);
  const L = 1, W = 0.2 + r() * 0.08;
  // contorno: ponta afiada à direita, base quebrada à esquerda, um entalhe de fratura na borda
  const pts = [
    [0.5, 0.0], [0.18, W * (0.42 + r() * 0.2)], [-0.06, W * (0.62 + r() * 0.15)], [-0.16, W * 0.32], [-0.24, W * (0.58 + r() * 0.2)],
    [-0.46, W * (0.36 + r() * 0.2)], [-0.5, W * (0.02 + r() * 0.1)], [-0.42, -W * (0.3 + r() * 0.15)], [-0.1, -W * (0.5 + r() * 0.15)], [0.24, -W * (0.28 + r() * 0.1)],
  ].map(([x, y]) => new THREE.Vector2(x * L, y));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.035, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.016, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -0.0175);
  const shell = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({
    color: col(c.mid), roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    sheen: 1, sheenColor: col(c.glow), sheenRoughness: 0.18, transparent: true, opacity: 0.86,
    emissive: col(c.deep), emissiveIntensity: 0.45, specularIntensity: 1, flatShading: true, depthWrite: false,
  }));
  shell.renderOrder = 2;
  // face interna mais escura: dá espessura de vidro e contraste contra a palavra verde
  const inner = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: col(c.deep), roughness: 0.1, transparent: true, opacity: 0.5, side: THREE.BackSide, depthWrite: false }));
  inner.renderOrder = 1;
  const group = new THREE.Group();
  group.add(inner, shell);
  group.rotation.set((r() - 0.5) * 0.5, (r() - 0.5) * 0.9, 0);
  return { object: normalize(group), kind: 'face' };
}

/** fio de líquido com gotas desprendidas (respingo congelado no tempo) — usado em 3 sabores */
function splash(c, seed) {
  const r = rng(seed);
  const pts = [new THREE.Vector3(-0.5, -0.2, 0)];
  for (let k = 1; k < 5; k++) pts.push(new THREE.Vector3(-0.5 + k * 0.22, -0.2 + Math.sin((k / 4) * Math.PI * 0.9) * (0.32 + r() * 0.12), (r() - 0.5) * 0.18));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const R = 0.075 + r() * 0.02, ph = r() * 6;
  const g = sweep(curve, 90, 14, (t, a) => {
    const prof = Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.03 + t * 0.94)), 0.7) * (1 - 0.55 * t) + 0.12;
    const bulge = 1 + 0.22 * Math.sin(t * 24 + ph) * t;                 // ondulação de líquido em movimento
    const rr = R * prof * bulge;
    return [Math.cos(a) * rr, Math.sin(a) * rr * 0.92];
  });
  const mat = new THREE.MeshPhysicalMaterial({
    color: col(c.mid), roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    specularIntensity: 1, sheen: 0.45, sheenColor: col(c.hi), sheenRoughness: 0.25,
    emissive: col(c.deep), emissiveIntensity: 0.1, transparent: true, opacity: 0.94,
  });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(g, mat));
  // gotas que se soltam da ponta, em tamanhos decrescentes
  const end = curve.getPointAt(1), dir = curve.getTangentAt(1);
  const dropG = new THREE.IcosahedronGeometry(1, 3);
  for (let k = 0; k < 3; k++) {
    const d = new THREE.Mesh(dropG, mat);
    const s = R * (0.9 - k * 0.22);
    d.scale.set(s, s, s * 1.25);
    d.position.copy(end).addScaledVector(dir, 0.07 + k * 0.075).add(new THREE.Vector3(0, -k * 0.02, (r() - 0.5) * 0.04));
    d.lookAt(d.position.clone().add(dir));
    group.add(d);
  }
  const start = curve.getPointAt(0);
  const d0 = new THREE.Mesh(dropG, mat);
  d0.scale.setScalar(R * 0.55);
  d0.position.copy(start).addScaledVector(curve.getTangentAt(0), -0.06);
  group.add(d0);
  return { object: normalize(group), kind: 'face' };
}

/* ======================================================= ULTRA WHITE — frio */

function streakTexture() {
  if (shared.streak) return shared.streak;
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  const r = rng(5);
  for (let k = 0; k < 26; k++) {
    g.strokeStyle = `rgba(255,255,255,${0.15 + r() * 0.5})`;
    g.lineWidth = 0.5 + r() * 1.8;
    g.beginPath();
    let x = 30 + r() * 196, y = 20 + r() * 40;
    g.moveTo(x, y);
    for (let s = 0; s < 6; s++) { x += (r() - 0.5) * 40; y += 20 + r() * 20; g.lineTo(x, y); }
    g.stroke();
  }
  return (shared.streak = tex(c, false));
}

/** cube map de refração (estúdio claro), fornecido pelo MonsterWorld; sem ele o gelo usa o material translúcido */
let iceRefraction = null;
export function setIceRefraction(t) { iceRefraction = t; }

function ice(c, seed) {
  const r = rng(seed);
  const g = new RoundedBoxGeometry(1, 0.92 + r() * 0.1, 0.96, 6, 0.11);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {   // derretido: ondulações largas + perda de volume nas arestas
    v.fromBufferAttribute(p, i);
    const n = vnoise(v.x * 2.6 + seed, v.y * 2.6, v.z * 2.6, seed) - 0.5;
    const edge = Math.min(1, (Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z)) / 1.3);
    v.multiplyScalar(1 + n * 0.12 - edge * 0.03);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const frost = microNormal('frost', 10, 6);
  const group = new THREE.Group();
  const back = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: col('#cfeaf6'), roughness: 0.12, transparent: true, opacity: 0.1, side: THREE.BackSide, depthWrite: false }));
  back.renderOrder = 1;
  // fraturas internas e núcleo leitoso
  const crackM = new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: streakTexture(), transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  for (let k = 0; k < 3; k++) {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), crackM);
    q.rotation.set(r() * 3, r() * 3, r() * 3);
    q.position.set((r() - 0.5) * 0.25, (r() - 0.5) * 0.25, (r() - 0.5) * 0.25);
    q.renderOrder = 2;
    group.add(q);
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.2, depthWrite: false }));
  core.scale.set(1.2, 0.9, 1);
  core.renderOrder = 2;
  const bubbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.45, depthWrite: false }), 14);
  const m4 = new THREE.Matrix4();
  for (let k = 0; k < 14; k++) {
    const s = 0.008 + r() * 0.016;
    m4.compose(new THREE.Vector3((r() - 0.5) * 0.7, (r() - 0.5) * 0.66, (r() - 0.5) * 0.66), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    bubbles.setMatrixAt(k, m4);
  }
  bubbles.renderOrder = 3;
  if (iceRefraction) {
    // corpo refrativo: o estúdio aparece distorcido dentro do gelo, como em foto de produto
    const body = new THREE.Mesh(g, new THREE.MeshPhongMaterial({
      color: col('#f4fbff'), envMap: iceRefraction, refractionRatio: 0.76, reflectivity: 0.92,
      shininess: 140, specular: col('#ffffff'), transparent: true, opacity: 0.72, normalMap: frost, normalScale: new THREE.Vector2(0.25, 0.25), depthWrite: false,
    }));
    body.renderOrder = 0;
    group.add(body);
  }
  const front = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({
    color: col('#e6f6fd'), roughness: 0.04, metalness: 0, transparent: true, opacity: 0.17,
    normalMap: frost, normalScale: new THREE.Vector2(0.35, 0.35),
    clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.31, specularIntensity: 1,
    sheen: 0.4, sheenColor: col('#ffffff'), sheenRoughness: 0.35, depthWrite: false,
  }));
  front.renderOrder = 4;
  group.add(back, core, bubbles, front);
  return { object: normalize(group), kind: 'spin' };
}

function iceShard(c, seed) {
  const r = rng(seed);
  const ax = new THREE.Vector3(r() - 0.5, 0.8 + r() * 0.4, (r() - 0.5) * 0.4).normalize();
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(0.45 + r() * 0.55);
    v.addScaledVector(ax, v.dot(ax) * 1.6);
    v.z *= 0.6;
    pts.push(v);
  }
  const g = new ConvexGeometry(pts);
  const group = new THREE.Group();
  const inner = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: col('#e3f4fb'), roughness: 0.2, transparent: true, opacity: 0.22, side: THREE.BackSide, depthWrite: false, flatShading: true }));
  inner.renderOrder = 1;
  const outer = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({
    color: col('#f6fcff'), roughness: 0.03, metalness: 0, transparent: true, opacity: 0.38, flatShading: true,
    clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, sheen: 0.6, sheenColor: col(c.rim), depthWrite: false,
  }));
  outer.renderOrder = 3;
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: streakTexture(), transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
  crack.rotation.set(0.3, r() * 2, 0.4);
  crack.renderOrder = 2;
  group.add(inner, crack, outer);
  return { object: normalize(group), kind: 'spin' };
}

/** aglomerado de microgotas d'água: leve, só brilho e borda */
function droplets(c, seed) {
  const r = rng(seed);
  const g = new THREE.IcosahedronGeometry(1, 4);
  const mat = new THREE.MeshPhysicalMaterial({
    color: col('#ffffff'), roughness: 0.01, metalness: 0, transparent: true, opacity: 0.42,
    clearcoat: 1, clearcoatRoughness: 0.01, specularIntensity: 1, sheen: 0.8, sheenColor: col(c.rim || '#bfe8ff'), depthWrite: false,
  });
  const group = new THREE.Group();
  const n = 6 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const m = new THREE.Mesh(g, mat);
    const s = k === 0 ? 0.16 : 0.03 + r() * 0.09;
    m.scale.set(s, s * (0.9 + r() * 0.15), s * 0.85);
    const a = r() * Math.PI * 2, d = k === 0 ? 0 : 0.12 + r() * 0.3;
    m.position.set(Math.cos(a) * d, Math.sin(a) * d * 0.8, (r() - 0.5) * 0.2);
    group.add(m);
  }
  return { object: normalize(group), kind: 'sway' };
}

/* ======================================================== ULTRA VIOLET */

/** curva em espiral (arabesco): cresce a partir de um ponto e termina em voluta */
function curlCurve(r, turns, len) {
  const pts = [];
  const N = 14;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const ang = t * turns * Math.PI * 2;
    const rad = len * (1 - t) * 0.5 + 0.04;
    pts.push(new THREE.Vector3(Math.cos(ang) * rad + t * len * 0.6 - len * 0.3, Math.sin(ang) * rad * 0.8 + (r() - 0.5) * 0.03, Math.sin(t * Math.PI) * 0.12 + (r() - 0.5) * 0.04));
  }
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

/** fita de cetim: faixa larga e fina com torção, que termina em voluta */
function ribbon(c, seed) {
  const r = rng(seed);
  const curve = curlCurve(r, 0.9 + r() * 0.5, 1);
  const W = 0.16 + r() * 0.04, twist = 1.4 + r() * 1.4;
  const g = sweep(curve, 120, 8, (t, a) => {
    const w = W * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(0.999, 0.05 + t * 0.92)));
    const th = 0.008;
    const tw = twist * t;
    const x = Math.cos(a) * w, y = Math.sin(a) * th;
    return [x * Math.cos(tw) - y * Math.sin(tw), x * Math.sin(tw) + y * Math.cos(tw)];
  });
  const m = new THREE.MeshPhysicalMaterial({
    color: col(c.mid), roughness: 0.32, metalness: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.2,
    sheen: 1, sheenColor: col(c.hi), sheenRoughness: 0.28, anisotropy: 0.7, side: THREE.DoubleSide,
  });
  return { object: normalize(new THREE.Mesh(g, m)), kind: 'face' };
}

/** filigrana prateada (contornos concêntricos, contas, pétalas): o desenho da lata em textura */
function paisleyArt(c, seed) {
  const key = 'paisley' + seed;
  if (shared[key]) return shared[key];
  const S = 512, [cv, g] = canvas(S, S);
  g.fillStyle = c.mid; g.fillRect(0, 0, S, S);
  g.strokeStyle = c.light; g.fillStyle = c.light; g.lineCap = 'round';
  const cx = S * 0.46, cy = S * 0.56;
  for (let k = 1; k <= 6; k++) {
    g.globalAlpha = 0.9 - k * 0.08; g.lineWidth = k === 1 ? 6 : 3;
    g.beginPath(); g.ellipse(cx, cy, 200 - k * 26, 190 - k * 24, -0.5, 0, Math.PI * 2); g.stroke();
  }
  g.globalAlpha = 0.85;
  for (let k = 0; k < 28; k++) {
    const an = (k / 28) * Math.PI * 2;
    g.beginPath(); g.arc(cx + Math.cos(an) * 120, cy + Math.sin(an) * 114, 5 + (k % 3) * 2, 0, Math.PI * 2); g.fill();
  }
  for (let k = 0; k < 9; k++) {
    const an = (k / 9) * Math.PI * 2;
    g.lineWidth = 3; g.beginPath(); g.ellipse(cx + Math.cos(an) * 52, cy + Math.sin(an) * 50, 34, 14, an, 0, Math.PI * 2); g.stroke();
  }
  g.beginPath(); g.arc(cx, cy, 16, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
  return (shared[key] = tex(cv, true));
}

/** pingente paisley: gota com voluta, cetim violeta com a filigrana gravada */
function paisley(c, seed) {
  const r = rng(seed);
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.42);
  sh.bezierCurveTo(0.34, -0.42, 0.44, -0.08, 0.32, 0.16);
  sh.bezierCurveTo(0.22, 0.36, 0.02, 0.44, -0.08, 0.5);
  sh.bezierCurveTo(-0.2, 0.56, -0.12, 0.66, 0.0, 0.62);
  sh.bezierCurveTo(-0.24, 0.72, -0.34, 0.5, -0.32, 0.28);
  sh.bezierCurveTo(-0.44, 0.0, -0.34, -0.42, 0, -0.42);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 5, curveSegments: 36 });
  g.computeBoundingBox();
  const bb = g.boundingBox, pa = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pa.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  const m = new THREE.MeshPhysicalMaterial({
    map: paisleyArt(c, seed), roughness: 0.3, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08,
    sheen: 1, sheenColor: col(c.light), sheenRoughness: 0.3,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.rotation.set((r() - 0.5) * 0.4, (r() - 0.5) * 0.5, (r() - 0.5) * 0.6);
  return { object: normalize(mesh), kind: 'face' };
}

/* ======================================================= STRAWBERRY DREAMS */

function berryProfile() {
  const right = [[100, 50], [128, 40], [160, 46], [180, 72], [182, 104], [170, 140], [148, 176], [122, 202], [100, 212]];
  const curve = new THREE.CatmullRomCurve3(right.map(([x, y]) => new THREE.Vector3((x - 100) / 100, (220 - y) / 100, 0)), false, 'centripetal');
  const pts = curve.getPoints(56).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)).reverse(); // ponta → topo
  pts[0].x = 0; pts[pts.length - 1].x = 0;
  return pts;
}

/** posições das sementes na superfície (u, v do torno), escalonadas, densidade ∝ raio */
function seedLayout(pts, seed) {
  const r = rng(seed), out = [];
  const rmax = Math.max(...pts.map((p) => p.x));
  const rows = 17;
  for (let k = 1; k < rows; k++) {
    const v = 0.06 + (k / rows) * 0.84;
    const pi = Math.min(pts.length - 1, Math.round(v * (pts.length - 1)));
    const rr = pts[pi].x / rmax;
    const n = Math.max(5, Math.round(24 * rr));
    for (let s = 0; s < n; s++) out.push({ u: (s + (k % 2) * 0.5 + (r() - 0.5) * 0.25) / n, v: v + (r() - 0.5) * 0.012, rr });
  }
  return out;
}

function berrySkin(c, pts, seed, seeds) {
  const S = 512, [mc, mg] = canvas(S, S), [bc, bg] = canvas(S, S);
  const grad = mg.createLinearGradient(0, S, 0, 0);
  grad.addColorStop(0, c.deep); grad.addColorStop(0.3, c.mid); grad.addColorStop(0.78, c.mid); grad.addColorStop(0.9, c.hi); grad.addColorStop(0.97, '#f6c3a2');
  mg.fillStyle = grad; mg.fillRect(0, 0, S, S);
  // variação natural de cor (manchas suaves)
  // variação natural de cor com manchas suaves desenhadas (antes: ruído por pixel, ~260 mil amostras)
  const rv = rng(seed + 3);
  for (let k = 0; k < 70; k++) {
    const x = rv() * S, y = rv() * S, rr = 18 + rv() * 46, light = rv() > 0.5;
    const gr = mg.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, light ? 'rgba(255,170,150,.16)' : 'rgba(90,0,20,.16)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    mg.fillStyle = gr; mg.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, S, S);
  for (const s of seeds) {
    const sx = 1 / Math.max(0.18, s.rr), x = s.u * S, y = (1 - s.v) * S;
    for (const dx of [0, -S, S]) {
      mg.fillStyle = 'rgba(70,0,12,.55)';
      mg.beginPath(); mg.ellipse(x + dx, y, 6 * sx * 0.42, 7.5, 0, 0, Math.PI * 2); mg.fill();
      const gg = bg.createRadialGradient(x + dx, y, 0, x + dx, y, 7.5);
      gg.addColorStop(0, '#202020'); gg.addColorStop(1, 'rgba(128,128,128,0)');
      bg.fillStyle = gg; bg.beginPath(); bg.ellipse(x + dx, y, 6.5 * sx * 0.42, 8, 0, 0, Math.PI * 2); bg.fill();
    }
  }
  return { map: tex(mc, true), bump: tex(bc, false) };
}

/** deformação orgânica compartilhada entre a pele e as sementes (mesmos lóbulos) */
function berryDeform(v, seed, flat) {
  const n = vnoise(v.x * 2.2 + seed, v.y * 2.2, v.z * 2.2, seed) - 0.5;
  const k = 1 + n * 0.12;
  v.x *= k; v.z *= k * flat;
  return v;
}

/** sementes 3D (aquênios) instanciadas, assentadas nas covas da pele (mesmo φ do torno) */
function seedsMesh(pts, seeds, c, phiStart, phiLen, seed, flat) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  g.scale(0.55, 1, 0.55);
  const m = new THREE.MeshPhysicalMaterial({ color: col(c.seed), roughness: 0.35, clearcoat: 0.6, emissive: col('#4a3300'), emissiveIntensity: 0.15 });
  const inst = new THREE.InstancedMesh(g, m, seeds.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  seeds.forEach((s, k) => {
    const fi = s.v * (pts.length - 1), i0 = Math.floor(fi), i1 = Math.min(pts.length - 1, i0 + 1), t = fi - i0;
    const rad = pts[i0].x * (1 - t) + pts[i1].x * t, y = pts[i0].y * (1 - t) + pts[i1].y * t;
    const phi = phiStart + s.u * phiLen;
    const n = new THREE.Vector3(Math.sin(phi), (pts[i0].x - pts[i1].x) * 0.6, Math.cos(phi)).normalize();
    const p = berryDeform(new THREE.Vector3(Math.sin(phi) * rad, y, Math.cos(phi) * rad), seed, flat).addScaledVector(n, -0.006);
    q.setFromUnitVectors(up, n);
    const sz = 0.018 * (0.75 + 0.25 * s.rr);
    m4.compose(p, q, new THREE.Vector3(sz, sz * 1.4, sz));
    inst.setMatrixAt(k, m4);
  });
  return inst;
}

function calyx(c, seed, top, count, scale) {
  const r = rng(seed + 5);
  const leafM = new THREE.MeshPhysicalMaterial({ color: col(c.leaf), roughness: 0.48, sheen: 0.7, sheenColor: col('#d3f59a'), side: THREE.DoubleSide, emissive: col(c.leafDeep), emissiveIntensity: 0.12 });
  const group = new THREE.Group();
  const SV = 10;
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2 + (r() - 0.5) * 0.35;
    const L = (0.3 + r() * 0.12) * scale, W = 0.1 * scale, droop = 0.9 + r() * 0.5, curl = 0.25 + r() * 0.3;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const pos = [], idx = [];
    for (let j = 0; j <= SV; j++) {
      const v = j / SV, along = L * v;
      const bend = droop * v - curl * v * v * v;                    // cai e a ponta volta para cima
      const out = along * Math.cos(bend), down = along * Math.sin(bend);
      const serr = 1 + (j % 2 ? 0.14 : -0.06);                      // borda serrilhada
      const w = W * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.05)), 0.85) * (1 - 0.4 * v) * serr;
      for (const s of [-1, 0, 1]) {
        const p = new THREE.Vector3().addScaledVector(dir, 0.04 * scale + out).addScaledVector(side, s * w);
        p.y = top + 0.03 * scale - down + (s === 0 ? 0.014 * scale : -0.004 * scale);
        pos.push(p.x, p.y, p.z);
      }
    }
    for (let j = 0; j < SV; j++) { const q = j * 3; idx.push(q, q + 3, q + 1, q + 1, q + 3, q + 4, q + 1, q + 4, q + 2, q + 2, q + 4, q + 5); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, leafM));
  }
  const stemCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, top, 0), new THREE.Vector3(0.02 * scale, top + 0.12 * scale, 0), new THREE.Vector3(0.07 * scale, top + 0.24 * scale, 0.01)]);
  const stem = new THREE.Mesh(sweep(stemCurve, 16, 8, (t, a) => { const rr = (0.034 - 0.012 * t) * scale; return [Math.cos(a) * rr, Math.sin(a) * rr]; }), new THREE.MeshPhysicalMaterial({ color: col(c.leafDeep), roughness: 0.6, sheen: 0.4 }));
  group.add(stem);
  return group;
}

function strawberry(c, seed) {
  const pts = berryProfile();
  const g = new THREE.LatheGeometry(pts, 64);
  const pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { // forma orgânica: lóbulos suaves, nunca simétrica
    berryDeform(v.fromBufferAttribute(pos, i), seed, 0.94);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const seeds = seedLayout(pts, seed);
  const t = berrySkin(c, pts, seed, seeds);
  const skin = new THREE.MeshPhysicalMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 4, roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.16, sheen: 0.25, sheenColor: col('#ff9a9a') });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(g, skin), seedsMesh(pts, seeds, c, 0, Math.PI * 2, seed, 0.94), calyx(c, seed, pts[pts.length - 1].y - 0.03, 9, 1));
  group.scale.set(0.92, 1.16, 0.92);   // corpo cônico de morango (não redondo)
  group.rotation.x = 0.26;
  return { object: normalize(group), kind: 'face' };
}

/** face do corte: miolo branco, feixes vasculares radiais, polpa em degradê e pele com sementes */
function cutFace(c, seed) {
  const W = 400, H = 440, [cv, g] = canvas(W, H), r = rng(seed);
  const outline = (k, dy = 0) => {
    g.beginPath();
    BERRY_OUTLINE.forEach(([x, y], i) => { const px = 200 + (x - 100) * 2 * k, py = 256 + (y - 128) * 2 * k + dy; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.closePath();
  };
  g.fillStyle = c.edge; outline(1); g.fill();
  g.fillStyle = c.mid; outline(0.97); g.fill();
  const fl = g.createRadialGradient(200, 270, 10, 200, 260, 190);
  fl.addColorStop(0, '#fff3f2'); fl.addColorStop(0.35, c.fleshLight); fl.addColorStop(0.72, c.flesh); fl.addColorStop(1, c.mid);
  g.fillStyle = fl; outline(0.9); g.fill();
  g.save(); outline(0.9); g.clip();
  for (let k = 0; k < 46; k++) {             // feixes vasculares
    const a = (k / 46) * Math.PI * 2 + (r() - 0.5) * 0.1;
    g.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.3})`;
    g.lineWidth = 1 + r() * 1.8;
    g.beginPath();
    g.moveTo(200 + Math.cos(a) * 44, 266 + Math.sin(a) * 66);
    g.quadraticCurveTo(200 + Math.cos(a + 0.1) * 110, 266 + Math.sin(a + 0.1) * 150, 200 + Math.cos(a) * 180, 266 + Math.sin(a) * 220);
    g.stroke();
  }
  g.restore();
  const core = g.createRadialGradient(200, 262, 4, 200, 262, 70);
  core.addColorStop(0, 'rgba(255,255,255,.96)'); core.addColorStop(1, 'rgba(255,240,240,0)');
  g.fillStyle = core; g.beginPath(); g.ellipse(200, 262, 46, 78, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = c.seed;
  for (let k = 0; k < 40; k++) { // sementes na pele, na borda do corte
    const i = Math.floor(r() * BERRY_OUTLINE.length), j = (i + 1) % BERRY_OUTLINE.length, t = r();
    const x = BERRY_OUTLINE[i][0] * (1 - t) + BERRY_OUTLINE[j][0] * t, y = BERRY_OUTLINE[i][1] * (1 - t) + BERRY_OUTLINE[j][1] * t;
    if (y < 54) continue;
    g.beginPath(); g.ellipse(200 + (x - 100) * 2 * 0.985, 256 + (y - 128) * 2 * 0.985, 2.2, 3.2, 0, 0, Math.PI * 2); g.fill();
  }
  return tex(cv, true);
}

function strawberryHalf(c, seed) {
  const pts = berryProfile();
  const seeds = seedLayout(pts, seed);
  const skinT = berrySkin({ ...c, hi: '#ff6a72', deep: c.edge }, pts, seed, seeds);
  const skinG = new THREE.LatheGeometry(pts, 36, Math.PI / 2, Math.PI);   // metade de trás (z ≤ 0)
  const skin = new THREE.Mesh(skinG, new THREE.MeshPhysicalMaterial({ map: skinT.map, bumpMap: skinT.bump, bumpScale: 4, roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide }));
  const shape = new THREE.Shape(BERRY_OUTLINE.map(([x, y]) => new THREE.Vector2((x - 100) / 100, (220 - y) / 100)));
  const faceG = new THREE.ShapeGeometry(shape, 28);
  const fp = faceG.attributes.position, fuv = faceG.attributes.uv;
  for (let i = 0; i < fp.count; i++) fuv.setXY(i, (fp.getX(i) * 100 + 100) / 200, (fp.getY(i) * 100) / 220);
  const face = new THREE.Mesh(faceG, new THREE.MeshPhysicalMaterial({
    map: cutFace(c, seed), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1,
    normalMap: microNormal('juice', 22, 2.5), normalScale: new THREE.Vector2(0.5, 0.5), sheen: 0.3, sheenColor: col('#ffffff'),
  }));
  face.position.z = 0.002;
  const group = new THREE.Group();
  group.add(skin, face, seedsMesh(pts, seeds.filter((s) => s.u > 0.03 && s.u < 0.97), c, Math.PI / 2, Math.PI, -1, 1), calyx(c, seed, pts[pts.length - 1].y - 0.05, 5, 0.8));
  return { object: normalize(group), kind: 'face' };
}

/* ========================================================== MANGO LOCO */

function fiberTexture() {
  if (shared.fiber) return shared.fiber;
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  const r = rng(99);
  for (let i = 0; i < 260; i++) {
    const x = r() * 256, a = 0.06 + r() * 0.22;
    g.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 18, 90, x + (r() - 0.5) * 18, 170, x + (r() - 0.5) * 10, 256); g.stroke();
  }
  return (shared.fiber = tex(c, false));
}

function mango(c, seed) {
  const r = rng(seed);
  const g = new RoundedBoxGeometry(1, 0.84 + r() * 0.12, 0.9, 5, 0.07);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { // polpa macia: faces levemente abauladas e irregulares
    v.fromBufferAttribute(p, i);
    const n = vnoise(v.x * 1.4 + seed, v.y * 1.4, v.z * 1.4, seed) - 0.5;
    v.multiplyScalar(1 + n * 0.07);
    v.x += v.y * 0.08; v.z += v.y * 0.05;   // corte levemente oblíquo, feito à mão
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal, colors = new Float32Array(n.count * 3), tmp = new THREE.Color();
  const top = col(c.top), side = col(c.side), shade = col(c.shade);
  for (let i = 0; i < n.count; i++) {
    const ny = n.getY(i), j = vnoise(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4, seed) - 0.5;
    tmp.copy(side).lerp(top, Math.max(0, ny) * 0.8 + j * 0.25).lerp(shade, Math.max(0, -ny) * 0.55);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.22, normalMap: microNormal('pulp', 18, 3), normalScale: new THREE.Vector2(0.6, 0.6),
    sheen: 1, sheenColor: col(c.top), sheenRoughness: 0.5, bumpMap: fiberTexture(), bumpScale: 0.35,
    emissive: col(c.shade), emissiveIntensity: 0.2,
  });
  return { object: normalize(new THREE.Mesh(g, m)), kind: 'spin' };
}

/** fatia (bochecha) de manga: casca abaulada atrás, polpa cortada com fibras na frente */
function mangoSlice(c, seed) {
  const r = rng(seed);
  // casca: hemisfério achatado (z ≤ 0)
  const skinG = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  skinG.rotateX(Math.PI / 2);
  skinG.scale(1, 0.64, 0.44);
  const sp = skinG.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < sp.count; i++) { v.fromBufferAttribute(sp, i); const n = vnoise(v.x * 2 + seed, v.y * 2, 0, seed) - 0.5; sp.setXYZ(i, v.x * (1 + n * 0.05), v.y * (1 + n * 0.05), v.z); }
  skinG.computeVertexNormals();
  const [sc, sg] = canvas(256, 128);
  const skGrad = sg.createLinearGradient(0, 0, 256, 128);
  skGrad.addColorStop(0, '#4f8a2a'); skGrad.addColorStop(0.45, '#c9b13a'); skGrad.addColorStop(0.75, '#e8792a'); skGrad.addColorStop(1, '#c2412a');
  sg.fillStyle = skGrad; sg.fillRect(0, 0, 256, 128);
  for (let k = 0; k < 220; k++) { sg.fillStyle = `rgba(255,240,190,${0.15 + r() * 0.3})`; sg.fillRect(r() * 256, r() * 128, 1.2, 1.2); }  // lenticelas
  const skin = new THREE.Mesh(skinG, new THREE.MeshPhysicalMaterial({ map: tex(sc, true), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
  // polpa: elipse com borda clara junto à casca e fibras radiais
  const [fc, fg] = canvas(512, 330);
  const fGrad = fg.createRadialGradient(256, 190, 20, 256, 170, 290);
  fGrad.addColorStop(0, c.top); fGrad.addColorStop(0.75, c.side); fGrad.addColorStop(0.93, '#ffd77a'); fGrad.addColorStop(1, '#e9c25a');
  fg.fillStyle = fGrad; fg.fillRect(0, 0, 512, 330);
  for (let k = 0; k < 120; k++) {
    fg.strokeStyle = `rgba(200,90,0,${0.07 + r() * 0.12})`; fg.lineWidth = 0.6 + r() * 1.4;
    const y0 = r() * 330; fg.beginPath(); fg.moveTo(0, y0); fg.bezierCurveTo(170, y0 + (r() - 0.5) * 60, 340, y0 + (r() - 0.5) * 60, 512, y0 + (r() - 0.5) * 30); fg.stroke();
  }
  // corte em grade (hedgehog): o sinal visual que identifica manga na hora
  for (const sgn of [1, -1]) for (let k = -8; k <= 8; k++) {
    const off = k * 64;
    fg.strokeStyle = 'rgba(140,50,0,.5)'; fg.lineWidth = 7;
    fg.beginPath(); fg.moveTo(256 + off - sgn * 330, -20); fg.lineTo(256 + off + sgn * 330, 350); fg.stroke();
    fg.strokeStyle = 'rgba(255,235,170,.45)'; fg.lineWidth = 2.5;
    fg.beginPath(); fg.moveTo(256 + off - sgn * 330 + 6, -20); fg.lineTo(256 + off + sgn * 330 + 6, 350); fg.stroke();
  }
  const faceG = new THREE.CircleGeometry(1, 64);
  faceG.scale(1, 0.64, 1);
  const flesh = new THREE.Mesh(faceG, new THREE.MeshPhysicalMaterial({
    map: tex(fc, true), roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3, sheen: 0.2, sheenColor: col(c.top),
    bumpMap: fiberTexture(), bumpScale: 1.2, normalMap: microNormal('juice', 22, 2.5), normalScale: new THREE.Vector2(0.4, 0.4),
    emissive: col(c.shade), emissiveIntensity: 0.1,
  }));
  flesh.position.z = 0.001;
  const group = new THREE.Group();
  group.add(skin, flesh);
  group.rotation.set(0.22, -0.42, 0.05);
  return { object: normalize(group), kind: 'face' };
}

function marigold(c, seed) {
  const r = rng(seed);
  const rings = [
    { n: 24, L: 0.5, W: 0.25, tilt: 0.18, inner: 0.15, base: c.mid, tip: c.tip },
    { n: 20, L: 0.42, W: 0.24, tilt: 0.45, inner: 0.11, base: mixC(c.base, c.mid, 0.5).getStyle(), tip: mixC(c.tip, c.mid, 0.25).getStyle() },
    { n: 16, L: 0.33, W: 0.22, tilt: 0.8, inner: 0.07, base: c.base, tip: mixC(c.tip, c.mid, 0.5).getStyle() },
    { n: 12, L: 0.22, W: 0.19, tilt: 1.1, inner: 0.03, base: mixC(c.base, '#000000', 0.2).getStyle(), tip: c.mid },
    { n: 7, L: 0.12, W: 0.15, tilt: 1.35, inner: 0.0, base: mixC(c.base, '#000000', 0.3).getStyle(), tip: c.base },
  ];
  const SU = 6, SV = 9, pos = [], cols = [], idx = [];
  const ca = new THREE.Color(), cb = new THREE.Color();
  rings.forEach((ring, ri) => {
    const off = r() * Math.PI * 2;
    for (let k = 0; k < ring.n; k++) {
      const a = off + (k / ring.n) * Math.PI * 2 + (r() - 0.5) * 0.14;
      const L = ring.L * (0.88 + r() * 0.2), W = ring.W * 1.35 * (0.88 + r() * 0.22), tilt = ring.tilt + (r() - 0.5) * 0.18;
      const ph = r() * 6, bright = 0.9 + r() * 0.16;
      ca.set(ring.base).multiplyScalar(bright); cb.set(ring.tip).multiplyScalar(bright);
      const start = pos.length / 3;
      for (let j = 0; j <= SV; j++) {
        const v = j / SV;
        for (let i = 0; i <= SU; i++) {
          const u = i / SU - 0.5;
          const wv = W * (0.4 + 0.6 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.75 + 0.2)), 0.5));
          const along = v * L + (j === SV ? Math.cos(u * Math.PI * 5) * 0.025 * L : 0);   // borda franjada suave
          const px = u * wv;
          const pz = 0.3 * W * (2 * u) * (2 * u) * v + Math.sin(u * 11 + v * 6 + ph) * 0.045 * L * v;   // pétala ondulada
          const rad = ring.inner + along;
          const y = rad * Math.cos(tilt) - pz * Math.sin(tilt), z = rad * Math.sin(tilt) + pz * Math.cos(tilt);
          pos.push(px * Math.cos(a) - y * Math.sin(a), px * Math.sin(a) + y * Math.cos(a), z + ri * 0.012);
          const t = Math.pow(v, 0.8);
          cols.push(ca.r + (cb.r - ca.r) * t, ca.g + (cb.g - ca.g) * t, ca.b + (cb.b - ca.b) * t);
        }
      }
      for (let j = 0; j < SV; j++) for (let i = 0; i < SU; i++) {
        const q = start + j * (SU + 1) + i;
        idx.push(q, q + 1, q + SU + 1, q + 1, q + SU + 2, q + SU + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, sheen: 1, sheenColor: col(c.tip), sheenRoughness: 0.5, side: THREE.DoubleSide });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(g, m));
  return { object: normalize(group), kind: 'face' };
}

const FACTORY = { blade, splash, ice, iceShard, droplets, ribbon, paisley, strawberry, strawberryHalf, mango, mangoSlice, marigold };

export function createIngredient(type, colors, seed) {
  const f = FACTORY[type];
  if (!f) throw new Error('ingrediente desconhecido: ' + type);
  return f(colors, seed || 1);
}

export function disposeObject(obj) {
  const keep = new Set(Object.values(shared));
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const k of ['map', 'bumpMap', 'normalMap', 'alphaMap']) if (m[k] && !keep.has(m[k])) m[k].dispose();
        m.dispose();
      }
    }
  });
}

/* ------------------------------------------------------------------ campo */

export class IngredientField3D {
  constructor(variant, scene, depthBySlot, opts = {}) {
    this.v = variant;
    this.group = new THREE.Group();
    this.group.name = 'IngredientField3D';
    this.items = [];
    this.ready = Promise.resolve();
    variant.pieces.forEach((p, k) => {
      if (p.layer === 'corner') return;
      if (opts.mobile && p.mobileHide) return;
      const made = createIngredient(p.art, variant.art[p.art], p.seed);
      const r = rng((p.seed || 1) * 31 + k);
      const anchor = new THREE.Group(), motion = new THREE.Group(), spin = new THREE.Group();
      anchor.add(motion); motion.add(spin); spin.add(made.object);
      this.group.add(anchor);
      made.object.rotation.z = THREE.MathUtils.degToRad(p.rot || 0);
      if (p.mirror) made.object.scale.x *= -1;
      this.items.push({
        p, anchor, motion, spin, obj: made.object, kind: made.kind,
        z: p.z != null ? p.z : depthBySlot[p.slot] || 0,
        side: (p.x + p.w / 2) < 720 ? -1 : 1,
        tw: { z: 0, x: 0, rx: 0, ry: 0, s: 1 },
        amb: {
          period: 3.4 + r() * 1.8, phase: r() * Math.PI * 2, amp: 7,
          sx: (0.08 + r() * 0.1) * (r() > 0.5 ? 1 : -1), sy: (0.1 + r() * 0.12) * (r() > 0.5 ? 1 : -1),
          ox: r() * Math.PI * 2, oy: r() * Math.PI * 2, tilt: 0.05 + r() * 0.05,
        },
      });
    });
  }

  setClip(plane) {
    this.group.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.clippingPlanes = [plane];
    });
  }

  dispose() { disposeObject(this.group); }
}
