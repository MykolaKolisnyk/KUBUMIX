// Керування продуктивністю та якістю.

'use strict';
const perfPerformance = { level: 0, last: 0, good: 0, renderMs: 0, target: null, targetAt: 0 };
// Ковзне вимірювання частоти кадрів окремо від часу CPU та FPS.
const frameTiming = { last: null, at: null, samples: [], p95: null, maximum: null };
function resetFrameTiming() {
  Object.assign(frameTiming, { last: null, at: null, p95: null, maximum: null });
  frameTiming.samples.length = 0;
}
function sampleFrameTiming(now, active) {
  const f = frameTiming;
  if (!active || !Number.isFinite(now)) {
    if (f.last !== null) resetFrameTiming();
    return;
  }
  if (f.last === null || now < f.last) {
    resetFrameTiming(); f.last = f.at = now; return;
  }
  const gap = now - f.last;
  f.last = now;
  if (gap > 0) f.samples.push(gap);
  // Не приховуємо зависання: справжні довгі кадри залишаємо у вибірці.
  if (f.samples.length > 512) f.samples.shift();
  if (now - f.at >= 1000 && f.samples.length) {
    const sorted = f.samples.slice().sort((a, b) => a - b);
    f.p95 = sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)];
    f.maximum = sorted[sorted.length - 1];
    f.samples.length = 0;
    f.at = now;
  }
}
document.addEventListener('visibilitychange', resetFrameTiming);
const framePerformance = frame;
frame = function (now) {
  const active = !!player && ['play', 'chat'].includes(state) && !document.hidden;
  sampleFrameTiming(now, active);
  let t = performance.now();
  framePerformance(now);
  let elapsed = performance.now() - t;
  perfPerformance.renderMs = perfPerformance.renderMs
    ? perfPerformance.renderMs * 0.88 + elapsed * 0.12
    : elapsed;
  if (!player || !['play', 'chat'].includes(state) || document.hidden) return;
  if (!perf.auto) {
    perfPerformance.level = 0;
    perfPerformance.good = 0;
    return;
  }
  if (now - perfPerformance.last > 350) {
    perfPerformance.last = now;
    // Ліміт кадрів — свідомий вибір, а не ознака перевантаження.
    // Для 30 FPS бюджет 33,3 мс; для 60+ зберігаємо ціль 60 FPS.
    const target = Math.min(60, Number(cfg.fpsLimit) > 0 ? Number(cfg.fpsLimit) : 60);
    if (perfPerformance.target !== target) {
      perfPerformance.target = target;
      perfPerformance.targetAt = now;
      perfPerformance.good = 0;
    }
    const fresh = perf.samples > 0 && now - perfPerformance.targetAt >= 1000;
    const slow = fresh && perf.fps < target * 0.70;
    const overloaded = perfPerformance.renderMs > Math.max(20, 1100 / target);
    const healthy = fresh && perf.fps >= target * 0.92 &&
      perfPerformance.renderMs <= 1000 / target;
    if (slow || overloaded) {
      perfPerformance.level = Math.min(3, perfPerformance.level + 1);
      perfPerformance.good = 0;
    } else if (healthy && ++perfPerformance.good >= 14) {
      perfPerformance.level = Math.max(0, perfPerformance.level - 1);
      perfPerformance.good = 0;
    } else if (!healthy) perfPerformance.good = 0;
    if ($('fpsCombatFeedback'))
      $('fpsCombatFeedback').title =
        "FRAME " + Math.round(perfPerformance.renderMs) + " MS, LOD " + perfPerformance.level;
  }
};

const adaptiveResolutionState = { slow: 0, good: 0, probe: null, holdUntil: 0 };
function getAdaptiveResolutionFloor() {
  return cfg.quality >= 2 ? 0.70 : cfg.quality === 1 ? 0.62 : 0.53;
}
function resetAdaptiveResolution() {
  adaptiveResolutionState.slow = 0;
  adaptiveResolutionState.good = 0;
  adaptiveResolutionState.probe = null;
  adaptiveResolutionState.holdUntil = 0;
  perf.scale = 1;
  perfPerformance.level = perf.auto && player && bots.length >= 24 ? 1 : 0;
  perfPerformance.good = 0;
  perfPerformance.renderMs = 0;
  perfPerformance.target = null;
  resetFrameTiming();
}
function updateAdaptiveResolution(now) {
  const a = adaptiveResolutionState,
    floor = getAdaptiveResolutionFloor(),
    fps = perf.fps,
    // Обраний ліміт 30 FPS не повинен знижувати якість через поріг 60 FPS.
    target = Math.min(60, Number(cfg.fpsLimit) > 0 ? Number(cfg.fpsLimit) : 60),
    goodFps = target * (55 / 60),
    slowFps = target * (43 / 60),
    criticalFps = target * (28 / 60);
  perf.scale = clamp(perf.scale, floor, 1);
  if (a.probe) {
    if (now - a.probe.at < 2400) return;
    const { prior, base } = a.probe;
    a.probe = null;
    if (fps < base + Math.max(1, Math.round(base * 0.05))) {
      perf.scale = prior;
      a.holdUntil = now + 18000;
    } else a.holdUntil = now + 4500;
    a.slow = a.good = 0;
    return;
  }
  if (fps >= goodFps) {
    a.slow = 0;
    if (++a.good >= 6 && perf.scale < 1 && now >= a.holdUntil) {
      perf.scale = Math.min(1, Math.round((perf.scale + 0.04) * 100) / 100);
      a.good = 0;
    }
    return;
  }
  a.good = 0;
  if (now < a.holdUntil || fps >= slowFps) {
    a.slow = 0;
    return;
  }

  const cpu = perfPerformance.renderMs,
    frameMs = 1000 / Math.max(1, fps);
  if (cpu > frameMs * 0.82 && fps >= criticalFps) {
    a.slow = 0;
    return;
  }
  if (++a.slow < (fps < criticalFps ? 2 : 3) || perf.scale <= floor) return;
  a.probe = { at: now, prior: perf.scale, base: fps };
  perf.scale = Math.max(floor, Math.round((perf.scale - (fps < criticalFps ? 0.12 : 0.07)) * 100) / 100);
  a.slow = 0;
}
