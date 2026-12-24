// Мінікарта, радар і компас: кеш території, маркери та відображення напрямку.
// Мінікарта, радар і компас.

'use strict';

const radarBattleResults = $('map2d'),
  radarCtx = radarBattleResults.getContext('2d'),
  radarMarkers = document.createElement('canvas'),
  radarMarkersCtx = radarMarkers.getContext('2d');
const radarSize = 320, radarPixelRatio = 2, radarShapeResolution = 4;
radarBattleResults.width = radarBattleResults.height = radarMarkers.width = radarMarkers.height = radarSize * radarPixelRatio;
// Логічні координати маркерів не змінюються, фізичний растр має подвійну роздільність.
for (const ctx of [radarCtx, radarMarkersCtx]) {
  ctx.setTransform(radarPixelRatio, 0, 0, radarPixelRatio, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
}
// Антиаліасинг уже створений під час малювання контурів у кеші 4×.
// Не застосовуємо дорогий фільтр до всього полотна щокадру.
radarCtx.imageSmoothingEnabled = false;
let radarKey = '',
  radarData = null,
  radarTerrainAt = -Infinity,
  radarAt = -Infinity,
  radarTerrainPaintSerial = 0,
  radarBackgroundKey = '';
const radarBox = radarBattleResults.parentElement,
  radarCaption = document.createElement('canvas');
radarMarkers.className = 'radarMarkers';
radarMarkers.setAttribute('aria-hidden', 'true');
radarBox.append(radarMarkers);
radarCaption.className = 'radarCaption';
radarCaption.width = 480;
radarCaption.height = 92;
radarCaption.setAttribute('role', 'img');
radarBox.append(radarCaption);
const compassCtx = radarCaption.getContext('2d');
let compassKey = '';
const compassMotion = { heading: null, at: 0, viewer: null, spawn: null };
const compassReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
function normalizeCompassHeading(value) {
  return ((value % 360) + 360) % 360;
}
// Короткий шлях через північ, без стрибка від 359° до 0°.
function advanceCompassHeading(m, target, now, viewer, reduced = false) {
  const dt = now - m.at;
  if (m.heading === null || m.viewer !== viewer || m.spawn !== viewer?.spawn || dt > 250 || dt < 0 || reduced) {
    m.heading = target;
  } else {
    const delta = ((target - m.heading + 540) % 360) - 180;
    m.heading = Math.abs(delta) < .05 ? target : normalizeCompassHeading(m.heading + delta * (1 - Math.exp(-dt / 45)));
  }
  m.at = now; m.viewer = viewer; m.spawn = viewer?.spawn;
  return m.heading;
}
function compassEdgeAlpha(x, width, halfLabel = 0) {
  return Math.max(0, Math.min(1, (Math.min(x, width - x) - halfLabel - 4) / 35));
}
// Числа поступаються написам напрямків; плавне згасання замість накладання.
function compassNumericAlpha(x, halfLabel, majorLabels) {
  let alpha = 1;
  for (const label of majorLabels) {
    const gap = Math.abs(x - label.x) - halfLabel - label.half;
    alpha = Math.min(alpha, Math.max(0, Math.min(1, (gap - 5) / 12)));
  }
  return alpha;
}
// Малює лише змінений кадр компаса. Плавність не залежить від частоти растру території.
function compass(yaw, now, viewer) {
  if (!Number.isFinite(yaw)) return;
  const target = normalizeCompassHeading(yaw * 180 / Math.PI),
    heading = advanceCompassHeading(compassMotion, target, now, viewer, compassReduceMotion.matches),
    uk = gameLanguage === 'uk',
    key = heading.toFixed(1) + ':' + gameLanguage;
  if (key === compassKey) return;
  compassKey = key;
  const compassLabelsByLanguage = {
    uk: ['ПН', 'ПНСХ', 'СХ', 'ПДСХ', 'ПД', 'ПДЗХ', 'ЗХ', 'ПНЗХ'],
    pl: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
    de: ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'],
    es: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'],
    'pt-BR': ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'],
    fr: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'],
    tr: ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'],
    it: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'],
    id: ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'],
    cs: ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'],
    ro: ['N', 'NE', 'E', 'SE', 'S', 'SV', 'V', 'NV']
  };
  const names = (compassLabelsByLanguage[gameLanguage] || ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
  const c = compassCtx,
    w = 480,
    h = 92,
    center = w / 2,
    scale = 3.6;
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#111c27';
  c.fillRect(0, 0, w, h);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  // Враховуємо також найближчі написи поза краями, щоб під час руху
  // компаса число не спалахувало раптово при вході головного напрямку.
  const majorLabels = [];
  for (let d = Math.ceil((heading - 100) / 45) * 45; d <= heading + 100; d += 45) {
    const n = normalizeCompassHeading(d);
    c.font = gameCanvasFont(550, n % 90 === 0 ? 29 : 23);
    majorLabels.push({x: center + (d - heading) * scale, half: c.measureText(names[n / 45]).width / 2});
  }
  for (let d = Math.ceil((heading - 66) / 5) * 5; d <= heading + 66; d += 5) {
    const x = center + (d - heading) * scale;
    if (x < 5 || x > w - 5) continue;
    const n = ((d % 360) + 360) % 360,
      major = n % 45 === 0,
      medium = n % 15 === 0;
    c.globalAlpha = compassEdgeAlpha(x, w);
    c.fillStyle = major ? '#f0f6ff' : medium ? '#aabed0' : '#62778a';
    c.fillRect(
      x - (major ? 1.5 : 1),
      major ? 65 : medium ? 73 : 78,
      major ? 3 : 2,
      major ? 17 : medium ? 9 : 4
    );
    if (major || medium) {
      const label = major ? names[n / 45] : String(n);
      c.font = gameCanvasFont(550, major ? (n % 90 === 0 ? 29 : 23) : 17);
      const halfLabel = c.measureText(label).width / 2;
      c.globalAlpha = compassEdgeAlpha(x, w, halfLabel) *
        (major ? 1 : compassNumericAlpha(x, halfLabel, majorLabels));
      if (c.globalAlpha > 0) c.fillText(label, x, major ? 44 : 48);
    }
  }
  c.globalAlpha = 1;
  c.fillStyle = '#fda510';
  c.beginPath();
  c.moveTo(center - 10, 5);
  c.lineTo(center + 10, 5);
  c.lineTo(center, 19);
  c.closePath();
  c.fill();
  c.fillRect(center - 1, 79, 2, 9);
  const direction = names[Math.round(heading / 45) % 8];
  radarCaption.setAttribute(
    'aria-label',
    (uk ? "НАПРЯМОК: " : "HEADING: ") + direction + ' ' + (Math.round(heading) % 360) + '°'
  );
}

// Обчислює поверх карти, на якому слід показати гравця.
function radarFloor(p) {
  const x = Math.floor(p.x),
    z = Math.floor(p.z);
  let y = Math.min(H - 2, Math.max(1, Math.floor(p.y + 0.12)));
  while (y > 1 && !get(x, y - 1, z)) y--;
  return y >= TERRAIN_SURFACE_HEIGHT ? TERRAIN_SURFACE_HEIGHT : y;
}
let radarCache = null,
  radarDirty = new Set(),
  radarAll = true;
// Скидає кеш радара для повторної побудови його зображення.
function radarInvalidate() {
  radarAll = true;
  radarDirty.clear();
}
// Позначає змінений блок для оновлення території радара.
function radarMark(x, y, z) {
  if (!radarCache || radarCache.world !== blocks) {
    radarAll = true;
    return;
  }
  if (x >= 0 && z >= 0 && x < N && z < N && y >= 0 && y < H) radarDirty.add(x + z * N);
}
// Єдина картографічна проєкція живого світу: верхній видимий блок
// кожного стовпця. Близькі будівельні матеріали мають спільний тон,
// висота — крупні ступені замість шуму від сусідніх вокселів.
function radarColumnColor(raw, y) {
  if (y < 0) return '#182a36';
  const id = resolvedBlockId(raw), parent = blockCatalog[id]?.parent ?? id,
    ground = y < TERRAIN_SURFACE_HEIGHT,
    blend = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t),
    rgb = (i) => blockCatalog[i]?.rgb || [0.49, 0.54, 0.56];
  let col, band = 0;
  if (id === 24) col = [0.22, 0.36, 0.44];
  else if (parent === 12) {
    col = blend(rgb(id), [0.24, 0.36, 0.28], 0.60);
    band = y >= TERRAIN_SURFACE_HEIGHT + 7 ? 0.035 : 0;
  } else if (!ground && id >= 8 && id <= 11 && teams[id - 8]) {
    // Тільки реальні споруджені командні блоки, не колір ігрової зони.
    col = blend(teams[id - 8].col, [0.43, 0.49, 0.54], 0.64);
  } else if (ground || [1, 16, 17].includes(parent)) {
    // Дороги, бруківка й тротуари відрізняються від ґрунту; близькі
    // матеріали одного покриття не розбивають дорогу на строкаті пікселі.
    const paving = ground && [2, 3, 4, 6, 7, 13, 14, 15].includes(parent);
    const family = paving ? (parent === 15 ? 15 : 4)
      : [18, 19, 20, 30, 38].includes(id) ? id : [16, 17].includes(parent) ? parent : 1;
    col = paving ? blend(rgb(family), [0.24, 0.30, 0.34], 0.62)
      : blend(rgb(family), [0.20, 0.26, 0.29], 0.73);
    band = y < TERRAIN_SURFACE_HEIGHT - 1 ? -0.035 : 0;
  } else {
    const family = parent === 5 ? 5 : [6, 13, 14].includes(parent) ? 6 : 4;
    col = blend(rgb(family), [0.47, 0.53, 0.58], 0.76);
    const h = y - TERRAIN_SURFACE_HEIGHT;
    band = h >= 7 ? 0.075 : h >= 3 ? 0.035 : 0;
  }
  return 'rgb(' + col.map(v => Math.round(clamp(v + band, 0, 1) * 255)).join(',') + ')';
}
// У прямокутних контурів зрізаємо лише відкритий кут, коли з обох
// суміжних боків та сама поверхня. Центр кожного вокселя залишається
// точним, а діагональні краї та поодинокі блоки читаються чистіше.
function radarPaintCellCorners(ctx, colors, n, k) {
  const x = k % n, z = Math.floor(k / n), color = colors[k], cut = 0.28;
  const left = x > 0 ? colors[k - 1] : null,
    right = x + 1 < n ? colors[k + 1] : null,
    up = z > 0 ? colors[k - n] : null,
    down = z + 1 < n ? colors[k + n] : null;
  if (!(left && left !== color && (left === up || left === down)) &&
      !(right && right !== color && (right === up || right === down))) return;
  for (const [a, b, cx, cz, dx, dz] of [
    [left, up, x, z, 1, 1], [right, up, x + 1, z, -1, 1],
    [left, down, x, z + 1, 1, -1], [right, down, x + 1, z + 1, -1, -1]
  ]) {
    if (!a || a !== b || a === color) continue;
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.moveTo(cx, cz);
    ctx.lineTo(cx + dx * cut, cz);
    ctx.lineTo(cx, cz + dz * cut);
    ctx.closePath();
    ctx.fill();
  }
}
function radarTerrainBuild() {
  const n = N, world = blocks, height = H, area = n * n;
  const full = radarAll || !radarCache || radarCache.world !== world ||
    radarCache.n !== n || radarCache.h !== height || radarCache.map !== mapIndex ||
    radarCache.mode !== modeIndex || radarDirty.size > area / 4;
  if (!full && !radarDirty.size) return;
  if (full) {
    const raster = document.createElement('canvas');
    raster.width = raster.height = n * radarShapeResolution;
    const rasterCtx = raster.getContext('2d');
    rasterCtx.setTransform(radarShapeResolution, 0, 0, radarShapeResolution, 0, 0);
    radarCache = {world, n, h: height, map: mapIndex, mode: modeIndex, raster, rasterCtx,
      tops: new Int16Array(area), colors: new Array(area), viewport: null};
  }
  const {tops, colors, rasterCtx: ctx} = radarCache;
  const palette = new Map();
  function setTop(k, y, material) {
    const key = material + ':' + y;
    let color = palette.get(key);
    if (!color) { color = radarColumnColor(material, y); palette.set(key, color); }
    tops[k] = y;
    colors[k] = color;
  }
  function classify(k) {
    for (let y = height - 1; y >= 0; y--) {
      const material = world[y * area + k];
      if (material) { setTop(k, y, material); return; }
    }
    setTop(k, -1, 0);
  }
  if (full) {
    // Скануємо лише до першого видимого блока згори для кожного стовпця.
    tops.fill(-1);
    let remaining = area;
    for (let y = height - 1; y >= 0 && remaining; y--) {
      const offset = y * area;
      for (let k = 0; k < area; k++) {
        if (tops[k] !== -1) continue;
        const material = world[offset + k];
        if (material) { setTop(k, y, material); remaining--; }
      }
    }
    for (let k = 0; k < area; k++) if (tops[k] === -1) setTop(k, -1, 0);
    // Суцільні горизонтальні відрізки однієї поверхні: жодної сітки
    // між рівними комірками, контур читається як єдина фігура.
    for (let z = 0; z < n; z++) {
      const offset = z * n;
      for (let x = 0; x < n;) {
        const color = colors[offset + x];
        let end = x + 1;
        while (end < n && colors[offset + end] === color) end++;
        ctx.fillStyle = color;
        ctx.fillRect(x, z, end - x, 1);
        x = end;
      }
    }
    for (let k = 0; k < area; k++) radarPaintCellCorners(ctx, colors, n, k);
  } else {
    const affected = new Set();
    for (const k of radarDirty) {
      classify(k); affected.add(k);
      const x = k % n, z = Math.floor(k / n);
      if (x > 0) affected.add(k - 1);
      if (x < n - 1) affected.add(k + 1);
      if (z > 0) affected.add(k - n);
      if (z < n - 1) affected.add(k + n);
    }
    // Зміна стовпця впливає лише на його колір і кути сусідів.
    for (const k of affected) {
      ctx.fillStyle = colors[k];
      ctx.fillRect(k % n, Math.floor(k / n), 1, 1);
    }
    for (const k of affected) radarPaintCellCorners(ctx, colors, n, k);
  }
  radarDirty.clear();
  radarAll = false;
  radarTerrainPaintSerial++;
}
// Мітки належать живому накладанню, не кешованому світу, тому читабельні при будь-якому масштабі та не спотворюються растром світу.
// Малює маркери командних баз у координатах радара.
function radarBaseMarkers(c, zoom, heading) {
  const k = radarSize / N;
  for (let i = 0; i < baseCount(modeIndex); i++) {
    const spot = bases[i];
    if (!spot || !spot.every(Number.isFinite) || !teams[i]) continue;
    // Згенеровані карти мають цілочисельні координати блоків, явні координати вже є центрами комірок. Обидва види узгоджені з сіткою світу.
    const x = Math.floor(spot[0]) + 0.5, z = Math.floor(spot[1]) + 0.5;
    if (x < 0 || z < 0 || x >= N || z >= N) continue;
    c.save();
    c.translate(x * k, z * k);
    c.scale(1 / zoom, 1 / zoom);
    c.rotate(heading);
    c.beginPath();
    c.arc(0, 0, 10, 0, Math.PI * 2);
    c.fillStyle = '#0b1824e8';
    c.fill();
    c.strokeStyle = teams[i].hex;
    c.lineWidth = 2.6;
    c.stroke();
    // Геометричний прапорець замість оманливого квадрата світу фіксованого розміру.
    c.strokeStyle = '#f1f7ff';
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(-3.5, 5);
    c.lineTo(-3.5, -5);
    c.stroke();
    c.fillStyle = teams[i].hex;
    c.beginPath();
    c.moveTo(-3.5, -5);
    c.lineTo(5, -3);
    c.lineTo(1.5, 0);
    c.lineTo(-3.5, 0);
    c.closePath();
    c.fill();
    c.restore();
  }
}
// Інтерполяція лише зображення маркера, а не координат персонажа.
let radarMarkerMotion = new WeakMap();
function advanceRadarMarker(m, actor, now, reduced = false, self = false) {
  const yaw = Number.isFinite(actor.yaw) ? actor.yaw : 0;
  const dt = now - m.at;
  if (!Number.isFinite(m.x) || !Number.isFinite(m.z) || m.spawn !== actor.spawn ||
      dt > 250 || dt < 0 || reduced || Math.hypot(actor.x - m.x, actor.z - m.z) > 10) {
    m.x = actor.x; m.z = actor.z; m.yaw = yaw;
  } else {
    const factor = 1 - Math.exp(-dt / (self ? 45 : 75));
    const delta = Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw));
    m.x = Math.abs(actor.x - m.x) < .002 ? actor.x : m.x + (actor.x - m.x) * factor;
    m.z = Math.abs(actor.z - m.z) < .002 ? actor.z : m.z + (actor.z - m.z) * factor;
    m.yaw = Math.abs(delta) < .001 ? yaw : m.yaw + delta * factor;
  }
  m.at = now; m.spawn = actor.spawn;
  return m;
}
function radarVisualActor(actor, now, self = false) {
  let m = radarMarkerMotion.get(actor);
  if (!m) radarMarkerMotion.set(actor, m = { x: NaN, z: NaN, yaw: 0, at: now, spawn: null });
  return advanceRadarMarker(m, actor, now, compassReduceMotion.matches, self);
}
// За замовчуванням показуємо локальну ділянку, а не всю карту.
// Масштаб у налаштуваннях збільшує її додатково без зміни координат світу.
function radarViewScale(n, zoom) {
  const span = Math.min(56, n * 0.75);
  return n / span * clamp(Number(zoom) || 1, 1, 3);
}
// Невелике вікно високодетального кешу. Запас дозволяє рухатися
// і обертати карту без копіювання всієї поверхні великої арени.
function radarViewport(scale, visual) {
  const cache = radarCache, rotating = !!cfg.minimapRotate,
    half = N / (2 * scale) * (rotating ? Math.SQRT2 : 1),
    guard = half + 1, margin = 10;
  let view = cache.viewport;
  const fits = view && view.scale === scale && view.rotating === rotating &&
    (view.x === 0 || visual.x - guard >= view.x) &&
    (view.z === 0 || visual.z - guard >= view.z) &&
    (view.x + view.w === N || visual.x + guard <= view.x + view.w) &&
    (view.z + view.h === N || visual.z + guard <= view.z + view.h);
  if (fits && view.serial === radarTerrainPaintSerial) return view;
  if (!fits) {
    const x = Math.max(0, Math.min(N - 1, Math.floor(visual.x - guard - margin))),
      z = Math.max(0, Math.min(N - 1, Math.floor(visual.z - guard - margin))),
      ex = Math.min(N, Math.max(x + 1, Math.ceil(visual.x + guard + margin))),
      ez = Math.min(N, Math.max(z + 1, Math.ceil(visual.z + guard + margin)));
    view = cache.viewport = {x, z, w: ex - x, h: ez - z, scale, rotating,
      raster: view?.raster || document.createElement('canvas')};
  }
  const d = radarShapeResolution, w = view.w * d, h = view.h * d;
  if (view.raster.width !== w) view.raster.width = w;
  if (view.raster.height !== h) view.raster.height = h;
  const ctx = view.raster.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cache.raster, view.x * d, view.z * d, w, h, 0, 0, w, h);
  view.serial = radarTerrainPaintSerial;
  return view;
}
function radarViewTransform(c, scale, visual) {
  // Один центр для території й маркерів, навіть коли обертання вимкнено.
  c.translate(radarSize / 2, radarSize / 2);
  if (cfg.minimapRotate) c.rotate(-visual.yaw);
  c.scale(scale, scale);
  c.translate((-visual.x * radarSize) / N, (-visual.z * radarSize) / N);
}
// Малює маркер персонажа з урахуванням поверху, команди й масштабу.
function radarActor(c, e, self, level, viewerVisual, zoom, now) {
  if (!e || e.dead || e.awaitingDeployment || !Number.isFinite(e.x) || !Number.isFinite(e.z)) return;
  const visual = radarVisualActor(e, now, self),
    x = visual.x * radarSize / N, y = visual.z * radarSize / N,
    actorLevel = radarFloor(e), other = actorLevel !== level;
  const col = self ? '#ffe475' : actorUiColor(e) || '#f5fdff';
  c.save();
  c.translate(x, y);
  c.scale(1 / zoom, 1 / zoom);
  c.rotate(visual.yaw);
  const r = self ? 14 : 11;
  // Справжня стрілка напряму замість символу шрифту, який може стати знаком питання.
  c.beginPath();
  c.moveTo(0, -r);
  c.lineTo(r * 0.72, r * 0.65);
  c.lineTo(0, r * 0.32);
  c.lineTo(-r * 0.72, r * 0.65);
  c.closePath();
  c.fillStyle = col;
  c.fill();
  c.strokeStyle = '#07141e';
  c.lineWidth = self ? 2.8 : 2.2;
  c.lineJoin = 'round';
  c.stroke();
  if (other && !self) {
    // Зберігаємо напрям союзника й додаємо малу геометричну позначку рівня.
    c.rotate(-visual.yaw + (cfg.minimapRotate ? viewerVisual.yaw : 0));
    const sign = actorLevel > level ? -1 : 1;
    c.fillStyle = '#0b1824';
    c.beginPath();
    c.arc(9, 8, 5.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = col;
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(6, 8 - sign * 1.5);
    c.lineTo(9, 8 + sign * 2);
    c.lineTo(12, 8 - sign * 1.5);
    c.stroke();
  } else if (cfg.colorblindTeams === true && !self) {
    // Команди відрізняються доступними намальованими формами без відсутніх символів шрифту.
    c.fillStyle = '#07141e';
    c.beginPath();
    if (e.team === 1) {
      c.moveTo(0, -3);
      c.lineTo(3, 3);
      c.lineTo(-3, 3);
      c.closePath();
    }
    else if (e.team === 2) c.rect(-2.7, -2.7, 5.4, 5.4);
    else if (e.team === 3) {
      c.moveTo(0, -4);
      c.lineTo(4, 0);
      c.lineTo(0, 4);
      c.lineTo(-4, 0);
      c.closePath();
    }
    else c.arc(0, 0, 2.8, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
// Оновлює мінікарту та видимі позначки в ігровому HUD.
function drawMini(now = performance.now()) {
  // Мінімапа потрібна лише активному гравцеві, а не спостерігачеві.
  if (
    cfg.minimap === false || window.studioRangeSession || !player ||
    player.dead || player.awaitingDeployment || state === 'spectate' ||
    !blocks?.length || $('hud').hidden
  ) return;
  const viewer = player;
  if (now - radarAt < 14) return;
  radarAt = now;
  const level = radarFloor(viewer), // тільки фізична перевірка видимості маркерів
    key = [mapIndex, modeIndex, N].join(':'),
    same = key === radarKey && radarData === blocks;
  if (!same) { radarMarkerMotion = new WeakMap(); radarBackgroundKey = ''; }
  if (!same || ((radarAll || radarDirty.size) && now - radarTerrainAt > 120)) {
    radarTerrainBuild();
    radarKey = key;
    radarData = blocks;
    radarTerrainAt = now;
  }
  const viewerVisual = radarVisualActor(viewer, now, true),
    scale = radarViewScale(N, cfg.minimapZoom);
  // Рухома локальна область малюється прямо з деталізованого кешу контурів.
  // Якщо позиція/напрям/масштаб і територія не змінилися — повторно не малюємо.
  const background = [radarTerrainPaintSerial, scale, !!cfg.minimapRotate,
    viewerVisual.x, viewerVisual.z, cfg.minimapRotate ? viewerVisual.yaw : 0].join(':');
  if (background !== radarBackgroundKey) {
    radarBackgroundKey = background;
    radarCtx.clearRect(0, 0, radarSize, radarSize);
    radarCtx.fillStyle = '#182a36';
    radarCtx.fillRect(0, 0, radarSize, radarSize);
    radarCtx.save();
    radarViewTransform(radarCtx, scale, viewerVisual);
    const viewport = radarViewport(scale, viewerVisual), k = radarSize / N;
    radarCtx.drawImage(viewport.raster, viewport.x * k, viewport.z * k, viewport.w * k, viewport.h * k);
    radarCtx.restore();
  }
  const c = radarMarkersCtx;
  c.clearRect(0, 0, radarSize, radarSize);
  c.save();
  radarViewTransform(c, scale, viewerVisual);
  // Зони захоплення/битви залишаються в ігровому світі, не накривають
  // картографічну мінікарту кольоровим прямокутником.
  radarBaseMarkers(c, scale, cfg.minimapRotate ? viewerVisual.yaw : 0);
  // У живому бою показуємо союзників і розвіданих ворогів; спостерігач бачить лише ціль камери.
  const observing = state === 'spectate';
  if (!observing && !viewer.dead && !viewer.awaitingDeployment)
    for (const b of bots) {
      if (b === viewer || b.dead || b.awaitingDeployment || !Number.isFinite(b.x) || !Number.isFinite(b.z)) continue;
      const ally = b.team === viewer.team && !!b.zombie === !!viewer.zombie;
      if (ally) {
        radarActor(c, b, false, level, viewerVisual, scale, now);
        continue;
      }
      const marked = markSeconds(b, viewer.team, now) > 0;
      // Далекий непозначений ворог не потрапляє на радар навіть на тому самому
      // поверсі. Відсіюємо його до обходу вертикального стовпця блоків.
      if (!marked && dist(b, viewer) > 12) continue;
      const actorLevel = radarFloor(b), other = actorLevel !== level;
      // Позначення діє на всіх поверхах; звичайного ворога видно тільки поблизу в прямій видимості.
      if (!marked && (other || !visible(viewer, b))) continue;
      const visual = radarVisualActor(b, now),
        x = (visual.x * radarSize) / N,
        y = (visual.z * radarSize) / N,
        col = actorUiColor(b) || '#fff';
      c.beginPath();
      c.arc(x, y, (marked ? 6 : 4.5) / scale, 0, Math.PI * 2);
      c.fillStyle = col;
      c.strokeStyle = '#071019';
      c.lineWidth = 1.6 / scale;
      c.stroke();
      c.fill();
      // Стрілка поверху або хрестик режиму доступності відрізняє ворога від союзника.
      if (other || cfg.colorblindTeams === true) {
        c.save();
        c.translate(x, y);
        if (cfg.minimapRotate) c.rotate(viewerVisual.yaw);
        c.scale(1 / scale, 1 / scale);
        c.strokeStyle = '#fff';
        c.lineWidth = 1.6;
        c.beginPath();
        if (other) {
          const d = actorLevel > level ? -1 : 1;
          c.moveTo(-3, -d * 2);
          c.lineTo(0, d * 2);
          c.lineTo(3, -d * 2);
        } else {
          c.moveTo(-2.5, -2.5);
          c.lineTo(2.5, 2.5);
          c.moveTo(2.5, -2.5);
          c.lineTo(-2.5, 2.5);
        }
        c.stroke();
        c.restore();
      }
    }
  if (typeof paintSurvivalRadar === 'function') paintSurvivalRadar(c, level, radarSize, scale, cfg.minimapRotate ? viewerVisual.yaw : 0);
  radarActor(c, viewer, true, level, viewerVisual, scale, now);
  paintInfectionRadar(c, now);
  c.restore();
}
const frameBattleResults = frame;
frame = function (now) {
  frameBattleResults(now);
  if (
    !document.hidden &&
    !window.studioRangeSession &&
    (state === 'play' || state === 'chat') &&
    player && !player.dead && !player.awaitingDeployment && cfg.minimap !== false && !$('hud').hidden
  ) {
    compass(player.yaw, now, player);
    drawMini(now);
  } else {
    compassMotion.heading = null;
    radarAt = -Infinity;
  }
};

