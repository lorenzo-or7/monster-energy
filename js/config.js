/**
 * CONFIG — toda a direção do projeto em um só lugar (DynamicTheme lê daqui).
 *
 * Coordenadas em "px de design" sobre o quadro 1440 × 900 da referência. No 3D, 1 unidade = 1 px de design
 * no plano da lata, então as mesmas posições servem para DOM e WebGL.
 * Peças: x, y = canto superior esquerdo; w = largura. `slot` reposiciona no mobile (scene.mobileSlots);
 * `m: [cx, cy, w]` sobrescreve. `layer: 'corner'` = peça grande desfocada na frente.
 * `src` numa peça troca a arte procedural por uma imagem real (só no modo 2D).
 */
export const CONFIG = {
  brand: {
    name: 'Monster Energy',
    logoSrc: null,               // SVG/PNG oficial, quando houver
    officialUrl: 'https://www.monsterenergy.com/pt-br/',
    studio: 'OR7 DEV',
    studioUrl: 'https://lorenzo-or7.github.io/',
    disclaimer: 'Conceito independente, sem vínculo com a Monster Energy',
    disclaimerShort: 'Conceito sem vínculo com a marca',
  },

  motion: {
    duration: 970,               // varredura principal (ms), como na referência
    coverT: [0, 0.031, 0.134, 0.206, 0.278, 0.34, 0.412, 0.485, 0.546, 0.583, 0.62, 0.69, 0.79, 0.85, 0.93, 1],
    coverC: [0, 0.006, 0.012, 0.023, 0.047, 0.07, 0.105, 0.158, 0.246, 0.55, 0.825, 0.9, 0.94, 0.956, 0.975, 1],
    drift: 0.14,
    arriveStart: 0.5,
    arriveSpan: 0.42,
    factors: { word: 0.40, shadow: 0.30, can: 0.15, fruit: 0.55, corner: 0.75 },
    intro: { duration: 900, ease: [0.22, 0.8, 0.3, 1], uiDuration: 1000, uiDelays: [250, 330, 410, 490, 570, 650] },
    bob: { amp: 7, tilt: 3, minDur: 3.2, maxDur: 5.0, maxDelay: 4 },
    // coreografia 3D sobre a varredura (graus, unidades de design, segundos)
    can: {
      exitTurn: 34,              // a lata que sai gira levando a frente para o lado de saída
      exitShift: 46,             // deslocamento lateral extra além da deriva da referência
      exitDuration: 0.62,
      enterTurn: 44,             // a nova lata chega girada pelo lado de entrada
      enterDelay: 0.3,
      enterDuration: 1.02,
      settleScale: 1.035,        // leve assentamento ao parar
      sweepDelay: 0.52,          // reflexo de estúdio atravessando a lata nova
      sweepDuration: 1.0,
      idleSway: 2.5,             // balanço em repouso (graus)
      pointerYaw: 6,             // resposta ao ponteiro
      pointerPitch: 3,
    },
    ingredients: { enterDelay: 0.4, stagger: 0.05, enterDuration: 0.95, enterDepth: 170, exitDepth: 120, spin: 0.55 },
    autoplay: 3400,              // a lata 3D assenta em ~1,3 s; 3,4 s mantém o mesmo tempo de repouso da referência
    idleAfterInteraction: 6000,
    swipeThreshold: 45,
  },

  scene: {
    frame: [1440, 900],
    capLine: 403.5,
    word: { size: 500, maxInk: 1330, fitInk: 1400, tracking: -0.004, trackingTight: -0.016, mobileFit: 0.92 },
    can: { height: 584, centerX: 720, centerY: 430, heightOverR: 5.0 },
    canShadow: [
      { cx: 720, cy: 728, w: 400, h: 46, strength: 1 },
      { cx: 720, cy: 731, w: 246, h: 17, strength: 1.5 },
    ],
    camera: { fov: 24, pitch: 9 },
    // profundidade de cada posição (z > 0 = mais perto da câmera); o tamanho aparente é compensado
    depth: { TL: -70, UR: -50, ML: 80, FR: 50, LR: 120, CBL: 260, CTR: -180 },
    mobile: { base: 560, reserve: 200, rows: 620, heightFit: 1070, nudge: 8 },
    mobileSlots: {
      TL: { cx: 502, cy: 176, k: 0.84 },
      UR: { cx: 938, cy: 250, k: 0.8 },
      ML: { cx: 514, cy: 560, k: 0.78 },
      FR: { cx: 934, cy: 514, k: 0.76 },
      LR: { cx: 902, cy: 690, k: 0.78 },
      CBL: { cx: 468, cy: 806, k: 0.74 },
      CTR: { cx: 1004, cy: 66, k: 0.74 },
    },
  },

  render: {
    maxDpr: 2,
    mobileMaxDpr: 1.6,
    minDpr: 1,
    adaptive: true,              // reduz a resolução se o quadro passar de ~20 ms de forma sustentada
    labels: 'assets/cans/labels/labels.json',
  },

  variants: [
    {
      id: 'original',
      name: 'Monster Energy Original Green',
      tab: 'Original',
      word: 'Original',
      short: 'Original',
      can: {
        key: 'monster-energy',
        label: 'assets/cans/labels/monster-energy.webp',
        src: 'assets/cans/monster-energy.webp', fallback: 'assets/cans/monster-energy.png', img: [298, 728], can: [286, 716], pad: 6,
        alt: 'Lata de Monster Energy Original Green, preta com as garras verdes',
        tab: '#86c440', lid: '#cfd3d8', seam: null,
        finish: { metalness: 0.9, roughness: 0.36 },
      },
      colors: {
        bg: '#080c07', light: '#1d3a10', floor: 'rgba(0, 0, 0, .5)', vignette: 'rgba(0, 0, 0, .6)',
        word: ['#d4fa52', '#4fae17'],
        ink: '#f3fae9', inkShadow: 'rgba(0, 0, 0, .35)', accent: '#a6f23c',
        shadow: 'rgba(0, 0, 0, .8)', theme: '#080c07',
      },
      light: { key: 2.9, fill: 0.32, ground: '#0e1a0a', rim: '#9cff2e', rimIntensity: 5.5, rim2: '#e4ffc0', rim2Intensity: 2.2, env: 1.0 },
      art: {
        blade: { hi: '#e8ff9a', mid: '#2f7414', deep: '#123c06', glow: '#b8ff3c' },
        splash: { hi: '#f2ffb8', mid: '#9fe63a', deep: '#3a8a12' },
        drop: { hi: '#f6ffb8', mid: '#a4ec3c', deep: '#3f9c15', edge: '#195008', glow: '#dcff70' },
        shard: { faces: ['#93a683', '#3a4a31', '#0c1209'], rim: '#a3f53c' },
      },
      pieces: [
        { art: 'blade', art2d: 'shard', seed: 3, slot: 'TL', x: 320, y: 118, w: 230, rot: -24 },
        { art: 'splash', art2d: 'drop', seed: 5, slot: 'UR', x: 900, y: 150, w: 230, rot: 8 },
        { art: 'blade', art2d: 'shard', seed: 8, slot: 'ML', x: 240, y: 500, w: 240, rot: 20, shadow: true },
        { art: 'blade', art2d: 'shard', seed: 12, slot: 'FR', x: 1140, y: 470, w: 260, rot: -32, shadow: true },
        { art: 'blade', art2d: 'drop', seed: 21, slot: 'CBL', x: -40, y: 560, w: 300, layer: 'corner' },
        { art: 'splash', art2d: 'shard', seed: 9, slot: 'CTR', x: 1230, y: 10, w: 260, layer: 'corner' },
      ],
      cta: { label: 'Conhecer o Original Green', href: 'https://www.monsterenergy.com/pt-br/energy-drinks/monster-energy/monster-energy-original/' },
    },
    {
      id: 'ultra-white',
      name: 'Monster Energy Ultra White',
      tab: 'Ultra White',
      word: 'White',
      short: 'White',
      can: {
        key: 'monster-ultra',
        label: 'assets/cans/labels/monster-ultra.webp',
        src: 'assets/cans/monster-ultra.webp', fallback: 'assets/cans/monster-ultra.png', img: [294, 730], can: [282, 718], pad: 6,
        alt: 'Lata de Monster Energy Ultra, branca e prateada, sem açúcares',
        tab: '#2b2e33', lid: '#d3d7dc', seam: null,
        finish: { metalness: 0.78, roughness: 0.3 },
        condensation: true,          // microgotas: conceito frio extremo
      },
      colors: {
        bg: '#9eafbb', light: '#c7d4dc', floor: 'rgba(40, 60, 78, .28)', vignette: 'rgba(24, 40, 56, .3)',
        word: ['#ffffff', '#e6eff5'],
        ink: '#0d1922', inkShadow: 'rgba(255, 255, 255, .25)', accent: '#2f9fcf',
        shadow: 'rgba(30, 48, 66, .38)', theme: '#9eafbb',
      },
      light: { key: 2.5, fill: 0.55, ground: '#7d93a3', rim: '#8fe0ff', rimIntensity: 4.2, rim2: '#ffffff', rim2Intensity: 2.6, env: 1.1 },
      art: {
        droplets: { rim: '#9fe0ff' },
        iceShard: { rim: '#8fdcff' },
        ice: { rim: '#6fd0f2' },
        shard: { faces: ['#ffffff', '#dbe8ef', '#a3bccb'], rim: '#6fd0f2' },
      },
      pieces: [
        { art: 'ice', seed: 5, slot: 'TL', x: 378, y: 150, w: 128, rot: -12 },
        { art: 'droplets', art2d: 'shard', seed: 4, slot: 'UR', x: 950, y: 220, w: 110 },
        { art: 'ice', seed: 17, slot: 'ML', x: 290, y: 455, w: 156, rot: 8, shadow: true },
        { art: 'iceShard', art2d: 'shard', seed: 23, slot: 'FR', x: 1220, y: 430, w: 150, rot: -16, shadow: true },
        { art: 'droplets', art2d: 'shard', seed: 7, slot: 'LR', x: 975, y: 590, w: 90, mobileHide: true },
        { art: 'ice', seed: 41, slot: 'CBL', x: -26, y: 568, w: 262, rot: 14, layer: 'corner' },
        { art: 'iceShard', art2d: 'shard', seed: 19, slot: 'CTR', x: 1276, y: 20, w: 214, rot: -20, layer: 'corner' },
      ],
      cta: { label: 'Conhecer o Ultra White', href: 'https://www.monsterenergy.com/pt-br/energy-drinks/monster-ultra/monster-energy-zero-ultra/' },
    },
    {
      id: 'ultra-violet',
      name: 'Monster Energy Ultra Violet',
      tab: 'Ultra Violet',
      word: 'Violet',
      short: 'Violet',
      can: {
        key: 'monster-ultra-violet',
        label: 'assets/cans/labels/monster-ultra-violet.webp',
        src: 'assets/cans/monster-ultra-violet.webp', fallback: 'assets/cans/monster-ultra-violet.png', img: [300, 691], can: [288, 679], pad: 6,
        alt: 'Lata de Monster Energy Ultra Violet, roxa com garras prateadas',
        tab: '#211d29', lid: '#cfd2d8', seam: '#6b45a8',
        finish: { metalness: 0.9, roughness: 0.32 },
      },
      colors: {
        bg: '#210a4e', light: '#43208c', floor: 'rgba(8, 0, 26, .45)', vignette: 'rgba(8, 0, 26, .55)',
        word: ['#f2ebff', '#c9b2ff'],
        ink: '#ffffff', inkShadow: 'rgba(20, 0, 50, .35)', accent: '#c6a6ff',
        shadow: 'rgba(6, 0, 22, .66)', theme: '#210a4e',
      },
      light: { key: 2.7, fill: 0.38, ground: '#1a0840', rim: '#b48bff', rimIntensity: 5, rim2: '#ecdcff', rim2Intensity: 2.2, env: 1.0 },
      art: {
        ribbon: { mid: '#6f3fd0', hi: '#e6d2ff' },
        paisley: { mid: '#5a2bb5', light: '#e3d4ff' },
        splash: { hi: '#f1e6ff', mid: '#9d6bf2', deep: '#4b1aa8' },
        prism: { light: '#efe3ff', mid: '#b691ff', dark: '#7446e0', deep: '#3b1594', rim: '#e6d2ff' },
        drop: { hi: '#f5ecff', mid: '#ab7aff', deep: '#5b25c8', edge: '#2c0b76', glow: '#dcbcff' },
      },
      pieces: [
        { art: 'paisley', art2d: 'prism', seed: 2, slot: 'TL', x: 380, y: 140, w: 150 },
        { art: 'ribbon', art2d: 'drop', seed: 5, slot: 'UR', x: 930, y: 200, w: 190 },
        { art: 'ribbon', art2d: 'drop', seed: 7, slot: 'ML', x: 266, y: 440, w: 200, shadow: true },
        { art: 'splash', art2d: 'drop', seed: 11, slot: 'FR', x: 1206, y: 450, w: 170, shadow: true },
        { art: 'ribbon', art2d: 'drop', seed: 27, slot: 'CBL', x: -30, y: 588, w: 280, layer: 'corner' },
        { art: 'paisley', art2d: 'prism', seed: 19, slot: 'CTR', x: 1270, y: 0, w: 220, layer: 'corner' },
      ],
      cta: { label: 'Conhecer o Ultra Violet', href: 'https://www.monsterenergy.com/pt-br/energy-drinks/monster-ultra/monster-energy-ultra-violet/' },
    },
    {
      id: 'strawberry-dreams',
      name: 'Monster Ultra Strawberry Dreams',
      tab: 'Strawberry Dreams',
      word: 'Strawberry',
      short: 'Dreams',
      can: {
        key: 'monster-ultra-strawberry-dreams',
        label: 'assets/cans/labels/monster-ultra-strawberry-dreams.webp',
        src: 'assets/cans/monster-ultra-strawberry-dreams.webp', fallback: 'assets/cans/monster-ultra-strawberry-dreams.png', img: [290, 711], can: [278, 699], pad: 6,
        alt: 'Lata de Monster Ultra Strawberry Dreams, rosa com ilustrações em vermelho, sem açúcares',
        tab: '#2b2b30', lid: '#d1d5da', seam: null,
        finish: { metalness: 0.85, roughness: 0.34 },
      },
      colors: {
        bg: '#df426c', light: '#ff86a8', floor: 'rgba(110, 8, 40, .3)', vignette: 'rgba(110, 8, 40, .3)',
        word: ['#ffffff', '#ffd9e5'],
        ink: '#360614', inkShadow: 'rgba(255, 255, 255, .22)', accent: '#ffffff',
        shadow: 'rgba(100, 6, 36, .4)', theme: '#df426c',
      },
      light: { key: 2.6, fill: 0.5, ground: '#8e1c40', rim: '#ffb3c9', rimIntensity: 4.2, rim2: '#ffffff', rim2Intensity: 2.2, env: 1.05 },
      art: {
        strawberry: { hi: '#ff6a72', mid: '#e3203c', deep: '#b00d26', edge: '#6e0517', seed: '#fde28a', leaf: '#6cc04e', leafDeep: '#246f2c' },
        strawberryHalf: { mid: '#d8132f', edge: '#8f0a1f', flesh: '#ff5f7c', fleshLight: '#ffc5cf', seed: '#fde28a', leaf: '#6cc04e', leafDeep: '#246f2c' },
        cloud: { top: '#ffffff', mid: '#ffe6ee', bottom: '#f7aac1', shade: '#e2729a' },
      },
      pieces: [
        { art: 'strawberry', seed: 4, slot: 'TL', x: 380, y: 140, w: 118, rot: -14 },
        { art: 'strawberryHalf', seed: 8, slot: 'UR', x: 958, y: 210, w: 122, rot: 16 },
        { art: 'strawberryHalf', seed: 12, slot: 'ML', x: 296, y: 462, w: 140, rot: -12, shadow: true },
        { art: 'strawberry', seed: 9, slot: 'FR', x: 1240, y: 430, w: 132, rot: 20, shadow: true },
        { art: 'strawberry', seed: 15, slot: 'CBL', x: -40, y: 590, w: 280, rot: -20, layer: 'corner' },
        { art: 'strawberryHalf', seed: 7, slot: 'CTR', x: 1250, y: 30, w: 230, rot: 18, layer: 'corner' },
      ],
      cta: { label: 'Conhecer o Strawberry Dreams', href: 'https://www.monsterenergy.com/pt-br/energy-drinks/monster-ultra/monster-ultra-strawberry-dreams/' },
    },
    {
      id: 'mango-loco',
      name: 'Juice Monster Mango Loco',
      tab: 'Mango Loco',
      word: 'Mango Loco',
      short: 'Mango Loco',
      can: {
        key: 'juice-monster-mango-loco',
        label: 'assets/cans/labels/juice-monster-mango-loco.webp',
        src: 'assets/cans/juice-monster-mango-loco.webp', fallback: 'assets/cans/juice-monster-mango-loco.png', img: [299, 725], can: [287, 713], pad: 6,
        alt: 'Lata de Juice Monster Mango Loco, azul com garras laranja e ilustrações do Día de Muertos',
        tab: '#2db4e8', lid: '#cfd3d8', seam: null,
        finish: { metalness: 0.85, roughness: 0.36 },
      },
      colors: {
        bg: '#073e62', light: '#0f6596', floor: 'rgba(0, 14, 34, .42)', vignette: 'rgba(0, 12, 30, .5)',
        word: ['#ffd24a', '#ff8000'],
        ink: '#ffffff', inkShadow: 'rgba(0, 20, 40, .35)', accent: '#ffb22e',
        shadow: 'rgba(0, 14, 32, .6)', theme: '#073e62',
      },
      light: { key: 2.8, fill: 0.4, ground: '#052a43', rim: '#ffab2e', rimIntensity: 5, rim2: '#9fe4ff', rim2Intensity: 2.4, env: 1.0 },
      art: {
        mangoSlice: { top: '#ffc93e', side: '#f99a1c', shade: '#d9680f' },
        splash: { hi: '#fff0b0', mid: '#ffae2a', deep: '#d96400' },
        mango: { top: '#ffc93e', side: '#f99a1c', shade: '#d9680f', fiber: '#c95a06' },
        marigold: { tip: '#ffc21a', mid: '#ff8a0a', base: '#c2410c', line: '#6e2405' },
        drop: { hi: '#fff3bd', mid: '#ffb630', deep: '#e26a00', edge: '#963b00', glow: '#ffe27a' },
      },
      pieces: [
        { art: 'marigold', seed: 3, slot: 'TL', x: 376, y: 146, w: 122 },
        { art: 'mangoSlice', art2d: 'mango', seed: 6, slot: 'UR', x: 940, y: 200, w: 170, rot: 18 },
        { art: 'mango', seed: 14, slot: 'ML', x: 292, y: 462, w: 142, rot: -8, shadow: true },
        { art: 'mangoSlice', art2d: 'mango', seed: 9, slot: 'FR', x: 1200, y: 430, w: 180, rot: -25, shadow: true },
        { art: 'splash', art2d: 'drop', seed: 17, slot: 'LR', x: 960, y: 590, w: 130, shadow: true, mobileHide: true },
        { art: 'mango', seed: 22, slot: 'CBL', x: -22, y: 576, w: 252, rot: 10, layer: 'corner' },
        { art: 'marigold', seed: 27, slot: 'CTR', x: 1274, y: 22, w: 212, layer: 'corner' },
      ],
      cta: { label: 'Conhecer o Mango Loco', href: 'https://www.monsterenergy.com/pt-br/energy-drinks/juice-monster/monster-energy-juice-mango-loco/' },
    },
  ],
};
