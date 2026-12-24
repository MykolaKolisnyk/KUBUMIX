// Окремий канал музики меню: плавний перехід до бою, налаштування й життєвий цикл сторінки.
'use strict';

function createMenuMusic(track, source, context) {
  const fadeOutMs = 1200, fadeInMs = 500, firstFadeInMs = 2200, tickMs = 25;
  let playBlocked = false, firstPlayback = true, pending = false, suspended = false, returning = false;
  let transition = null, timer = null;

  function snapshot() {
    const c = context();
    const volume = Math.max(0, Math.min(1, Number(c.volume ?? .35) || 0));
    const enabled = !!source && !suspended && c.enabled !== false && volume > 0;
    return {...c, volume, enabled, allowed: enabled && c.menu && c.visible};
  }

  function cancelFade() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    transition = null;
  }

  function resetPosition() {
    if (track.currentTime !== 0) {
      try { track.currentTime = 0; } catch {}
    }
  }

  function stop(reset) {
    cancelFade();
    track.volume = 0;
    if (!track.paused) track.pause();
    if (reset) resetPosition();
  }

  // Інтерполяція за фактичним часом: повторні виклики sync не подовжують згасання.
  function fade(target, duration, pauseAtEnd) {
    if (transition?.target === target && transition.pauseAtEnd === pauseAtEnd) return;
    cancelFade();
    const initial = track.volume;
    if (Math.abs(initial - target) < .0001) {
      track.volume = target;
      if (pauseAtEnd) stop(!snapshot().menu);
      return;
    }
    const current = transition = {target, pauseAtEnd, from: initial, started: performance.now()};
    const advance = () => {
      if (transition !== current) return;
      const c = snapshot();
      // Не допускаємо музики після зміни налаштувань, скасування/завершення переходу.
      if (!c.enabled || (pauseAtEnd && c.allowed) || (!pauseAtEnd && !c.allowed)) {
        sync();
        return;
      }
      const t = Math.max(0, Math.min(1, (performance.now() - current.started) / duration));
      const eased = t*t*(3-2*t);
      track.volume = Math.max(0, Math.min(1, initial + (target-initial)*eased));
      if (t >= 1) {
        cancelFade();
        if (pauseAtEnd) stop(!c.menu);
      } else timer = setTimeout(advance, tickMs);
    };
    timer = setTimeout(advance, tickMs);
  }

  function sync() {
    const c = snapshot();
    if (!c.menu) returning = true;
    if (!c.enabled) {
      stop(!c.menu);
      return;
    }
    if (!c.allowed) {
      // Прихована вкладка не повинна залишати музичний фон у бою через throttling таймерів.
      if (track.paused || (!c.menu && c.hidden)) stop(!c.menu);
      else fade(0, fadeOutMs, true);
      return;
    }

    // play() може ще чекати завантаження MP3, навіть якщо paused уже false.
    // Наростання гучності починається тільки після успішного старту відтворення.
    if (pending) return;
    // Повернення або скасування входу в матч відновлює гучність без різкого стрибка.
    if (!track.paused) {
      if (firstPlayback || returning || transition) {
        const duration = firstPlayback ? firstFadeInMs : fadeInMs;
        firstPlayback = false;
        returning = false;
        fade(c.volume, duration, false);
      } else track.volume = c.volume;
      return;
    }
    if (playBlocked) return;
    cancelFade();
    pending = true;
    track.volume = firstPlayback || returning ? 0 : c.volume;
    try {
      Promise.resolve(track.play()).then(() => {
        pending = false;
        sync(); // play() може завершитись уже після входу в матч або вимкнення музики.
      }, (error) => {
        // Браузер може заборонити autoplay. Не повторюємо запит до наступного жесту.
        pending = false;
        playBlocked = error?.name !== 'AbortError';
      });
    } catch { pending = false; playBlocked = true; }
  }

  return {
    sync,
    unlock() { playBlocked = false; sync(); },
    suspend() { suspended = true; stop(!snapshot().menu); },
    resume() { suspended = false; sync(); }
  };
}
