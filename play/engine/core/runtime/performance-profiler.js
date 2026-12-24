// Локальний профайлер, увімкнення лише за запитом. Немає телеметрії або відправлення даних.
'use strict';
(() => {
  let active = false, elapsedAt = null, stoppedAt = null, counters = Object.create(null);
  let renderFrames = 0, renderTotals = {}, renderLast = null;
  // Кільцевий буфер обмежує використання пам'яті при тривалому записі.
  function measure(name, fn) {
    return function () {
      if (!active) return fn.apply(this, arguments);
      const start = performance.now();
      try { return fn.apply(this, arguments); }
      finally {
        const ms = performance.now() - start;
        const c = counters[name] || (counters[name] = { calls: 0, total: 0, max: 0, samples: new Float64Array(4096) });
        c.samples[c.calls++ % c.samples.length] = ms;
        c.total += ms;
        c.max = Math.max(c.max, ms);
      }
    };
  }
  frame = measure('frameCPU', frame);
  update = measure('simulation', update);
  rebuild = measure('terrainRebuild', rebuild);
  generateTerrainSection = measure('terrainGeometryCPU', generateTerrainSection);
  installTerrainSection = measure('terrainGPUUploadCPU', installTerrainSection);
  mergeTerrain = measure('greedyMeshing', mergeTerrain);
  fire = measure('localFire', fire);
  predictFire = measure('onlinePredictedFire', predictFire);
  updateOnline = measure('onlineSimulation', updateOnline);
  presentNetworkShot = measure('remoteShotPresentation', presentNetworkShot);
  drawCrowdActor = measure('actorRenderCPU', drawCrowdActor);
  // Вимірюємо фактичне захоплення геометрії та підготовку потоків GPU замість вилученого старого завантажувача.
  uploadNativeGameMesh = measure('nativeMeshCaptureCPU', uploadNativeGameMesh);
  WebGPUGameGeometry.prototype.resolve = measure('nativeMeshStreamCPU', WebGPUGameGeometry.prototype.resolve);
  drawWorld = measure('worldRenderCPU', drawWorld);
  const finishNative = WebGPUGameFrame.prototype.finish;
  WebGPUGameFrame.prototype.finish = measure('nativeFrameSubmitCPU', function () {
    const stats=finishNative.apply(this,arguments);
    if(active&&stats){
      renderFrames++;
      renderLast={...stats};
      for(const [key,value] of Object.entries(stats))
        if(Number.isFinite(value))renderTotals[key]=(renderTotals[key]||0)+value;
    }
    return stats;
  });
  drawWeapon = measure('viewModelCPU', drawWeapon);
  paintSmoke = measure('combatOverlayCPU', paintSmoke);
  maskViewEffects = measure('combatOverlayMaskCPU', maskViewEffects);
  updateBodies = measure('bodies', updateBodies);
  let terrainBaseline = { ...terrainWorkerStats };
  function report() {
    const phases = {};
    for (const [name, c] of Object.entries(counters)) {
      const recent = Array.from(c.samples.subarray(0, Math.min(c.calls, c.samples.length))).sort((a,b) => a-b);
      phases[name] = { calls: c.calls, totalMs: +c.total.toFixed(2), meanMs: +(c.total / c.calls).toFixed(3),
        p95Ms: +recent[Math.max(0, Math.ceil(recent.length * 0.95)-1)].toFixed(3), maxMs: +c.max.toFixed(3) };
    }
    return { active, recordingMs: elapsedAt !== null ? Math.round((stoppedAt ?? performance.now()) - elapsedAt) : 0,
      mode: netActive ? 'online' : 'range', fps: perf.fps, frameP95Ms: frameTiming.p95,
      frameMaxMs: frameTiming.maximum, renderer: gameRendererLabel(),
      resolution: canvas.width + 'x' + canvas.height, bots: bots.length, terrainVertices: terrain.count,
      terrainWorker: { failed: terrainWorkerFailed, busy: terrainWorkerBusy(),
        ...Object.fromEntries(Object.entries(terrainWorkerStats).map(([key, value]) => [key, +(value - terrainBaseline[key]).toFixed(3)])) },
      render: {frames:renderFrames, totals:{...renderTotals}, last:renderLast,
        meanPerFrame:Object.fromEntries(Object.entries(renderTotals).map(([key,value])=>[key,+(value/Math.max(1,renderFrames)).toFixed(2)]))},
      phases, note: 'Inclusive CPU times; nested phases must not be added. Native mesh counters exclude pre-frame terrain, environment and atlas uploads; no GPU execution timing.'  };
  }
  window.kubumixPerformance = Object.freeze({
    start() { counters = Object.create(null); renderFrames=0;renderTotals={};renderLast=null; terrainBaseline = { ...terrainWorkerStats }; elapsedAt = performance.now(); stoppedAt = null; active = true; return 'Profiling started'; },
    report,
    stop() { if (active) stoppedAt = performance.now(); active = false; return report(); }
  });
})();
