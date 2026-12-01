/**
 * Painel de desempenho (só com ?debug=perf): FPS real, tempo de quadro (média e p95),
 * custo de CPU da cena 3D por quadro, draw calls, triângulos, DPR e escala de qualidade.
 * Serve para validar a fluidez no navegador físico, com a janela em foco.
 */
export function mountPerfHUD(world) {
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;left:12px;top:50%;transform:translateY(-50%);z-index:50;padding:10px 12px;'
    + 'font:12px/1.5 ui-monospace,Consolas,monospace;color:#e8ffe0;background:rgba(0,0,0,.72);border-radius:4px;pointer-events:none;white-space:pre';
  document.body.appendChild(box);
  const deltas = [];
  let last = performance.now(), cpu = 0, cpuN = 0;
  if (world) {
    const orig = world.tick;
    world.stop();
    world.tick = (a, b) => { const t = performance.now(); orig(a, b); cpu += performance.now() - t; cpuN++; };
    world.start();
  }
  const loop = (t) => {
    deltas.push(t - last); last = t;
    if (deltas.length > 240) deltas.shift();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  setInterval(() => {
    const s = deltas.slice().sort((a, b) => a - b);
    const avg = s.reduce((a, b) => a + b, 0) / Math.max(1, s.length);
    const p95 = s[Math.floor(s.length * 0.95)] || 0;
    const info = world ? world.renderer.info.render : null;
    box.textContent = [
      `FPS        ${Math.round(1000 / avg)}`,
      `quadro     ${avg.toFixed(1)} ms (p95 ${p95.toFixed(1)})`,
      `>20 ms     ${s.filter((x) => x > 20).length} de ${s.length}`,
      world ? `CPU 3D     ${(cpu / Math.max(1, cpuN)).toFixed(2)} ms` : 'modo 2D',
      info ? `draw calls ${info.calls}` : '',
      info ? `triângulos ${info.triangles}` : '',
      world ? `DPR        ${world.renderer.getPixelRatio().toFixed(2)} (qualidade ${world.quality.scale.toFixed(2)})` : '',
    ].filter(Boolean).join('\n');
    cpu = 0; cpuN = 0;
  }, 1000);
}
