// Роздільна здатність рендера, FPS та масштабування.

'use strict';

const perf = { fps: 0, scale: 1, auto: true, frames: 0, stamp: 0, lastRender: 0, lastState: '', samples: 0 };
try {
  const saved = accountStore.getItem('auto_resolution');
  // Старий формат враховуємо лише за відсутності нового серверного параметра.
  perf.auto = saved === '0' ? false : saved === '1' ? true : cfg.autoScale !== false;
  delete cfg.autoScale;
} catch {}

// Усі панелі змінюють один параметр, скидають масштаб і одразу оновлюють рендер.
function setAdaptiveResolution(enabled) {
  perf.auto = enabled === true;
  resetAdaptiveResolution();
  try {accountStore.setItem('auto_resolution', perf.auto ? '1' : '0');} catch {}
  resize();
}
let rendererCaps = null, renderSizeCache = null;
function renderSize(width, height, dpr, quality, manual, autoScale, auto, caps, ssaa = 1) {
  const W = Math.max(1, Number(width) || 1),
    H = Math.max(1, Number(height) || 1),
    D = Math.max(1, Number(dpr) || 1),
    k = Math.max(0, Math.min(3, Math.floor(Number(quality) || 0)));
  let q = k === 3
      ? Math.min(1.5, 3200 / W, Math.max(1.34, D))
      : k === 0
        ? 0.66
        : k >= 2
          ? Math.min(1.22, 2560 / W, Math.max(1.15, Math.min(1.22, D)))
          : 1;
  q *=
    Math.max(0.5, Math.min(1, Number(manual) || 1)) *
    (auto ? Math.max(0.4, Math.min(1, Number(autoScale) || 1)) : 1);
  // Супервибірка залежить від пресету зображення, бюджету кадру та обмежень текстур GPU. Адаптивна роздільність лишається чинною.
  ssaa = [1, 1.1, 1.25, 1.4, 1.5].includes(ssaa) ? ssaa : 1.25;
  q *= ssaa;
  const pixels = [1100000, 2200000, 3500000, 5100000][k];
  const capX = Math.max(1, caps?.[0] || 4096),
    capY = Math.max(1, caps?.[1] || 4096);
  q = Math.min(q, capX / W, capY / H, Math.sqrt((pixels * ssaa * ssaa) / (W * H)));
  return [Math.max(1, Math.floor(W * q)), Math.max(1, Math.floor(H * q))];
}
function resize() {
  const cap=Math.min(4096,nativeGameFrame?.renderer.device.limits.maxTextureDimension2D||4096);
  if(!rendererCaps||rendererCaps[0]!==cap)rendererCaps=[cap,cap];
  const overview = state === 'teamselect' && !battleRedeploy;
  const width = gameViewport.width, height = gameViewport.height, dpr = gameViewport.dpr,
    quality = cfg.quality, manual = cfg.renderScale,
    scale = overview ? 1 : perf.scale, auto = overview ? false : perf.auto,
    ssaa = cfg.ssaa ?? 1.25;
  let c = renderSizeCache;
  // Налаштування, розмір області, DPR, межі GPU й адаптивний масштаб визначають роздільність. Кешуємо числовий результат, а не стан полотна.
  if (!c || c.width !== width || c.height !== height || c.dpr !== dpr ||
      c.quality !== quality || c.manual !== manual ||
      c.scale !== scale || c.auto !== auto || c.caps !== rendererCaps || c.ssaa !== ssaa) {
    const [w, h] = renderSize(width, height, dpr, quality, manual, scale, auto, rendererCaps, ssaa);
    renderSizeCache = c = {width, height, dpr, quality, manual, scale, auto, caps: rendererCaps, ssaa, w, h};
  }
  const {w, h} = c;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}
