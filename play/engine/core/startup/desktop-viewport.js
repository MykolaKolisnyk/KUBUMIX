// Масштаб браузера, адаптивні розміри і захист від випадкового зуму на ПК.
'use strict';
(() => {
  const root = document.documentElement;
  const supported = typeof CSS !== 'undefined' && CSS.supports('zoom', '1');
  const desktop = !matchMedia('(pointer: coarse) and (hover: none)').matches;
  const book = new WeakMap();
  const steps = [.25, .33, .5, .67, .75, .8, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
  const osSteps = [1, 1.1, 1.2, 1.25, 1.3, 1.4, 1.5, 1.6, 1.75, 2, 2.25, 2.5, 3, 3.5, 4];
  const nearest = (value, list) => list.reduce((a, b) =>
    Math.abs(b - value) < Math.abs(a - value) ? b : a);
  const dpr = () => Math.max(.1, Number(window.devicePixelRatio) || 1);
  const screenKey = () => [screen.width, screen.height, screen.availWidth, screen.availHeight].join(':');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function browserWidthRatio() {
    // У вкладці браузерна ширина не залежить від page zoom. У чужому iframe вона
    // не описує розмір гри, тому використовуємо її лише для доступного верхнього вікна.
    try {
      const top = window.top;
      if (top === window || top.document) {
        const full = top.document.fullscreenElement === top.document.documentElement ||
          (Math.abs(top.outerWidth - top.screen.width) < 8 && Math.abs(top.outerHeight - top.screen.height) < 8);
        const raw = (full ? top.screen.width : top.outerWidth) / Math.max(1, top.innerWidth);
        if (raw >= .22 && raw <= 5.3) {
          const z = nearest(raw, steps);
          const os = dpr() / z;
          // Не приймаємо бічну панель браузера або вузьке вікно за zoom.
          if (Math.abs(raw - z) <= Math.max(.025, z * .035) &&
              Math.abs(os - nearest(os, osSteps)) <= Math.max(.035, os * .045)) return z;
        }
      }
    } catch {}
    return null;
  }
  function baseline() {
    const ratio = browserWidthRatio();
    if (ratio !== null) return dpr() / ratio;
    // Без доступу до батьківської сторінки DPR=2 може означати Retina або 200%.
    // Не скасовуємо системний HiDPI; відстежуємо подальші зміни від стартового DPR.
    return dpr() < .75 ? 1 : dpr();
  }
  let display = screenKey(), base = desktop ? baseline() : dpr(),
    scale = 1, width = Math.max(1, innerWidth), height = Math.max(1, innerHeight),
    signature = '', resolutionQuery = null;

  const mediaSize = /((?:(?:min|max)-(?:width|height)\s*:|(?:width|height)\s*(?:[<>]=?|=))\s*)([\d.]+)px/gi;
  const hasMediaSize = text => { mediaSize.lastIndex = 0; const found = mediaSize.test(text); mediaSize.lastIndex = 0; return found; };
  const viewportLength = /(-?(?:\d+(?:\.\d+)?|\.\d+))((?:[dls]?v[wh]|vmin|vmax))(?![\w-])/gi;
  const unitName = u => u === 'vmin' || u === 'vmax' ? u : u.endsWith('w') ? 'vw' : 'vh';
  function collect(sheet) {
    const data = { media: [], declarations: [], factor: 1 };
    function visit(rules) {
      for (const rule of Array.from(rules || [])) {
        if (rule.media?.mediaText && hasMediaSize(rule.media.mediaText))
          data.media.push([rule.media, rule.media.mediaText]);
        if (rule.style) {
          for (const name of Array.from(rule.style)) {
            const value = rule.style.getPropertyValue(name);
            viewportLength.lastIndex = 0;
            if (viewportLength.test(value)) {
              viewportLength.lastIndex = 0;
              const adjusted = value.replace(viewportLength, (all, n, u) =>
                'calc(' + n + ' * var(--game-' + unitName(u.toLowerCase()) + '))');
              data.declarations.push([rule.style, name, value, rule.style.getPropertyPriority(name), adjusted]);
            }
          }
        }
        if (rule.cssRules) visit(rule.cssRules);
      }
    }
    try { visit(sheet.cssRules); } catch {}
    book.set(sheet, data);
    return data;
  }
  function adjustSheet(sheet) {
    if (!sheet) return;
    let data = book.get(sheet);
    if (!data && scale === 1) return;
    data ||= collect(sheet);
    if (data.factor === scale) return;
    for (const [media, original] of data.media) {
      try {
        media.mediaText = scale === 1 ? original : original.replace(mediaSize,
          (_, prefix, n) => prefix + Math.round(Number(n) * scale * 100) / 100 + 'px');
      } catch {}
    }
    // Власні одиниці в логічних пікселях усувають стрибки vw/vh при CSS zoom.
    // При поверненні до 100% відновлюємо початкові властивості.
    if (data.factor === 1 || scale === 1) {
      for (const [style, name, original, priority, adjusted] of data.declarations) {
        try { style.setProperty(name, scale === 1 ? original : adjusted, priority); } catch {}
      }
    }
    data.factor = scale;
  }
  function watchResolution() {
    if (resolutionQuery) resolutionQuery.removeEventListener?.('change', resolutionChanged);
    resolutionQuery = matchMedia('(resolution: ' + dpr() + 'dppx)');
    resolutionQuery.addEventListener?.('change', resolutionChanged, {once: true});
  }
  function resolutionChanged() {
    sync();
    watchResolution();
  }
  function sync() {
    if (!desktop || !supported) return;
    const nextScreen = screenKey();
    if (nextScreen !== display) {
      display = nextScreen;
      const ratio = browserWidthRatio();
      base = ratio === null ? dpr() / (1 / scale) : dpr() / ratio;
      
    }
    const ratio = clamp(dpr() / base, .2, 5);
    // Дробові відхилення DPR не повинні запускати перерахунок дизайну.
    const nextScale = Math.abs(ratio - 1) < .025 ? 1 : Math.round(1 / ratio * 10000) / 10000;
    const nextWidth = Math.max(1, Math.round(innerWidth / nextScale)),
      nextHeight = Math.max(1, Math.round(innerHeight / nextScale));
    const key = [nextScale, nextWidth, nextHeight].join(':');
    if (key === signature) return;
    const changed = scale !== nextScale;
    scale = nextScale;
    width = nextWidth;
    height = nextHeight;
    signature = key;
    if (scale === 1) {
      root.style.removeProperty('zoom');
      root.style.removeProperty('width');
      root.style.removeProperty('height');
      for (const unit of ['vw', 'vh', 'vmin', 'vmax']) root.style.removeProperty('--game-' + unit);
    } else {
      root.style.setProperty('zoom', String(scale));
      root.style.setProperty('width', width + 'px');
      root.style.setProperty('height', height + 'px');
      root.style.setProperty('--game-vw', width / 100 + 'px');
      root.style.setProperty('--game-vh', height / 100 + 'px');
      root.style.setProperty('--game-vmin', Math.min(width, height) / 100 + 'px');
      root.style.setProperty('--game-vmax', Math.max(width, height) / 100 + 'px');
    }
    if (changed) for (const sheet of document.styleSheets) adjustSheet(sheet);
  }
  window.gameViewport = Object.freeze({
    get scale() { return scale; },
    get width() { return scale === 1 ? Math.max(1, innerWidth) : width; },
    get height() { return scale === 1 ? Math.max(1, innerHeight) : height; },
    get dpr() { return supported && desktop ? base : dpr(); },
    rect(element) {
      const r = element.getBoundingClientRect();
      if (scale === 1) return r;
      return { x: r.x / scale, y: r.y / scale, left: r.left / scale, top: r.top / scale,
        right: r.right / scale, bottom: r.bottom / scale, width: r.width / scale, height: r.height / scale };
    }
  });
  if (!desktop) return;
  window.addEventListener('wheel', e => {
    if ((e.ctrlKey || e.metaKey) && e.cancelable) e.preventDefault();
  }, {capture: true, passive: false});
  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) &&
        (['+', '-', '=', '_'].includes(e.key) || ['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(e.code)))
      e.preventDefault();
    // Ctrl+0 лишається доступним для повернення масштабу самого браузера.
  }, true);
  if (!supported) return;
  window.addEventListener('resize', sync, true);
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('load', e => {
    if (e.target?.tagName === 'LINK' && e.target.rel === 'stylesheet') adjustSheet(e.target.sheet);
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    sync();
    for (const sheet of document.styleSheets) adjustSheet(sheet);
  }, {once: true});
  sync();
  watchResolution();
})();
