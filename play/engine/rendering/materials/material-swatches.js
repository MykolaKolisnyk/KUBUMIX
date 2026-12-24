// Двовимірні зразки текстур для меню.

'use strict';

const swTextures = {};
let materialSwatchOverlay = new Image();
materialSwatchOverlay.src = renderResourceConfig.materialOverlay + '?v=' + GAME_BUILD_VERSION;
const swatchURLs = new Map();
let overlaySource = null, swatchMaterialRows = null;
function activeMaterialOverlay() {
  const source = materialOverlay || materialSwatchOverlay;
  // Зміни UV або кольорів при незміненому атласі теж скидають зразки.
  const rows = blockModelMaterials;
  if (source !== overlaySource || rows !== swatchMaterialRows) {
    for (const key of Object.keys(swTextures)) if (/^m\d+$/.test(key)) delete swTextures[key];
    swatchURLs.clear();
    overlaySource = source;
    swatchMaterialRows = rows;
  }
  return source;
}
// Перетворюємо готовий зразок текстури за UV; Canvas лише копіює пікселі.
function transformedMaterialOverlay(base, m) {
  const [A,B,x,C,D,y] = m, det = A*D-B*C;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(D/det, -C/det, -B/det, A/det,
    (-D*x+B*y)*128/det, (C*x-A*y)*128/det);
  ctx.drawImage(base,0,0);
  return canvas;
}
function blockSwatchSurface(id) {
  const row = blockModelMaterials?.[id];
  if (!row || (!materialOverlay && !row.faceUV[2])) return null;
  activeMaterialOverlay();
  if (swatchURLs.has(id)) return swatchURLs.get(id);
  const base = getMaterialOverlay(row.faceTiles[2]);
  if (!base) return null;
  const sample = row.faceUV[2] ? transformedMaterialOverlay(base, row.faceUV[2]) : base;
  const url = sample.toDataURL('image/png');
  swatchURLs.set(id,url);
  return url;
}
function getMaterialOverlay(id) {
  if (!Number.isInteger(id) || id < 0) return null;
  const source = activeMaterialOverlay();
  if (id >= 32) {
    const key = 'm' + id;
    if (swTextures[key]) return swTextures[key];
    const m = terrainUVTransform(id), base = getMaterialOverlay(id % 32);
    if (!m || !base) return null;
    // Canvas використовує напрямки ребер квадрата, а не світові осі UV.
    const f = (Math.floor(id / 32) - 1) % 6;
    const [n, points] = faces.find(([n]) =>
      (n[0] ? (n[0] > 0 ? 0 : 1) : n[1] ? (n[1] > 0 ? 2 : 3) : (n[2] > 0 ? 4 : 5)) === f);
    const vertical = Math.abs(points[1][1] - points[0][1]) > .5;
    const [p0,p1,p3] = vertical ? [points[1], points[2], points[0]] : [points[0], points[1], points[3]];
    const u = n[0] ? 2 : 0, v = n[1] ? 2 : 1;
    const sample = p => [m[0]*p[u]+m[1]*p[v]+m[2], m[3]*p[u]+m[4]*p[v]+m[5]];
    const a = sample(p0), b = sample(p1), d = sample(p3);
    return (swTextures[key] = transformedMaterialOverlay(base,
      [b[0]-a[0], d[0]-a[0], a[0], b[1]-a[1], d[1]-a[1], a[1]]));
  }
  if (source === materialSwatchOverlay && (!source.complete || !source.naturalWidth)) return null;
  let key = 'm' + id;
  if (!swTextures[key]) {
    let c = document.createElement('canvas');
    c.width = c.height = 128;
    c.getContext('2d').drawImage(
      source,
      (id % 4) * 128,
      Math.floor(id / 4) * 128,
      128,
      128,
      0,
      0,
      128,
      128
    );
    swTextures[key] = c;
  }
  return swTextures[key];
}
