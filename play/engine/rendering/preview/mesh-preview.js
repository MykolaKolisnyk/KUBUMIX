// Побудова зображень тривимірних моделей.

'use strict';

const meshPreviewCache = new Map(),
  preview48State = new WeakMap();
const meshPreviewStats = { frames: 0, errors: 0, lastError: '', faces: 0 };
function validIndex(i, a) {
  return Number.isInteger(+i) && +i >= 0 && +i < a.length ? +i : 0;
}
function normalizeLoadout() {
  if (!Object.hasOwn(classes, equipped)) equipped = 'kx12';
  if (!Object.hasOwn(classes, inspected)) inspected = equipped;
  equippedSkin = validIndex(equippedSkin, skins);
  inspectedSkin = validIndex(inspectedSkin, skins);
  outfit = validIndex(outfit, outfits);
  previewOutfit = validIndex(previewOutfit, outfits);
}
normalizeLoadout();
let menuBreathFallback = false;
function previewBreathFrame() {
  const step = menuBreathFallback ? 4 : 1;
  return (Math.floor(performance.now() / 35.5 / step) * step) % 80;
}
function previewBreathAmount() {
  const a = (previewBreathFrame() * Math.PI) / 40;
  return 0.025 * (Math.sin(a) + 0.18 * Math.sin(a * 2));
}
// Єдиний побудовник полігонів для магазинного та бойового перегляду.
function previewMeshEmitter(poly) {
  return (center, A, size, col, shape) => {
    for (const [n, v, tone = 1, authoredUV] of facesMeshPrimitives(shape)) {
      const normal = vnorm(
        [0, 1, 2].map(
          (k) => (A[0][k] * n[0]) / size[0] + (A[1][k] * n[1]) / size[1] + (A[2][k] * n[2]) / size[2]
        )
      );
      const pts = v.map((q) =>
        [0, 1, 2].map(
          (k) => center[k] + A[0][k] * q[0] * size[0] + A[1][k] * q[1] * size[1] + A[2][k] * q[2] * size[2]
        )
      );
      if (!pts.every((q) => q.every(Number.isFinite))) continue;
      let uv = authoredUV;
      if (!uv) {
        const weights = n.map((a, i) => Math.abs(a / size[i])),
          axis = weights.indexOf(Math.max(...weights));
        uv = v.map((q) => [
          clamp(q[axis === 0 ? 2 : 0] + 0.5, 0, 1),
          clamp(q[axis === 1 ? 2 : 1] + 0.5, 0, 1)
        ]);
      }
      poly.push({
        normal,
        pts,
        col: meshFaceColor(col, tone),
        mat: previewMaterial(size, col, shape),
        uv
      });
    }
  };
}
function previewGeometry(actor, model, selected, gun, skin) {
  let key = actor ? 'actor:' + selected + ':' + gun + ':' + skin : null;
  if (key && meshPreviewCache.has(key)) {
    const cached = meshPreviewCache.get(key);
    meshPreviewCache.delete(key);
    meshPreviewCache.set(key, cached);
    return cached;
  }
  let poly = [];
  const emit = previewMeshEmitter(poly);
  if (actor) {
    let P = rigPalette(selected, 0, false);
    rigParts(
      rigPose(0, 0, true, false, 0, { breathTime87: 0 }),
      P,
      emit,
      true,
      true,
      gun,
      skins[skin].c,
      true
    );
  } else
    for (let m of model || [])
      emit([m.x + m.w / 2, m.y + m.h / 2, m.z + m.d / 2], rigI, [m.w, m.h, m.d], m.c, m.shape);
  if (!poly.length) throw Error('Empty preview mesh');
  let min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let f of poly)
    for (let p of f.pts)
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], p[i]);
        max[i] = Math.max(max[i], p[i]);
      }
  let result = { poly, mid: min.map((x, i) => (x + max[i]) / 2), span: max.map((x, i) => x - min[i]) };
  if (key) {
    if (meshPreviewCache.size >= 32) meshPreviewCache.delete(meshPreviewCache.keys().next().value);
    meshPreviewCache.set(key, result);
  }
  return result;
}
const previewFrameLRU = new Map();
const previewFrameBudget = 24 * 1024 * 1024;
let previewFrameBytes = 0;
function forgetPreviewFrame(im) {
  const entry = previewFrameLRU.get(im);
  if (!entry) return;
  previewFrameLRU.delete(im);
  previewFrameBytes -= entry.bytes;
  if (entry.frames.get(entry.key) === im) entry.frames.delete(entry.key);
}
function rememberPreviewFrame(frames, key, im) {
  const bytes = im.data.byteLength;
  if (bytes > previewFrameBudget) return;
  if (frames.has(key)) forgetPreviewFrame(frames.get(key));
  if (frames.size >= 12) forgetPreviewFrame(frames.get(frames.keys().next().value));
  while (previewFrameBytes + bytes > previewFrameBudget)
    forgetPreviewFrame(previewFrameLRU.keys().next().value);
  frames.set(key, im);
  previewFrameLRU.set(im, { frames, key, bytes });
  previewFrameBytes += bytes;
}
function touchPreviewFrame(frames, key, im) {
  const entry = previewFrameLRU.get(im);
  if (!entry) return;
  previewFrameLRU.delete(im);
  previewFrameLRU.set(im, entry);
  frames.delete(key);
  frames.set(key, im);
}
function orbitFit(span, W, H, zoom, limit) {
  const wide = Math.max(0.01, Math.hypot(span[0], span[2])),
    height = Math.max(0.01, span[1]);
  const maxPitch = Math.min(Math.abs(Number(limit) || 0), Math.atan2(wide, height));
  const vertical = height * Math.cos(maxPitch) + wide * Math.sin(maxPitch);
  return Math.min((W * 0.94) / wide, (H * 0.94) / vertical) * clamp(zoom, 0.65, 1);
}
let previewFail = false;
const previewMetrics = {gpu:0};
const menuNativePreviews = new WebGPUMenuPreviewQueue(gameWebGPUPreview,
  () => {previewMetrics.gpu++;meshPreviewStats.frames++;},
  error => {previewFail=true;meshPreviewStats.errors++;meshPreviewStats.lastError=String(error);});
function paintPreview(c,mesh,yaw,pitch,zoom=1,actor=false){
  if(!c||c.clientWidth<4||c.clientHeight<4)return false;
  const ratio=Math.min(gameViewport.dpr,1.5),
    W=Math.min(850,Math.round(c.clientWidth*ratio)),H=Math.min(600,Math.round(c.clientHeight*ratio));
  const fit=c.dataset.orbitPitchLimit?orbitFit(mesh.span,W,H,zoom,c.dataset.orbitPitchLimit):null;
  const params=previewParams(mesh,yaw,pitch,zoom,W,H,{fit,breath:actor?previewBreathAmount():0,atlas:!!iconAtlasPixels});
  const scale=previewScale(),key=scale+":"+Array.from(params).join(":")+":"+W+":"+H;
  return menuNativePreviews.enqueue(c,{mesh,params,key,W,H,scale,clientWidth:c.clientWidth,clientHeight:c.clientHeight,atlas:iconAtlasPixels});
}
function renderNativeRig(c, yaw, pitch, selected = null) {
  return paintPreview(
    c,
    previewGeometry(true, null, selected ?? outfit, classes[equipped].gun, equippedSkin),
    Math.PI + yaw - 0.38,
    pitch,
    1,
    true
  );
}
function renderNativePreview(c, model, yaw, pitch, zoom=1, offset=0, actor=false) {
  if (!c || c.clientWidth < 4 || c.clientHeight < 4) return;
  let main = c.id === 'operatorPreview' || c.id === 'weaponPreview';
  if (!main) {
    if (!model?.length) return false;
    return paintPreview(c,previewGeometry(false,model),yaw,pitch,zoom,false);
  }
  normalizeLoadout();
  let isActor = c.id === 'operatorPreview' || inventorySlot === 6,
    selected = c.id === 'operatorPreview' ? outfit : previewOutfit,
    gun = classes[c.id === 'operatorPreview' ? equipped : inspected].gun,
    skin = c.id === 'operatorPreview' ? equippedSkin : inspectedSkin;
  let key = [
    previewScale(),
    isActor,
    isActor ? previewBreathFrame() : 0,
    selected,
    gun,
    skin,
    inventorySlot,
    previewAtlasKey(),
    typeof selectedSide !== 'undefined' ? selectedSide : '',
    typeof equipmentSharedWeaponMeshes !== 'undefined' ? equipmentSharedWeaponMeshes : '',
    c.clientWidth,
    c.clientHeight,
    c.width,
    c.height,
    yaw.toFixed(2),
    pitch.toFixed(2),
    zoom.toFixed(2)
  ].join(':');
  let prev = preview48State.get(c);
  if (prev === key && c.dataset.rendered === '1') return;
  let g = previewGeometry(isActor, model, selected, gun, skin);
  if (paintPreview(c, g, isActor ? Math.PI + yaw - 0.38 : yaw + 0.4, pitch, isActor ? 1 : zoom, isActor))
    preview48State.set(c, key);
}
renderPreview=renderNativePreview;

const previewResize =
  typeof ResizeObserver === 'function'
    ? new ResizeObserver((entries) => {
        for (let e of entries) {
          preview48State.delete(e.target);
          e.target.dataset.rendered = '0';
        }
      })
    : null;
for (let id of ['operatorPreview', 'weaponPreview']) previewResize?.observe($(id));
const paletteMeshPreview = rigPalette;
rigPalette = function (n, team, zombie) {
  let p = paletteMeshPreview(n, team, zombie);
  if (!zombie) {
    p.cloth = rigMix(p.cloth, p.team, 0.35);
    p.vest = rigMix(p.vest, [0.095, 0.12, 0.16], 0.57);
  }
  return p;
};

for (const [id, isGun] of [
  ['operatorPreview', false],
  ['weaponPreview', true]
]) {
  const c = $(id),
    panel = document.createElement('div');
  panel.className = 'previewControls';
  const reset = () => {
    if (isGun) {
      gunYaw = 0.18;
      zoom = 1;
    } else opYaw = -0.35;
    preview48State.delete(c);
  };
  const turn = (delta) => {
    if (isGun) gunYaw += delta;
    else opYaw += delta;
    preview48State.delete(c);
  };
  for (const [label, action, desc] of [
    ['‹', () => turn(-0.35), 'Rotate left'],
    ['↺', reset, 'Reset view'],
    ['›', () => turn(0.35), 'Rotate right']
  ]) {
    const b = uiElement('button', 'ui-meshPreview-b-button');
    b.type = 'button';
    b.textContent = label;
    b.title = desc;
    b.setAttribute('aria-label', desc);
    b.onclick = action;
    panel.append(b);
  }
  c.insertAdjacentElement('afterend', panel);
  c.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      turn(e.key === 'ArrowLeft' ? -0.35 : 0.35);
    }
  });
}

const renameMeshPreview = () => {
  for (const b of $('subbar').querySelectorAll('[data-page="servers"]')) {
    let t = gameLanguage !== 'uk' ? 'Battle' : 'Play';
    if (b.textContent !== t) b.textContent = t;
  }
};
new MutationObserver(renameMeshPreview).observe($('subbar'), {
  childList: true,
  subtree: true,
  characterData: true
});
renameMeshPreview();
