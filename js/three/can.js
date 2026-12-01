/**
 * MonsterCan3D — lata 473 ml modelada por revolução.
 *
 *  · Perfil (ombro, pescoço, base) medido da silhueta de cada foto por tools/label.js.
 *  · Corpo impresso: textura desenrolada da embalagem original, tinta sobre alumínio com verniz
 *    (clearcoat) — os reflexos das softboxes correm sobre o rótulo sem apagá-lo.
 *  · Aro duplo, tampa com rebaixo, rebite, lingueta vazada e marca de abertura modelados.
 *  · Origem do grupo no centro da lata; a frente do rótulo aponta para +Z.
 */
import * as THREE from 'three';

const TAU = Math.PI * 2;

export class MonsterCan3D {
  constructor({ profile, fLabel, label, orm, height, ratio, colors, finish, anisotropy, condensation }) {
    this.H = height;
    this.R = height / ratio;
    this.profile = profile;
    this.fL = fLabel;
    this.group = new THREE.Group();
    this.group.name = 'MonsterCan3D';
    this.disposables = [];

    if (label) {
      label.colorSpace = THREE.SRGBColorSpace;
      label.anisotropy = Math.min(8, anisotropy || 1);
      label.wrapS = THREE.RepeatWrapping;
    }
    if (orm) { orm.wrapS = THREE.RepeatWrapping; orm.anisotropy = Math.min(4, anisotropy || 1); }
    // alumínio: escovado (anisotrópico), levemente azulado e nunca espelhado como cromo
    const aluminium = (hex, rough) => new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex), metalness: 1, roughness: rough,
      anisotropy: 0.55, specularIntensity: 1,
    });
    this.mat = {
      // tinta com verniz sobre alumínio: o mapa ORM decide onde a lata é metal (prata) e onde é tinta
      label: new THREE.MeshPhysicalMaterial({
        map: label || null,
        color: label ? 0xffffff : new THREE.Color(colors.fill || '#888888'),
        metalness: orm ? finish.metalness : finish.metalness * 0.6,
        roughness: orm ? 1 : finish.roughness,
        metalnessMap: orm || null,
        roughnessMap: orm || null,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
      }),
      metal: aluminium(colors.lid, 0.3),
      lid: aluminium(new THREE.Color(colors.lid).multiplyScalar(0.9).getStyle(), 0.36),
      seam: colors.seam
        ? new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colors.seam), metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 })
        : null,
      tab: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colors.tab), metalness: 0.85, roughness: 0.34, anisotropy: 0.4 }),
    };
    this.condensation = condensation;
    if (!this.mat.seam) this.mat.seam = this.mat.metal;
    this.build();
  }

  r(f) { // raio relativo interpolado do perfil (101 amostras)
    const p = this.profile, x = Math.min(100, Math.max(0, f * 100)), i = Math.floor(x), t = x - i;
    return i >= 100 ? p[100] : p[i] * (1 - t) + p[i + 1] * t;
  }

  pt(rRel, f) { return new THREE.Vector2(rRel * this.R, f * this.H - this.H / 2); }

  lathe(points, segments, material, name) {
    const g = new THREE.LatheGeometry(points, segments, -Math.PI, TAU);
    const m = new THREE.Mesh(g, material);
    m.name = name;
    this.group.add(m);
    this.disposables.push(g);
    return m;
  }

  build() {
    const [f0, f1] = this.fL, H = this.H;

    // corpo impresso
    const body = [];
    for (let f = f0; f < 0.86; f += 0.02) body.push(this.pt(this.r(f), f));
    for (let f = 0.86; f < f1; f += 0.004) body.push(this.pt(this.r(f), f));
    body.push(this.pt(this.r(f1), f1));
    const bodyMesh = this.lathe(body, 160, this.mat.label, 'label');
    const uv = bodyMesh.geometry.attributes.uv, pos = bodyMesh.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) + H / 2 - f0 * H) / ((f1 - f0) * H));
    uv.needsUpdate = true;
    if (this.condensation) this.buildCondensation(body);

    // base: anel de apoio + domo
    const base = [this.pt(0, 0.052), this.pt(0.5, 0.044), this.pt(0.7, 0.02), this.pt(0.78, 0.004), this.pt(0.82, 0)];
    for (let f = 0.004; f <= f0 + 1e-6; f += 0.004) base.push(this.pt(Math.max(0.84, this.r(f)), f));
    base.push(this.pt(this.r(f0), f0));
    this.lathe(base, 96, this.mat.metal, 'base');

    // pescoço/aro (externo) — pode ser pintado (Ultra Violet)
    const rNeck = this.r(f1);
    const seam = [this.pt(rNeck, f1), this.pt(rNeck * 0.995, 0.976), this.pt(rNeck + 0.012, 0.986), this.pt(rNeck + 0.022, 0.994), this.pt(rNeck + 0.016, 1.0), this.pt(rNeck - 0.006, 1.002)];
    this.lathe(seam, 128, this.mat.seam, 'seam');

    // tampa: parede interna, rebaixo e painel
    const rIn = rNeck - 0.006;
    const lid = [this.pt(rIn, 1.002), this.pt(rIn - 0.02, 0.994), this.pt(rIn - 0.035, 0.975), this.pt(rIn - 0.05, 0.968), this.pt(rIn - 0.062, 0.972),
      this.pt(rIn - 0.25, 0.975), this.pt(0.2, 0.977), this.pt(0, 0.977)];
    this.lathe(lid, 96, this.mat.lid, 'lid');

    // marca de abertura (frente) e lingueta (para trás), como nas fotos
    const R = this.R, panelY = 0.977 * H - H / 2;
    const mouth = new THREE.Shape();
    mouth.moveTo(0, 0.1 * R);
    mouth.bezierCurveTo(0.2 * R, 0.12 * R, 0.24 * R, 0.4 * R, 0, 0.52 * R);
    mouth.bezierCurveTo(-0.24 * R, 0.4 * R, -0.2 * R, 0.12 * R, 0, 0.1 * R);
    const mouthG = new THREE.ExtrudeGeometry(mouth, { depth: 0.008 * R, bevelEnabled: true, bevelThickness: 0.004 * R, bevelSize: 0.008 * R, bevelSegments: 2, curveSegments: 18 });
    mouthG.rotateX(-Math.PI / 2);
    mouthG.rotateY(Math.PI);           // boca para a frente (+Z)
    const mouthM = new THREE.Mesh(mouthG, this.mat.lid);
    mouthM.position.y = panelY;
    this.group.add(mouthM);

    const tab = new THREE.Shape();
    const tw = 0.2 * R, tl = 0.66 * R;
    tab.moveTo(-tw, 0.08 * R);
    tab.lineTo(-tw, -tl + tw);
    tab.quadraticCurveTo(-tw, -tl, 0, -tl);
    tab.quadraticCurveTo(tw, -tl, tw, -tl + tw);
    tab.lineTo(tw, 0.08 * R);
    tab.quadraticCurveTo(tw, 0.22 * R, 0, 0.22 * R);
    tab.quadraticCurveTo(-tw, 0.22 * R, -tw, 0.08 * R);
    const hole = new THREE.Path();
    hole.absellipse(0, -0.42 * R, 0.12 * R, 0.14 * R, 0, TAU, true);
    tab.holes.push(hole);
    const tabG = new THREE.ExtrudeGeometry(tab, { depth: 0.012 * R, bevelEnabled: true, bevelThickness: 0.006 * R, bevelSize: 0.008 * R, bevelSegments: 2, curveSegments: 24 });
    tabG.rotateX(-Math.PI / 2);
    tabG.rotateY(Math.PI);             // anel da lingueta para trás, bico sobre a abertura
    const tabM = new THREE.Mesh(tabG, this.mat.tab);
    tabM.position.set(0, panelY + 0.014 * R, 0.0);
    tabM.rotation.x = 0.035;
    this.group.add(tabM);

    const rivetG = new THREE.CylinderGeometry(0.05 * R, 0.055 * R, 0.03 * R, 24);
    const rivet = new THREE.Mesh(rivetG, this.mat.lid);
    rivet.position.y = panelY + 0.02 * R;
    this.group.add(rivet);
    this.disposables.push(mouthG, tabG, rivetG);
  }

  /**
   * Condensação: película de microgotas sobre o corpo (gotas com relevo real via normal map e alfa).
   * Gerada em canvas, sem download; só no sabor que pede frio extremo.
   */
  buildCondensation(body) {
    const W = 1024, Hc = 512;
    const alpha = document.createElement('canvas'), normal = document.createElement('canvas');
    alpha.width = normal.width = W; alpha.height = normal.height = Hc;
    const ag = alpha.getContext('2d'), ng = normal.getContext('2d');
    ag.fillStyle = '#000'; ag.fillRect(0, 0, W, Hc);
    const nd = ng.createImageData(W, Hc);
    for (let i = 0; i < W * Hc; i++) { nd.data[i * 4] = 128; nd.data[i * 4 + 1] = 128; nd.data[i * 4 + 2] = 255; nd.data[i * 4 + 3] = 255; }
    let s = 91;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const drops = [];
    for (let k = 0; k < 2600; k++) {
      const big = rnd() < 0.06;
      drops.push({ x: rnd() * W, y: rnd() * Hc, r: big ? 3 + rnd() * 4.5 : 0.8 + rnd() * 2.2, e: 0.75 + rnd() * 0.35 });
    }
    for (const d of drops) {
      // alfa: gota com borda escurecida (lente) e miolo claro
      const grd = ag.createRadialGradient(d.x - d.r * 0.25, d.y - d.r * 0.3, 0, d.x, d.y, d.r);
      grd.addColorStop(0, 'rgba(255,255,255,.95)');
      grd.addColorStop(0.7, 'rgba(255,255,255,.55)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      ag.fillStyle = grd;
      ag.beginPath(); ag.ellipse(d.x, d.y, d.r * d.e, d.r, 0, 0, Math.PI * 2); ag.fill();
      // normal: hemisfério
      const R = Math.ceil(d.r);
      for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) {
        const nx = xx / (d.r * d.e), ny = yy / d.r, q = nx * nx + ny * ny;
        if (q >= 1) continue;
        const px = Math.round(d.x + xx), py = Math.round(d.y + yy);
        if (px < 0 || py < 0 || px >= W || py >= Hc) continue;
        const nz = Math.sqrt(1 - q), j = (py * W + px) * 4;
        nd.data[j] = Math.round((nx * 0.5 + 0.5) * 255);
        nd.data[j + 1] = Math.round((-ny * 0.5 + 0.5) * 255);
        nd.data[j + 2] = Math.round(nz * 255);
      }
    }
    ng.putImageData(nd, 0, 0);
    const at = new THREE.CanvasTexture(alpha), nt = new THREE.CanvasTexture(normal);
    for (const t of [at, nt]) { t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1); }
    this.mat.condensation = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, transparent: true, opacity: 0.9, alphaMap: at, normalMap: nt, normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false,
    });
    const film = body.map((p) => new THREE.Vector2(p.x * 1.004, p.y));
    const mesh = this.lathe(film, 160, this.mat.condensation, 'condensation');
    const uv = mesh.geometry.attributes.uv, pos = mesh.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) + this.H / 2) / this.H);
    mesh.renderOrder = 2;
  }

  setClip(plane) {
    for (const k in this.mat) this.mat[k].clippingPlanes = [plane];
  }

  dispose() {
    for (const g of this.disposables) g.dispose();
    for (const k in this.mat) {
      for (const t of ['map', 'metalnessMap', 'alphaMap', 'normalMap']) if (this.mat[k][t]) this.mat[k][t].dispose();
      this.mat[k].dispose();
    }
  }
}
