'use strict';

// Кеш іконок містить готові URL; окремий словник об'єднує спільні завдання GPU.
const iconCache = new Map();
const iconCacheLimit = 150;
function cachedIcon(key) {
  if (!iconCache.has(key)) return undefined;
  const src = iconCache.get(key);
  iconCache.delete(key);
  iconCache.set(key, src);
  return src;
}
function rememberIcon(key, src) {
  iconCache.set(key, src);
  if (iconCache.size > iconCacheLimit) iconCache.delete(iconCache.keys().next().value);
  return src;
}
const equipmentIconPending = new Map();
const equipmentIconRequests = new WeakMap();

// Щільна прозора рамка лише для правого бойового індикатора.
function equipmentAlphaBounds(pixels, width, height) {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (pixels[(y * width + x) * 4 + 3] <= 2) continue;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  if (right < left || bottom < top) return { left: 0, top: 0, width, height };
  left = Math.max(0, left - 1); top = Math.max(0, top - 1);
  right = Math.min(width - 1, right + 1); bottom = Math.min(height - 1, bottom + 1);
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

function equipmentHasPixels(pixels) {
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 2) return true;
  return false;
}
// Повністю прозорий GPU-кадр не є готовою іконкою. Одноразово
// повторюємо читання після тимчасового збою; порожні пікселі не кешуємо.
async function checkedIconPixels(render, W, H) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const pixels = await render();
      if (pixels?.length === W * H * 4 && equipmentHasPixels(pixels)) return pixels;
    } catch (error) {
      if (attempt === 1) throw error;
    }
  }
  return null;
}
function weaponIcon(mesh, key, type, side, large = false, angle = 0, tight = false, thumb = false, feed = false, yawOffset = 0, cropHud = false) {
  const atlas = iconAtlasPixels, scale = previewScale();
  key = 'texturedEquipmentGPU:' + scale + ':' + previewAtlasKey(atlas) + ':' + key + ':' + Number(large) + ':' + angle +
    (tight ? ':square' : '') + (thumb ? ':thumb288' : '') + (feed ? ':feed62' : '') + ':' + yawOffset + (cropHud ? ':hudEdge' : '');
  const cached = cachedIcon(key);
  if (cached !== undefined) return cached;
  if (equipmentIconPending.has(key)) return equipmentIconPending.get(key);
  const task = Promise.resolve().then(async () => {
    const source = typeof mesh === 'function' ? mesh() : mesh;
    if (!source?.length) return '';
    let W = feed ? 320 : tight ? 320 : large ? 1024 : thumb ? 384 : 512,
      H = feed ? 112 : tight ? 320 : large ? 512 : thumb ? 192 : 256;
    const compact = source.length < 35 && modelSpan(source) < 1.3;
    const { faces, vertices } = iconFaces(source,
      yawOffset + (feed ? -0.14 : type === 'SUPPLY' ? -0.72 : large ? [-0.38, 0.38, 2.76, -2.76][angle % 4] : compact ? -0.44 : -0.24),
      feed ? 0.13 : type === 'SUPPLY' ? 0.57 : large ? 0.34 : compact ? 0.39 : 0.25);
    const geometry = nativeIconGeometry(faces, vertices);
    if (!geometry) return '';
    const [width, height, depth] = geometry.span;
    const fit = Math.min((W - (feed ? 8 : tight ? 12 : 24)) / Math.max(.01, width),
      (H - (feed ? 8 : tight ? 12 : 22)) / Math.max(.01, height));
    if (feed) {
      W = Math.max(12, Math.min(W, Math.ceil(width * fit + 8)));
      H = Math.max(12, Math.min(H, Math.ceil(height * fit + 8)));
    }
    // Зберігаємо оригінальне ортографічне кадрування, кольори та яскравість іконок стрічки бою.
    const params = previewParams(geometry, 0, 0, 1, W, H, {fit, profile:3, atlas:!!atlas});
    params[6] = 1.9 / Math.max(.1, depth);
    params[14] = feed ? 1.15 : 1;
    params[15] = feed ? 5 / 255 : 0;
    const renderer = await gameWebGPUPreview();
    const pixels = await checkedIconPixels(() => renderer.renderPixels(geometry, params, W, H, atlas, scale), W, H);
    if (!pixels) return '';
    const canvas = document.createElement('canvas');
    const bounds = cropHud ? equipmentAlphaBounds(pixels, W, H) : { left: 0, top: 0, width: W, height: H };
    canvas.width = bounds.width; canvas.height = bounds.height;
    // Canvas2D лише обрізає прозорі поля та кодує готові пікселі GPU.
    canvas.getContext('2d').putImageData(new ImageData(pixels, W, H), -bounds.left, -bounds.top);
    const url = canvas.toDataURL('image/png');
    return rememberIcon(key, url);
  });
  equipmentIconPending.set(key, task);
  // Видаляємо й невдалі завдання, щоб нова картка могла повторити спробу.
  const settled = () => { if (equipmentIconPending.get(key) === task) equipmentIconPending.delete(key); };
  task.then(settled, settled);
  return task;
}

function hudIcon(mesh, key, cropHud = false) {
  if (typeof mesh !== 'function' && !mesh?.length) return '';
  return weaponIcon(mesh, 'sharedBarrelSmoke:' + key, null, null, false, 0, false, false, false, 0, cropHud);
}

// Декодування URL спільне між картками. Зберігаємо тільки короткий кеш завершених
// запитів (не залишаємо окремі великі Image у пам'яті).
const equipmentIconDecodes = new Map();
function loadEquipmentIconImage(image, url) {
  if (typeof image.decode === 'function') {
    image.src = url;
    if (image.complete && image.naturalWidth > 0) return Promise.resolve(true);
    return image.decode().then(() => image.naturalWidth > 0, () => false);
  }
  return new Promise(resolve => {
    const finish = success => {
      image.removeEventListener('load', loaded);
      image.removeEventListener('error', failed);
      resolve(success);
    };
    const loaded = () => finish(image.naturalWidth > 0);
    const failed = () => finish(false);
    image.addEventListener('load', loaded);
    image.addEventListener('error', failed);
    image.src = url;
    if (image.complete) finish(image.naturalWidth > 0);
  });
}
function preloadEquipmentIcon(url) {
  if (equipmentIconDecodes.has(url)) {
    const task = equipmentIconDecodes.get(url);
    equipmentIconDecodes.delete(url);
    equipmentIconDecodes.set(url, task);
    return task;
  }
  const task = Promise.resolve().then(() => loadEquipmentIconImage(new Image(), url));
  equipmentIconDecodes.set(url, task);
  if (equipmentIconDecodes.size > 96) equipmentIconDecodes.delete(equipmentIconDecodes.keys().next().value);
  const forget = () => { if (equipmentIconDecodes.get(url) === task) equipmentIconDecodes.delete(url); };
  task.then(ok => { if (!ok) forget(); }, forget);
  return task;
}
// Новий предмет резервує той самий розмір, але не показує ні старий предмет,
// ні браузерну рамку помилки. Пікселі відкриває тільки останній готовий запит.
function paintIcon(img, result) {
  const previous = equipmentIconRequests.get(img);
  if (previous?.result === result && img.dataset.equipmentIconState === 'pending')
    return img.equipmentIconReady;
  const request = { result };
  if (result && typeof result.then === 'function') Promise.resolve(result).catch(() => {});
  equipmentIconRequests.set(img, request);
  const current = () => equipmentIconRequests.get(img) === request;
  if (typeof result === 'string' && result && img.getAttribute('src') === result &&
      img.complete && img.naturalWidth > 0) {
    img.dataset.equipmentIconState = 'ready';
    img.equipmentIconReady = Promise.resolve(result);
    return img.equipmentIconReady;
  }
  img.dataset.equipmentIconState = 'pending';
  const fail = error => {
    if (!current()) return '';
    if (error) console.warn('Equipment icon:', error);
    img.dataset.equipmentIconState = 'failed';
    img.removeAttribute('src');
    return '';
  };
  // Фабрика може повторно створити ресурс після тимчасової помилки.
  // Для готового URL повторюється лише декодування, не його генерація.
  img.equipmentIconReady = Promise.resolve().then(async () => {
    let error;
    for (let attempt = 0; attempt < 3 && current(); attempt++) {
      // Повторюємо саме фабрику після тимчасового збою, а не вже відхилений Promise.
      if (attempt) await new Promise(resolve => setTimeout(resolve, 120 * attempt));
      if (!current()) return '';
      try {
        const url = await (typeof result === 'function' ? result() : result);
        if (!current()) return '';
        if (typeof url !== 'string' || !url) continue;
        if (!await preloadEquipmentIcon(url)) continue;
        if (!current()) return '';
        if (img.getAttribute('src') !== url || !img.complete || !img.naturalWidth) {
          if (!await loadEquipmentIconImage(img, url)) {
            if (!current()) return '';
            continue;
          }
        }
        if (!current()) return '';
        img.dataset.equipmentIconState = 'ready';
        return url;
      } catch (e) { error = e; }
      // Невдала асинхронна операція не затирає новіший вибір.
      if (!current()) return '';
    }
    return fail(error);
  }).catch(fail);
  return img.equipmentIconReady;
}

function equipmentIconURL(img) {
  return img.equipmentIconReady || Promise.resolve(img.getAttribute('src') || '');
}

// Проєкція готової сітки для іконок і силуетів; без створення геометрії.
function iconFaces(mesh, yaw = 0.42, pitch = 0.29) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const rot = (x, y, z) => {
    let a = x * cy + z * sy,
      b = -x * sy + z * cy;
    return [a, y * cp - b * sp, y * sp + b * cp];
  };
  let facesOut = [],
    vertices = [];
  for (const m of mesh) {
    if (!m || ![m.x, m.y, m.z, m.w, m.h, m.d].every(Number.isFinite) || !m.c) continue;
    const size = [m.w, m.h, m.d],
      mat = Number.isInteger(m.previewMaterialOverride) ? m.previewMaterialOverride : previewMaterial(size, m.c, m.shape);
    for (const [n, pts, tone = 1] of facesMeshPrimitives(m.shape)) {
      const normal = rot(n[0] / m.w, n[1] / m.h, n[2] / m.d),
        len = Math.hypot(...normal) || 1;
      for (let i = 0; i < 3; i++) normal[i] /= len;
      const p = pts.map(([x, y, z]) =>
        rot(m.x + (x + 0.5) * m.w, m.y + (y + 0.5) * m.h, m.z + (z + 0.5) * m.d)
      );
      vertices.push(...p);
      if (normal[2] <= 0.001) continue;
      const baseN = n.map((x, i) => Math.abs(x / size[i])),
        axis = baseN.indexOf(Math.max(...baseN)),
        u = axis === 0 ? 2 : 0,
        v = axis === 1 ? 2 : 1;
      const uv = pts.map((q) => [clamp(q[u] + 0.5, 0, 1), clamp(q[v] + 0.5, 0, 1)]);
      const light = 0.66 + 0.5 * Math.max(0, normal[1]) + 0.24 * Math.max(0, -normal[0]) + 0.18 * normal[2];
      facesOut.push({
        p,
        uv,
        mat,
        z: p.reduce((s, v) => s + v[2], 0) / p.length,
        c: meshFaceColor(m.c, tone).map((v) => 255 * clamp(v * light + 0.018, 0, 1))
      });
    }
  }
  return { faces: facesOut.sort((a, b) => a.z - b.z), vertices };
}
