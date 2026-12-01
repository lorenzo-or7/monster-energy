/**
 * AtmosphereFX — iluminação de estúdio de fotografia de produto.
 *
 *  · Environment map gerado em tempo de carga (PMREM) a partir de um "estúdio" com softboxes:
 *    duas faixas verticais desenham os reflexos longos típicos de foto de lata, uma caixa
 *    superior faz o brilho da tampa e painéis traseiros dão o contorno.
 *  · Key light (principal), hemisphere fill (preenchimento) e duas rim lights na cor do sabor.
 *  · Troca de sabor: cores e intensidades interpoladas na timeline; varredura do ambiente
 *    (rotação do environment) faz o reflexo atravessar a lata nova ao assentar.
 */
import * as THREE from 'three';

export class AtmosphereFX {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.state = { envRot: 0, envIntensity: 1, key: 2.8, keyBoost: 1, pointerX: 0, pointerY: 0 };

    this.key = new THREE.DirectionalLight(0xfff4e6, 2.8);
    this.key.position.set(-900, 1150, 1350);
    this.fill = new THREE.HemisphereLight(0xffffff, 0x101010, 0.35);
    this.rim = new THREE.DirectionalLight(0xffffff, 4);
    this.rim.position.set(1250, 420, -1300);
    this.rim2 = new THREE.DirectionalLight(0xffffff, 2);
    this.rim2.position.set(-1300, 260, -1000);
    for (const l of [this.key, this.fill, this.rim, this.rim2]) scene.add(l);

    this.scene.environment = this.buildEnvironment();
    this.scene.environmentRotation = new THREE.Euler(0, 0, 0);
  }

  buildEnvironment() {
    const env = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(24, 16, 24), new THREE.MeshBasicMaterial({ color: 0x0b0b0c, side: THREE.BackSide }));
    env.add(room);
    const box = (w, h, x, y, z, intensity, lookAt = [0, 0, 0], tint = 0xffffff) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(intensity), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(...lookAt);
      env.add(m);
    };
    box(2.2, 11, -7.2, 0.6, 3.2, 16);         // faixa vertical principal (esquerda-frente)
    box(1.1, 11, 7.4, 0.4, 2.4, 9);           // faixa vertical secundária (direita)
    box(9, 3.2, 0, 7.6, 0.8, 5, [0, 0, 0]);   // caixa superior
    box(2.4, 9, 6.5, 0.8, -7, 6);             // contorno traseiro direito
    box(2.4, 9, -6.5, 0.4, -7.2, 4);          // contorno traseiro esquerdo
    box(10, 2, 0, -5.5, 6, 0.8);              // rebatedor baixo
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const tex = pmrem.fromScene(env, 0.03).texture;
    pmrem.dispose();
    env.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    this.envTexture = tex;
    return tex;
  }

  /** Estado-alvo de um sabor (valores numéricos para a timeline). */
  target(v) {
    const L = v.light;
    return {
      key: L.key, fill: L.fill, env: L.env,
      rimI: L.rimIntensity, rim2I: L.rim2Intensity,
      rim: new THREE.Color(L.rim), rim2: new THREE.Color(L.rim2), ground: new THREE.Color(L.ground),
    };
  }

  set(v) {
    const t = this.target(v);
    this.state.key = t.key;
    this.fill.intensity = t.fill;
    this.fill.groundColor.copy(t.ground);
    this.rim.color.copy(t.rim); this.rim.intensity = t.rimI;
    this.rim2.color.copy(t.rim2); this.rim2.intensity = t.rim2I;
    this.state.envIntensity = t.env;
    this.apply();
  }

  /** Adiciona à timeline a mudança orgânica de luz para o sabor v. */
  tweenTo(tl, v, at, duration) {
    const t = this.target(v);
    tl.to(this.state, { key: t.key, duration, ease: 'sine.inOut' }, at);
    tl.to(this.fill, { intensity: t.fill, duration, ease: 'sine.inOut' }, at);
    tl.to(this.fill.groundColor, { r: t.ground.r, g: t.ground.g, b: t.ground.b, duration, ease: 'sine.inOut' }, at);
    tl.to(this.rim.color, { r: t.rim.r, g: t.rim.g, b: t.rim.b, duration, ease: 'sine.inOut' }, at);
    tl.to(this.rim, { intensity: t.rimI, duration, ease: 'sine.inOut' }, at);
    tl.to(this.rim2.color, { r: t.rim2.r, g: t.rim2.g, b: t.rim2.b, duration, ease: 'sine.inOut' }, at);
    tl.to(this.rim2, { intensity: t.rim2I, duration, ease: 'sine.inOut' }, at);
    tl.to(this.state, { envIntensity: t.env, duration, ease: 'sine.inOut' }, at);
  }

  /** A luz acompanha a rotação da lata que sai e o reflexo atravessa a lata que chega. */
  choreograph(tl, dir, M) {
    const C = M.can;
    tl.to(this.state, { envRot: -dir * 0.5, duration: C.exitDuration, ease: 'power2.in' }, 0);
    tl.fromTo(this.state, { envRot: dir * 1.05 }, { envRot: 0, duration: C.sweepDuration, ease: 'power3.out', immediateRender: false }, C.sweepDelay);
    tl.fromTo(this.state, { keyBoost: 1 }, { keyBoost: 1.18, duration: 0.32, ease: 'sine.out', yoyo: true, repeat: 1, immediateRender: false }, C.sweepDelay + 0.3);
  }

  snapshot() {
    return {
      state: { ...this.state },
      fill: [this.fill.intensity, this.fill.groundColor.clone()],
      rim: [this.rim.intensity, this.rim.color.clone()],
      rim2: [this.rim2.intensity, this.rim2.color.clone()],
    };
  }

  restore(s) {
    Object.assign(this.state, s.state);
    this.fill.intensity = s.fill[0]; this.fill.groundColor.copy(s.fill[1]);
    this.rim.intensity = s.rim[0]; this.rim.color.copy(s.rim[1]);
    this.rim2.intensity = s.rim2[0]; this.rim2.color.copy(s.rim2[1]);
    this.apply();
  }

  pointer(x, y) { this.state.pointerX = x; this.state.pointerY = y; }

  apply() {
    const s = this.state;
    this.scene.environmentRotation.y = s.envRot + s.pointerX * 0.12;
    this.scene.environmentIntensity = s.envIntensity;
    this.key.intensity = s.key * s.keyBoost;
    this.key.position.set(-900 + s.pointerX * 260, 1150 + s.pointerY * 160, 1350);
  }

  /** chamada a cada quadro antes do render */
  frame() {
    this.apply();
  }

  dispose() {
    if (this.envTexture) this.envTexture.dispose();
  }
}
