// Загальні DOM та математичні утиліти.

'use strict';

const $ = (s) => document.getElementById(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  rand = (a, b) => a + Math.random() * (b - a),
  hypot = Math.hypot,
  PI = Math.PI;

// Універсальний планувальник: клієнт передає функцію кадру та URL
// фонового годинника, а правила гри, профіль і DOM лишаються зовні.
function createFrameScheduler(tick, workerUrl, fallbackDelay = 50) {
  let animation = null, timer = null, worker = null,
    workerFailed = false, workerPending = false, started = false;
  function cancel() {
    if (animation !== null) { cancelAnimationFrame(animation); animation = null; }
    if (timer !== null) { clearTimeout(timer); timer = null; }
    if (worker) { worker.terminate(); worker = null; }
    workerPending = false;
  }
  function schedule() {
    started = true;
    if (!document.hidden) {
      if (animation === null) animation = requestAnimationFrame(now => {
        animation = null;
        if (!document.hidden) tick(now);
        else schedule();
      });
      return;
    }
    if (!worker && !workerFailed && workerUrl && typeof Worker === 'function') {
      try {
        const source = new Worker(workerUrl);
        worker = source;
        source.onmessage = () => {
          if (worker !== source || !document.hidden) return;
          workerPending = false;
          tick(performance.now());
        };
        source.onerror = () => {
          if (worker !== source) return;
          source.terminate();
          worker = null;
          workerPending = false;
          workerFailed = true;
          schedule();
        };
      } catch { workerFailed = true; }
    }
    if (worker) {
      // Один незавершений такт; повторний запит не перезапускає таймер.
      if (!workerPending) {
        try { worker.postMessage(0); workerPending = true; }
        catch { worker.terminate(); worker = null; workerPending = false; workerFailed = true; }
      }
      if (worker) return;
    }
    if (timer === null) timer = setTimeout(() => {
      timer = null;
      if (document.hidden) tick(performance.now());
      else schedule();
    }, fallbackDelay);
  }
  return {schedule, cancel, get started() {return started;}};
}

// Незалежний обмежувач частоти кадрів, без доступу до налаштувань гри.
function createFrameLimiter() {
  let deadline = 0, currentLimit = 0;
  return {
    reset(now) { deadline = now; },
    allows(now, cap) {
      if (cap !== currentLimit) { currentLimit = cap; deadline = now; }
      if (!cap) return true;
      const interval = 1000 / cap;
      if (now + .75 < deadline) return false;
      deadline = now - deadline > interval * 2 ? now + interval : deadline + interval;
      return true;
    }
  };
}
