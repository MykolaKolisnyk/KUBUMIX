// Растеризація мініатюр, воркер, кеш, черга та підготовка зображень.

'use strict';

// Растеризація мініатюр виконується спільним WebGPU-пристроєм.
const deployImageCache = new Map();
function deployIcon(meshFactory, key, large = false, yawOffset = 0) {
  const scale=previewScale(), atlas=iconAtlasPixels;
  key = scale + ':' + previewAtlasKey(atlas) + ':' + key + ':' + Number(large) + ':' + yawOffset;
  if (deployImageCache.has(key)) return deployImageCache.get(key);
  const pending = (async () => {
    const mesh = meshFactory();
    if (!mesh?.length) return '';
    const W = large ? 768 : 320,
      H = large ? 384 : 160,
      { faces, vertices } = iconFaces(
        mesh,
        yawOffset + (large ? -0.38 : mesh.length < 35 && modelSpan(mesh) < 1.3 ? -0.44 : -0.24),
        large ? 0.34 : mesh.length < 35 && modelSpan(mesh) < 1.3 ? 0.39 : 0.25
      );
    const geometry=nativeIconGeometry(faces,vertices);
    if(!geometry)return '';
    const fit=Math.min((W-24)/Math.max(.01,geometry.span[0]),(H-22)/Math.max(.01,geometry.span[1]));
    const params=previewParams(geometry,0,0,1,W,H,{fit,profile:3,atlas:!!atlas});
    const pixels=await checkedIconPixels(() => nativePreviewPixels(geometry,params,W,H,scale,atlas), W,H);
    if (!pixels) return '';
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    cv.getContext('2d').putImageData(new ImageData(pixels, W, H), 0, 0);
    return cv.toDataURL('image/png');
  })();
  deployImageCache.set(key, pending);
  if (deployImageCache.size > 260) deployImageCache.delete(deployImageCache.keys().next().value);
  const forget = () => { if (deployImageCache.get(key) === pending) deployImageCache.delete(key); };
  pending.then(src => { if (!src) forget(); }, forget);
  return pending;
}
// Позначає взаємодію з панеллю для бюджету фонової 3D-сцени.
let deployInteraction = -Infinity;
for (const evt of ['pointerdown', 'wheel', 'keydown'])
  teamUI.addEventListener(
    evt,
    () => {
      if (!teamUI.hidden) deployInteraction = performance.now();
    },
    { passive: true, capture: true }
  );
// Кеш готових зображень спорядження, спільний між вкладками та повторними відкриттями.
const deployCompleted = new Map(),
  deploymentImagePending = new Map();
// Запускає всі потрібні карткам зображення одразу; захищає від застарілих результатів.
function queueDeployThumb(img, make, priority = false, key = null) {
  const resourceKey=previewResourceKey(), rawKey=key;
  key=key===null?null:resourceKey+':'+key;
  img.deploymentThumbnailState = { make, priority, key, rawKey }; // Зберігає ключ для узгодження DOM під час перемикання.
  img.classList.add('deploymentItemThumbnail'); // Правила розмірів мініатюри.
  img.loading = 'eager';
  img.decoding = 'sync'; // Не відкладає декодування за межі першого екрана.
  const cached = key !== null && deployCompleted.get(key); // Готова мініатюра.
  const job = { key };
  img.deploymentThumbnailJob = job; // Унікальна мітка поточного зображення.
  if (cached) {
    img.thumbReady = paintIcon(img, cached);
    return img;
  }
  // Фабрика повторно створює тільки невдалу мініатюру. Старий запит
  // не може видалити новіший або підмінити предмет після зміни атласу.
  const generate = async () => {
    if (img.deploymentThumbnailJob !== job || previewResourceKey() !== resourceKey) return '';
    const ready = key !== null && deployCompleted.get(key);
    if (ready) return ready;
    let pending = key !== null && deploymentImagePending.get(key);
    if (!pending) {
      pending = Promise.resolve()
        .then(make)
        .then(src => {
          if (src && key !== null && previewResourceKey() === resourceKey) {
            deployCompleted.set(key, src);
            if (deployCompleted.size > 420) deployCompleted.delete(deployCompleted.keys().next().value);
          }
          return src;
        })
        .finally(() => {
          if (key !== null && deploymentImagePending.get(key) === pending) deploymentImagePending.delete(key);
        });
      if (key !== null) deploymentImagePending.set(key, pending);
    }
    const src = await pending;
    return img.deploymentThumbnailJob === job && previewResourceKey() === resourceKey ? src : '';
  };
  img.thumbReady = paintIcon(img, generate);

  return img;
}
// Очікує мініатюри до зняття екрана завантаження, а не після його зняття.
async function readyDeploymentImages() {
  const images = [...teamUI.querySelectorAll('img.deploymentItemThumbnail')];
  await Promise.all(images.map((im) => im.thumbReady || im.decode?.().catch(() => {})));
}
// Готує доступні класи та предмети завчасно, не розблоковуючи недоступне спорядження.
async function warmDeploymentImages(current) {
  const d = deploymentTeamScoreboard;
  if (!d) return;
  const resourceKey=previewResourceKey();
  const jobs = new Map(); // Унікальні зображення для всіх доступних класів.
  const add = (id, k, look = null) => {
    if (k === 'none') return;
    const key = JSON.stringify([id, k, look, false]);
    if (deployCompleted.has(resourceKey+":"+key) || jobs.has(key)) return;
    const mesh = () =>
      id === 'primary'
        ? primaryMesh(classes[k].gun, skins[look.finish].c, look.optic)
        : id === 'side'
          ? pistolMesh(k, look.finish, look.optic)
          : id === 'knife'
            ? k === 'bx06'
              ? gearModel(7)
              : knifeMesh(k)
            : id === 'grenade'
              ? grenadeModel(k)
              : specialMesh(k);
    jobs.set(key, () =>
      deployIcon(
        mesh,
        look ? weaponLookPreviewKey(id, k, look) : 'equipmentDeployment260:' + id + ':' + k
      )
    );
  };
  for (const role of Object.keys(combatClasses)) {
    for (const k of shopPrimary(role)) add('primary', k, deploymentWeaponLook(d, 'primary', k));
    for (const [id, field] of [
      ['knife', 'knife'],
      ['grenade', 'grenade'],
      ['special', 'specials']
    ])
      for (const k of shopKit(role, field)) add(id, k);
  }
  for (const k of shopSide()) add('side', k, deploymentWeaponLook(d, 'side', k));
  // Додає приціли та камуфляж доступної зброї, на поточному варіанті прицілу.
  const attach = (id, k) => {
    const primary = id === 'primary',
      type = primary ? classes[k].gun : 'PISTOL',
      side = primary ? d.side : k,
      look = deploymentWeaponLook(d, id, k);
    for (const optic of shopOptics(id, k)) {
      const key = 'optic:' + type + ':' + side + ':' + optic + ':' + look.finish;
      if (!deployCompleted.has(resourceKey+":"+key))
        jobs.set(key, () =>
          deployIcon(
            () =>
              opticPreview(
                primary ? primaryMesh(type, skins[look.finish].c, optic) : pistolMesh(side, look.finish, optic),
                optic
              ),
            'opticDeployment:' + type + ':' + side + ':' + optic + ':' + look.finish
          )
        );
    }
    for (const i of shopFinishes(id, k)) {
      const key = 'finish:' + type + ':' + side + ':' + i + ':' + look.optic;
      if (!deployCompleted.has(resourceKey+":"+key))
        jobs.set(key, () =>
          deployIcon(
            () =>
              primary
                ? primaryMesh(type, skins[i]?.c || skins[0].c, look.optic)
                : pistolMesh(side, i, look.optic),
            'finish29:' + type + ':' + side + ':' + i + ':' + look.optic
          )
        );
    }
  };
  // Підготовлюємо вкладку деталей активного комплекту; інші варіанти кешуються при виборі.
  attach('primary', d.k);
  attach('side', d.side);
  const entries = [...jobs];
  // Обмежує одночасну роботу із геометрією та поступається кадрам завантаження.
  for (let i = 0; i < entries.length && current() && previewResourceKey()===resourceKey; i += 6) {
    await Promise.all(
      entries.slice(i, i + 6).map(async ([key, make]) => {
        try {
          const src = await make();
          if (src && previewResourceKey()===resourceKey) {
            deployCompleted.set(resourceKey+":"+key,src);
            if(deployCompleted.size>420) deployCompleted.delete(deployCompleted.keys().next().value);
          }
        } catch (e) {
          console.warn('Equipment cache', e);
        }
      })
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
