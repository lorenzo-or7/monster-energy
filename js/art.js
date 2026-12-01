/**
 * Arte 2D de fallback (SVG procedural) — usada apenas quando o dispositivo não tem WebGL.
 * No modo 3D os mesmos ingredientes são modelados em js/three/ingredients.js.
 *
 * Cada gerador recebe { seed, colors } e devolve { url, ratio }:
 *   url   → data URI pronto para background-image
 *   ratio → largura / altura do viewBox
 */

  /* ---------- utilitários ---------- */
  const f = (n) => Math.round(n * 10) / 10;
  const TAU = Math.PI * 2;

  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hex(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function ramp(stops, t) {
    t = Math.min(1, Math.max(0, t));
    const s = t * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(s));
    return mix(stops[i], stops[i + 1], s - i);
  }
  const poly = (pts) => 'M' + pts.map((p) => f(p[0]) + ',' + f(p[1])).join('L') + 'Z';
  const line = (pts) => 'M' + pts.map((p) => f(p[0]) + ',' + f(p[1])).join('L');

  // Catmull-Rom fechado → Bézier cúbica
  function smooth(pts, tension) {
    const k = tension || 1 / 6, n = pts.length;
    let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      d += `C${f(p1[0] + (p2[0] - p0[0]) * k)},${f(p1[1] + (p2[1] - p0[1]) * k)} ` +
           `${f(p2[0] - (p3[0] - p1[0]) * k)},${f(p2[1] - (p3[1] - p1[1]) * k)} ${f(p2[0])},${f(p2[1])}`;
    }
    return d + 'Z';
  }
  function stops(list) {
    return list.map((s) => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] != null ? ` stop-opacity="${s[2]}"` : ''}/>`).join('');
  }
  function lin(id, x1, y1, x2, y2, list, user) {
    return `<linearGradient id="${id}"${user ? ' gradientUnits="userSpaceOnUse"' : ''} x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}">${stops(list)}</linearGradient>`;
  }
  function rad(id, attrs, list) {
    return `<radialGradient id="${id}" ${attrs}>${stops(list)}</radialGradient>`;
  }
  const blurFilter = (id, sd) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;
  const wrap = (w, h, defs, body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`;
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  function inQuad(q, s, t) { // q = [a, b, c, d] — a→b borda superior, d→c inferior
    return lerp(lerp(q[0], q[1], s), lerp(q[3], q[2], s), t);
  }

  /* ---------- gota / bolha de líquido em gravidade zero ---------- */
  function drop(o) {
    const r = rng(o.seed || 1), c = o.colors;
    const N = 10, a = 0.035 + r() * 0.05, p = r() * TAU, b = 0.02 + r() * 0.035, q = r() * TAU, sx = 1 + r() * 0.1;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * TAU;
      const rr = 82 * (1 + a * Math.sin(2 * t + p) + b * Math.sin(3 * t + q));
      pts.push([100 + Math.cos(t) * rr * sx, 100 + Math.sin(t) * rr]);
    }
    const d = smooth(pts);
    const defs =
      rad('b', 'cx="42%" cy="38%" r="68%" fx="34%" fy="28%"', [[0, c.hi], [0.36, c.mid], [0.8, c.deep], [1, c.edge]]) +
      rad('g', 'cx="60%" cy="92%" r="58%"', [[0, c.glow, 0.95], [1, c.glow, 0]]) +
      lin('s', 0, 0, 0.35, 1, [[0, '#fff', 0.95], [1, '#fff', 0]]) +
      lin('r', 0, 0, 1, 1, [[0.5, c.glow, 0], [1, c.glow, 0.9]]) +
      `<clipPath id="c"><path d="${d}"/></clipPath>`;
    const body =
      `<path d="${d}" fill="url(#b)"/>` +
      `<g clip-path="url(#c)"><ellipse cx="118" cy="178" rx="92" ry="54" fill="url(#g)"/>` +
      `<path d="${d}" fill="none" stroke="url(#r)" stroke-width="8"/></g>` +
      `<rect x="44" y="44" width="58" height="30" rx="15" transform="rotate(-32 73 59)" fill="url(#s)"/>` +
      `<circle cx="140" cy="62" r="4.5" fill="#fff" fill-opacity=".75"/>`;
    return { svg: wrap(200, 200, defs, body), ratio: 1 };
  }

  /* ---------- estilhaço facetado (obsidiana, geada) ---------- */
  function shard(o) {
    const r = rng(o.seed || 7), c = o.colors;
    const N = 5 + Math.floor(r() * 2);
    const axis = r() * Math.PI, ca = Math.cos(axis), sa = Math.sin(axis);
    let pts = [];
    for (let i = 0; i < N; i++) {
      const t = ((i + r() * 0.55) / N) * TAU;
      let x = Math.cos(t), y = Math.sin(t);
      const k = 0.6 + r() * 0.4;
      const u = (x * ca + y * sa) * 1.36, v = (-x * sa + y * ca) * 0.7;
      x = u * ca - v * sa; y = u * sa + v * ca;
      pts.push([x * k, y * k]);
    }
    // normaliza na caixa 200×200 com margem
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = 176 / Math.max(maxX - minX, maxY - minY);
    const ox = 100 - ((minX + maxX) / 2) * sc, oy = 100 - ((minY + maxY) / 2) * sc;
    pts = pts.map((p) => [p[0] * sc + ox, p[1] * sc + oy]);
    const cx = pts.reduce((s, p) => s + p[0], 0) / N, cy = pts.reduce((s, p) => s + p[1], 0) / N;
    const apex = [cx - 8 + (r() - 0.5) * 14, cy - 10 + (r() - 0.5) * 14];
    const L = [-0.62, -0.78];

    let defs = blurFilter('gl', 2.2), facets = '', edges = '', ridges = '';
    for (let i = 0; i < N; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % N];
      const mid = lerp(p1, p2, 0.5);
      let nx = mid[0] - apex[0], ny = mid[1] - apex[1];
      const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const lum = (nx * L[0] + ny * L[1] + 1) / 2;
      const col = ramp(c.faces, 1 - lum);
      defs += lin('f' + i, apex[0], apex[1], mid[0], mid[1], [[0, mix(col, '#ffffff', 0.22)], [1, col]], true);
      facets += `<path d="${poly([apex, p1, p2])}" fill="url(#f${i})" stroke="url(#f${i})" stroke-width=".6" stroke-linejoin="round"/>`;
      // normal externa da aresta
      let ex = p2[1] - p1[1], ey = -(p2[0] - p1[0]);
      const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el;
      if ((mid[0] - cx) * ex + (mid[1] - cy) * ey < 0) { ex = -ex; ey = -ey; }
      const face = ex * L[0] + ey * L[1];
      if (face > 0.15) edges += `<path d="${line([p1, p2])}" stroke="#fff" stroke-opacity=".85" stroke-width="1.8" stroke-linecap="round"/>`;
      else if (face < -0.25) edges += `<path d="${line([p1, p2])}" stroke="${c.rim}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="${line([p1, p2])}" stroke="${c.rim}" stroke-width="7" stroke-opacity=".45" stroke-linecap="round" filter="url(#gl)"/>`;
      ridges += `<path d="${line([apex, p1])}" stroke="#fff" stroke-opacity=".22" stroke-width="1"/>`;
    }
    const body = facets + ridges + edges + `<circle cx="${f(apex[0])}" cy="${f(apex[1])}" r="2.4" fill="#fff" fill-opacity=".9"/>`;
    return { svg: wrap(200, 200, defs, body), ratio: 1 };
  }

  /* ---------- prisma de ametista ---------- */
  function prism(o) {
    const r = rng(o.seed || 3), c = o.colors;
    const ax = 56 + (r() - 0.5) * 10, ay = 6;
    const xL = 14, xLi = 42 + (r() - 0.5) * 6, xRi = 82 + (r() - 0.5) * 6, xR = 106;
    const yL = 74 + (r() - 0.5) * 8, yLi = 90, yRi = 88, yR = 70 + (r() - 0.5) * 8, yb = 236;
    const A = [ax, ay];
    const bl = [[xL, yL], [xLi, yLi], [xLi, yb], [xL, yb - 10]];
    const bc = [[xLi, yLi], [xRi, yRi], [xRi, yb - 2], [xLi, yb]];
    const br = [[xRi, yRi], [xR, yR], [xR, yb - 12], [xRi, yb - 2]];
    const tl = [[xL, yL], [xLi, yLi], A], tc = [[xLi, yLi], [xRi, yRi], A], tr = [[xRi, yRi], [xR, yR], A];
    const defs =
      lin('l', 0, 0, 0, 1, [[0, c.light], [1, c.mid]]) +
      lin('c', 0, 0, 0, 1, [[0, c.mid], [0.55, c.dark], [1, c.deep]]) +
      lin('r', 0, 0, 0, 1, [[0, c.dark], [1, c.deep]]) +
      lin('t1', 0, 0, 1, 1, [[0, mix(c.light, '#ffffff', 0.5)], [1, c.light]]) +
      lin('t2', 0, 0, 0, 1, [[0, c.light], [1, c.mid]]) +
      lin('t3', 0, 0, 0, 1, [[0, c.mid], [1, c.dark]]) +
      lin('fd', 0, 0, 0, 1, [[0, '#fff'], [0.72, '#fff'], [1, '#000']]) +
      `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="240"><rect width="120" height="240" fill="url(#fd)"/></mask>` +
      blurFilter('gl', 2.5);
    const vein = (x1, y1, x2, y2, o2) => `<path d="M${f(x1)},${f(y1)}L${f(x2)},${f(y2)}" stroke="#fff" stroke-opacity="${o2}" stroke-width="1.2"/>`;
    const body =
      `<g mask="url(#m)">` +
      `<path d="${poly(bl)}" fill="url(#l)"/><path d="${poly(bc)}" fill="url(#c)"/><path d="${poly(br)}" fill="url(#r)"/>` +
      `<path d="${poly(tl)}" fill="url(#t1)"/><path d="${poly(tc)}" fill="url(#t2)"/><path d="${poly(tr)}" fill="url(#t3)"/>` +
      vein(xLi + 8, 120, xLi + 20, 200, 0.2) + vein(xLi + 16, 104, xLi + 24, 150, 0.14) +
      `<path d="M${f(xLi)},${f(yLi)}L${f(xLi)},${f(yb - 40)}" stroke="#fff" stroke-opacity=".8" stroke-width="1.6"/>` +
      `<path d="M${f(xL)},${f(yL)}L${f(ax)},${f(ay)}L${f(xR)},${f(yR)}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.4" stroke-linejoin="round"/>` +
      `<path d="M${f(xLi)},${f(yLi)}L${f(ax)},${f(ay)}L${f(xRi)},${f(yRi)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>` +
      `<path d="M${f(xR)},${f(yR)}L${f(xR)},${f(yb - 12)}" stroke="${c.rim}" stroke-width="2.4"/>` +
      `<path d="M${f(xR)},${f(yR)}L${f(xR)},${f(yb - 12)}" stroke="${c.rim}" stroke-opacity=".5" stroke-width="7" filter="url(#gl)"/>` +
      `</g><circle cx="${f(ax)}" cy="${f(ay + 3)}" r="2.2" fill="#fff"/>`;
    return { svg: wrap(120, 240, defs, body), ratio: 0.5 };
  }

  /* ---------- cubo (gelo, manga) ---------- */
  function cube(r, j) {
    const J = () => (r() - 0.5) * j;
    return {
      Tt: [100 + J(), 24 + J()], Tr: [172 + J(), 60 + J()], Tf: [100 + J(), 98 + J()], Tl: [28 + J(), 62 + J()],
      Br: [170 + J(), 142 + J()], Bf: [100 + J(), 180 + J()], Bl: [30 + J(), 144 + J()],
    };
  }

  function ice(o) {
    const r = rng(o.seed || 11), c = o.colors, g = cube(r, 12);
    const top = [g.Tt, g.Tr, g.Tf, g.Tl], left = [g.Tl, g.Tf, g.Bf, g.Bl], right = [g.Tf, g.Tr, g.Br, g.Bf];
    const sil = [g.Tt, g.Tr, g.Br, g.Bf, g.Bl, g.Tl];
    const defs =
      lin('gt', g.Tt[0], g.Tt[1], g.Tf[0], g.Tf[1], [[0, '#ffffff', 0.97], [1, '#e2f0f7', 0.92]], true) +
      lin('gl', g.Tl[0], g.Tl[1], g.Bf[0], g.Bf[1], [[0, '#d3e8f3', 0.93], [1, '#98bdd2', 0.88]], true) +
      lin('gr', g.Tr[0], g.Tr[1], g.Bf[0], g.Bf[1], [[0, '#eef8fc', 0.95], [1, '#b6d3e3', 0.9]], true) +
      blurFilter('bl', 8) + blurFilter('gw', 2.2);
    let detail = '';
    // fissuras internas
    for (const q of [left, right]) {
      for (let k = 0; k < 2; k++) {
        const a = inQuad(q, 0.15 + r() * 0.3, 0.15 + r() * 0.3), b = inQuad(q, 0.5 + r() * 0.35, 0.55 + r() * 0.35);
        const m = lerp(a, b, 0.5); m[0] += (r() - 0.5) * 14; m[1] += (r() - 0.5) * 10;
        detail += `<path d="M${f(a[0])},${f(a[1])}Q${f(m[0])},${f(m[1])} ${f(b[0])},${f(b[1])}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/>` +
          `<path d="M${f(a[0] + 1.5)},${f(a[1] + 1.5)}Q${f(m[0] + 1.5)},${f(m[1] + 1.5)} ${f(b[0] + 1.5)},${f(b[1] + 1.5)}" fill="none" stroke="#6f97ae" stroke-opacity=".3" stroke-width=".9"/>`;
      }
    }
    // microbolhas
    for (let k = 0; k < 7; k++) {
      const q = k % 2 ? left : right, p = inQuad(q, 0.15 + r() * 0.7, 0.2 + r() * 0.7), rr = 1.3 + r() * 2.2;
      detail += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(rr)}" fill="#fff" fill-opacity=".18" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/>`;
    }
    const body =
      `<path d="${poly(sil)}" fill="#cde2ee" fill-opacity=".9" stroke="#cde2ee" stroke-opacity=".9" stroke-width="18" stroke-linejoin="round"/>` +
      `<path d="${poly(left)}" fill="url(#gl)"/><path d="${poly(right)}" fill="url(#gr)"/><path d="${poly(top)}" fill="url(#gt)"/>` +
      `<ellipse cx="100" cy="112" rx="38" ry="32" fill="#fff" fill-opacity=".6" filter="url(#bl)"/>` + detail +
      `<path d="${line([g.Tl, g.Tf, g.Tr])}" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${line([g.Tf, g.Bf])}" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/>` +
      `<path d="${line([g.Tl, g.Tt, g.Tr])}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="${line([g.Bl, g.Bf, g.Br])}" fill="none" stroke="#7fa6bd" stroke-opacity=".55" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="${line([g.Tr, g.Br])}" stroke="${c.rim}" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="${line([g.Tr, g.Br])}" stroke="${c.rim}" stroke-opacity=".5" stroke-width="7" filter="url(#gw)"/>` +
      `<circle cx="${f(g.Tl[0] + 16)}" cy="${f(g.Tl[1] + 2)}" r="3.4" fill="#fff"/>`;
    return { svg: wrap(200, 200, defs, body), ratio: 1 };
  }

  function mango(o) {
    const r = rng(o.seed || 21), c = o.colors, g = cube(r, 14);
    const top = [g.Tt, g.Tr, g.Tf, g.Tl], left = [g.Tl, g.Tf, g.Bf, g.Bl], right = [g.Tf, g.Tr, g.Br, g.Bf];
    const sil = [g.Tt, g.Tr, g.Br, g.Bf, g.Bl, g.Tl];
    const defs =
      lin('gt', g.Tt[0], g.Tt[1], g.Tf[0], g.Tf[1], [[0, c.top], [1, mix(c.top, c.side, 0.35)]], true) +
      lin('gl', g.Tl[0], g.Tl[1], g.Bf[0], g.Bf[1], [[0, c.side], [1, c.shade]], true) +
      lin('gr', g.Tr[0], g.Tr[1], g.Bf[0], g.Bf[1], [[0, mix(c.side, c.top, 0.4)], [1, c.side]], true) +
      blurFilter('bl', 3);
    let fibers = '';
    for (const [q, col, n] of [[left, c.fiber, 7], [right, c.fiber, 7], [top, c.fiber, 5]]) {
      for (let k = 0; k < n; k++) {
        const s = (k + 0.5 + (r() - 0.5) * 0.6) / n;
        const a = inQuad(q, s, 0.06), b = inQuad(q, Math.min(0.97, Math.max(0.03, s + (r() - 0.5) * 0.12)), 0.94);
        const m = lerp(a, b, 0.5); m[0] += (r() - 0.5) * 6;
        fibers += `<path d="M${f(a[0])},${f(a[1])}Q${f(m[0])},${f(m[1])} ${f(b[0])},${f(b[1])}" fill="none" stroke="${col}" stroke-opacity="${f(0.16 + r() * 0.14)}" stroke-width="${f(0.9 + r() * 0.9)}"/>`;
      }
    }
    // reflexos de suco
    const gloss = [];
    for (let k = 0; k < 4; k++) {
      const q = [top, right, left, top][k], p = inQuad(q, 0.25 + r() * 0.5, 0.25 + r() * 0.5);
      gloss.push(`<ellipse cx="${f(p[0])}" cy="${f(p[1])}" rx="${f(3 + r() * 5)}" ry="${f(1.6 + r() * 2)}" transform="rotate(${f(-25 + r() * 20)} ${f(p[0])} ${f(p[1])})" fill="#fff" fill-opacity="${f(0.45 + r() * 0.35)}"/>`);
    }
    const body =
      `<path d="${poly(sil)}" fill="${c.side}" stroke="${c.side}" stroke-width="22" stroke-linejoin="round"/>` +
      `<path d="${poly(left)}" fill="url(#gl)"/><path d="${poly(right)}" fill="url(#gr)"/><path d="${poly(top)}" fill="url(#gt)"/>` +
      fibers +
      `<path d="${line([g.Tl, g.Tf, g.Tr])}" fill="none" stroke="${mix(c.top, '#ffffff', 0.55)}" stroke-opacity=".8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" filter="url(#bl)"/>` +
      `<path d="${line([g.Tl, g.Tf, g.Tr])}" fill="none" stroke="${mix(c.top, '#ffffff', 0.4)}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<ellipse cx="${f((g.Tt[0] + g.Tl[0]) / 2 + 12)}" cy="${f((g.Tt[1] + g.Tf[1]) / 2 - 4)}" rx="22" ry="7" transform="rotate(-22 ${f((g.Tt[0] + g.Tl[0]) / 2 + 12)} ${f((g.Tt[1] + g.Tf[1]) / 2 - 4)})" fill="#fff" fill-opacity=".45" filter="url(#bl)"/>` +
      gloss.join('');
    return { svg: wrap(200, 200, defs, body), ratio: 1 };
  }

  /* ---------- cempasúchil (flor do Día de Muertos presente na lata) ---------- */
  function marigold(o) {
    const r = rng(o.seed || 31), c = o.colors;
    const petal = (r0, r1, w) => {
      const m = r0 + (r1 - r0) * 0.45;
      return `M${f(-w * 0.26)},${f(-r0)}C${f(-w * 0.55)},${f(-m)} ${f(-w * 0.62)},${f(-(r1 - w * 0.35))} ${f(-w * 0.46)},${f(-(r1 - w * 0.12))}` +
        `Q${f(-w * 0.31)},${f(-(r1 + w * 0.07))} ${f(-w * 0.15)},${f(-(r1 - w * 0.07))}` +
        `Q0,${f(-(r1 + w * 0.13))} ${f(w * 0.15)},${f(-(r1 - w * 0.07))}` +
        `Q${f(w * 0.31)},${f(-(r1 + w * 0.07))} ${f(w * 0.46)},${f(-(r1 - w * 0.12))}` +
        `C${f(w * 0.62)},${f(-(r1 - w * 0.35))} ${f(w * 0.55)},${f(-m)} ${f(w * 0.26)},${f(-r0)}Z`;
    };
    const rings = [
      { n: 22, r0: 40, r1: 95, w: 24, g: [c.base, c.mid, c.tip] },
      { n: 18, r0: 28, r1: 76, w: 22, g: [c.base, c.mid, mix(c.tip, c.mid, 0.25)] },
      { n: 14, r0: 16, r1: 55, w: 19, g: [mix(c.base, '#000000', 0.1), c.mid, mix(c.tip, c.mid, 0.4)] },
      { n: 9, r0: 6, r1: 32, w: 15, g: [mix(c.base, '#000000', 0.2), c.base, c.mid] },
    ];
    let defs = `<filter id="ds" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2.2" stdDeviation="2.2" flood-color="${c.line}" flood-opacity=".55"/></filter>`;
    let body = '';
    rings.forEach((ring, i) => {
      defs += rad('r' + i, `gradientUnits="userSpaceOnUse" cx="100" cy="100" r="${ring.r1}"`,
        [[0, ring.g[0]], [f(ring.r0 / ring.r1), ring.g[0]], [0.72, ring.g[1]], [1, ring.g[2]]]);
      const off = r() * 360;
      let g = '';
      for (let k = 0; k < ring.n; k++) {
        const a = off + (k / ring.n) * 360 + (r() - 0.5) * 6;
        const s = 0.9 + r() * 0.16;
        g += `<path transform="translate(100 100) rotate(${f(a)}) scale(${f(s)})" d="${petal(ring.r0, ring.r1, ring.w)}"/>`;
      }
      body += `<g fill="url(#r${i})" stroke="${c.line}" stroke-opacity=".38" stroke-width=".8" filter="url(#ds)">${g}</g>`;
    });
    defs += rad('cn', 'cx="45%" cy="40%" r="60%"', [[0, mix(c.base, '#ffffff', 0.15)], [1, mix(c.base, '#000000', 0.35)]]);
    body += `<circle cx="100" cy="100" r="9" fill="url(#cn)"/>`;
    for (let k = 0; k < 7; k++) {
      const a = r() * TAU, d = r() * 6;
      body += `<circle cx="${f(100 + Math.cos(a) * d)}" cy="${f(100 + Math.sin(a) * d)}" r="1.1" fill="${c.tip}" fill-opacity=".8"/>`;
    }
    body += `<ellipse cx="78" cy="70" rx="30" ry="18" transform="rotate(-30 78 70)" fill="#fff" fill-opacity=".12"/>`;
    return { svg: wrap(200, 200, defs, body), ratio: 1 };
  }

  /* ---------- morango inteiro e meio morango ---------- */
  const BERRY = [
    [100, 50], [128, 40], [160, 46], [180, 72], [182, 104], [170, 140], [148, 176], [122, 202],
    [100, 212], [78, 202], [52, 176], [30, 140], [18, 104], [20, 72], [40, 46], [72, 40],
  ];
  const HW_Y = [40, 60, 80, 104, 130, 160, 185, 205, 212];
  const HW_V = [40, 74, 81, 82, 76, 62, 42, 18, 0];
  function halfWidth(y) {
    if (y <= HW_Y[0]) return HW_V[0];
    for (let i = 1; i < HW_Y.length; i++) if (y <= HW_Y[i]) return HW_V[i - 1] + (HW_V[i] - HW_V[i - 1]) * (y - HW_Y[i - 1]) / (HW_Y[i] - HW_Y[i - 1]);
    return 0;
  }
  function leaf(x, y, ang, L, w, grad) {
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">` +
      `<path d="M0,0C${f(L * 0.3)},${f(-w)} ${f(L * 0.75)},${f(-w * 0.8)} ${f(L)},0C${f(L * 0.75)},${f(w * 0.8)} ${f(L * 0.3)},${f(w)} 0,0Z" fill="url(#${grad})"/>` +
      `<path d="M2,0L${f(L * 0.85)},0" stroke="#c9ee8f" stroke-opacity=".5" stroke-width="1.1"/></g>`;
  }

  function strawberry(o) {
    const r = rng(o.seed || 41), c = o.colors;
    const d = smooth(BERRY);
    const defs =
      rad('b', 'cx="38%" cy="34%" r="74%" fx="32%" fy="28%"', [[0, c.hi], [0.35, c.mid], [0.75, c.deep], [1, c.edge]]) +
      lin('lf', 0, 0, 1, 0, [[0, c.leafDeep], [0.5, c.leaf], [1, c.leafDeep]]) +
      `<clipPath id="cp"><path d="${d}"/></clipPath>` + blurFilter('bl', 5) + blurFilter('b2', 2);
    let seeds = '';
    let row = 0;
    for (let y = 66; y <= 202; y += 12.5, row++) {
      const hw = halfWidth(y);
      const sc = 0.72 + 0.28 * Math.min(1, hw / 80);
      for (let x = 100 - 90 + (row % 2 ? 7.5 : 0); x <= 190; x += 15) {
        const dx = x - 100 + (r() - 0.5) * 3, rel = dx / hw;
        if (!isFinite(rel) || Math.abs(rel) > 0.88) continue;
        const sx = Math.sqrt(1 - rel * rel), px = 100 + dx, py = y + (r() - 0.5) * 3, rot = rel * 24;
        seeds += `<g transform="translate(${f(px)} ${f(py)}) rotate(${f(rot)})">` +
          `<ellipse rx="${f(4.6 * sx * sc)}" ry="${f(5.4 * sc)}" fill="${c.edge}" fill-opacity=".5"/>` +
          `<ellipse cy="-.6" rx="${f(1.9 * sx * sc)}" ry="${f(3 * sc)}" fill="${c.seed}"/>` +
          `<circle cx="${f(-0.6 * sx)}" cy="-1.8" r=".8" fill="#fff" fill-opacity=".8"/></g>`;
      }
    }
    // folhas: primeiro as de trás (para cima), depois as que caem sobre os ombros
    const back = [[-120, 30, 9], [-62, 30, 9], [-92, 22, 8]];
    const front = [[200, 46, 12], [160, 44, 13], [128, 34, 11], [-20, 44, 12], [20, 46, 13], [54, 34, 11]];
    let leaves = '';
    for (const [a, L, w] of back) leaves += leaf(100, 48, a + (r() - 0.5) * 10, L, w, 'lf');
    for (const [a, L, w] of front) leaves += leaf(100, 48, a + (r() - 0.5) * 10, L * (0.9 + r() * 0.2), w, 'lf');
    const body =
      `<path d="${d}" fill="url(#b)"/>` +
      `<g clip-path="url(#cp)"><ellipse cx="100" cy="54" rx="80" ry="18" fill="${c.edge}" fill-opacity=".55" filter="url(#bl)"/>` + seeds +
      `<ellipse cx="66" cy="100" rx="15" ry="32" transform="rotate(18 66 100)" fill="#fff" fill-opacity=".32" filter="url(#bl)"/>` +
      `<ellipse cx="152" cy="150" rx="10" ry="34" transform="rotate(-24 152 150)" fill="${c.hi}" fill-opacity=".35" filter="url(#b2)"/></g>` +
      `<path d="M100,48C101,36 104,26 108,14" fill="none" stroke="${c.leafDeep}" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M99,44C100,34 102,26 105,17" fill="none" stroke="${c.leaf}" stroke-width="2" stroke-linecap="round"/>` +
      leaves;
    return { svg: wrap(200, 220, defs, body), ratio: 200 / 220 };
  }

  function strawberryHalf(o) {
    const r = rng(o.seed || 51), c = o.colors;
    const C0 = [100, 128];
    const scaled = (k, dy) => BERRY.map((p) => [C0[0] + (p[0] - C0[0]) * k, C0[1] + (p[1] - C0[1]) * k + (dy || 0)]);
    const skin = smooth(BERRY), flesh = smooth(scaled(0.9)), core = smooth(scaled(0.42, 4));
    const defs =
      lin('sk', 0, 0, 1, 1, [[0, c.mid], [1, c.edge]]) +
      rad('fl', 'cx="50%" cy="54%" r="58%"', [[0, '#fff4f5'], [0.38, c.fleshLight], [0.72, c.flesh], [1, c.mid]]) +
      lin('lf', 0, 0, 1, 0, [[0, c.leafDeep], [0.5, c.leaf], [1, c.leafDeep]]) +
      blurFilter('b2', 2.4) + blurFilter('bl', 5);
    let streaks = '';
    const fl = scaled(0.86), co = scaled(0.42, 4);
    for (let i = 0; i < fl.length; i++) {
      for (let k = 0; k < 2; k++) {
        const t = k * 0.5 + r() * 0.2;
        const a = lerp(co[i], co[(i + 1) % co.length], t), b = lerp(fl[i], fl[(i + 1) % fl.length], t);
        const m = lerp(a, b, 0.5); m[0] += (r() - 0.5) * 8;
        streaks += `<path d="M${f(a[0])},${f(a[1])}Q${f(m[0])},${f(m[1])} ${f(b[0])},${f(b[1])}" fill="none" stroke="#fff" stroke-opacity="${f(0.28 + r() * 0.2)}" stroke-width="${f(1.2 + r() * 1.4)}" stroke-linecap="round"/>`;
      }
    }
    let seeds = '';
    const rim = scaled(0.95);
    for (let i = 0; i < rim.length; i++) {
      for (let k = 0; k < 2; k++) {
        const p = lerp(rim[i], rim[(i + 1) % rim.length], k * 0.5 + 0.25);
        if (p[1] < 54) continue;
        seeds += `<ellipse cx="${f(p[0])}" cy="${f(p[1])}" rx="1.6" ry="2.3" fill="${c.seed}"/>`;
      }
    }
    let leaves = '';
    for (const [a, L, w] of [[205, 36, 10], [170, 30, 9], [-25, 36, 10], [10, 30, 9]]) leaves += leaf(100, 47, a + (r() - 0.5) * 8, L, w, 'lf');
    const body =
      `<path d="${skin}" fill="url(#sk)"/>` +
      `<path d="${flesh}" fill="url(#fl)"/>` + streaks +
      `<path d="${core}" fill="#fff6f7" fill-opacity=".88" filter="url(#b2)"/>` + seeds +
      `<ellipse cx="74" cy="96" rx="16" ry="30" transform="rotate(20 74 96)" fill="#fff" fill-opacity=".3" filter="url(#bl)"/>` +
      (c.noLeaves ? '' : `<path d="M100,48C100,40 101,34 103,28" fill="none" stroke="${c.leafDeep}" stroke-width="6" stroke-linecap="round"/>` + leaves);
    return { svg: wrap(200, 220, defs, body), ratio: 200 / 220 };
  }

  /* ---------- nuvem (o "Dreams" da lata) ---------- */
  function cloud(o) {
    const r = rng(o.seed || 61), c = o.colors;
    const lobes = [[64, 96, 40], [106, 70, 48], [152, 62, 40], [188, 90, 34], [38, 112, 26], [212, 114, 22], [130, 104, 44], [90, 110, 36]]
      .map(([x, y, rr]) => [x + (r() - 0.5) * 6, y + (r() - 0.5) * 6, rr * (0.94 + r() * 0.12)]);
    const shape = lobes.map(([x, y, rr]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}"/>`).join('') +
      `<ellipse cx="124" cy="128" rx="100" ry="14"/>`;
    let defs =
      lin('cg', 0, 20, 0, 142, [[0, c.top], [0.55, c.mid], [1, c.bottom]], true) +
      `<clipPath id="cp">${shape}</clipPath>` + blurFilter('bl', 8);
    let hl = '';
    lobes.slice(0, 4).forEach(([x, y, rr], i) => {
      defs += rad('h' + i, `gradientUnits="userSpaceOnUse" cx="${f(x - rr * 0.3)}" cy="${f(y - rr * 0.38)}" r="${f(rr * 0.85)}"`, [[0, '#fff', 0.9], [1, '#fff', 0]]);
      hl += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="url(#h${i})"/>`;
    });
    const body =
      `<g fill="url(#cg)">${shape}</g>` +
      `<g clip-path="url(#cp)">${hl}<ellipse cx="128" cy="146" rx="124" ry="26" fill="${c.shade}" fill-opacity=".5" filter="url(#bl)"/></g>`;
    return { svg: wrap(240, 150, defs, body), ratio: 240 / 150 };
  }

  /* ---------- registro + cache ---------- */
  const GEN = { drop, shard, prism, ice, mango, marigold, strawberry, strawberryHalf, cloud };
  const cache = new Map();

  export function renderArt(type, colors, seed) {
    const key = type + '|' + seed + '|' + JSON.stringify(colors);
    if (cache.has(key)) return cache.get(key);
    const gen = GEN[type];
    if (!gen) throw new Error('art: tipo desconhecido "' + type + '"');
    const out = gen({ seed, colors });
    const res = { url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out.svg), ratio: out.ratio, svg: out.svg };
    cache.set(key, res);
    return res;
  }

  // proporção (largura/altura) de cada tipo — usada também pelo layout 3D
  export const ART_RATIO = { drop: 1, shard: 1, prism: 0.5, ice: 1, mango: 1, marigold: 1, strawberry: 200 / 220, strawberryHalf: 200 / 220, cloud: 240 / 150 };
  export const BERRY_OUTLINE = BERRY;
