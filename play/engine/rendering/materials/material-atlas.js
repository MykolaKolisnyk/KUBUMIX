// Матеріали, атлас текстур та їх завантаження.

'use strict';

function materialBuffer(m) {
  let a = m.data,
    ids = new Float32Array(a.length / 9);
  for (let i = 0; i < a.length; i += 54) ids.fill(renderResourceConfig.resolveTerrainFace(a, i), i / 9, i / 9 + 6);
  m.materialIds = ids;
  return ids;
}
// Ключ рендеру: нижні 5 бітів — плитка, старші — лише змінена UV-грань.
function blockFaceIndex(nx, ny, nz) {
  return Math.abs(nx) > .9 ? (nx > 0 ? 0 : 1) : Math.abs(ny) > .9 ? (ny > 0 ? 2 : 3) : (nz > 0 ? 4 : 5);
}
// Два афінні рядки UV з GLB на вершину. Шейдер повторює їх у межах
// кожного вокселя навіть на об’єднаному прямокутнику. Звичайні секції
// не потребують додаткового буфера; локальні UV моделей не змінюються.
// Високоякісний атлас вбудований у GLB бібліотеки блоків.
const MATERIAL_ATLAS_HIGH = renderResourceConfig.blockAtlas,
  MATERIAL_ATLAS_LOW = renderResourceConfig.lowAtlas;
// Запечені low/overlay є похідними конкретної редакції high GLB. Зіставлення
// розміру й відбитка потрібне лише для вибору ресурсів, не для безпеки.
function matchesBakedAtlas(bytes) {
  if (bytes.length !== renderResourceConfig.bakedAtlasLength) return false;
  let hash = 2166136261;
  for (let i = 0; i < bytes.length; i++) hash = Math.imul(hash ^ bytes[i], 16777619);
  return (hash >>> 0) === renderResourceConfig.bakedAtlasHash;
}
function materialImageUrl(src) {
  return src + '?v=' + GAME_BUILD_VERSION;
}
// Атлас запускається раніше за бібліотеку геометрії. Незалежний
// завантажувач чекає активний потік, але відсікає зависання.
async function readMaterialBuffer(path) {
  for(let attempt=0;attempt<3;attempt++){
    const controller=new AbortController();
    let idleTimer,hardTimer,rejectTimeout,done=false,error;
    const deadline=new Promise((_,reject)=>{rejectTimeout=reject;});
    function expire(){if(done)return;done=true;controller.abort();rejectTimeout(Error('Material request timed out'));}
    function activity(){if(done)return;clearTimeout(idleTimer);idleTimer=setTimeout(expire,20000);}
    activity();hardTimer=setTimeout(expire,120000);
    try{
      return await Promise.race([deadline,(async()=>{
        const response=await fetch(path,{signal:controller.signal,cache:attempt?'reload':'no-cache'});
        if(!response.ok){
          const failure=Error('Material HTTP '+response.status);
          failure.retryable=[408,425,429].includes(response.status)||response.status>=500;
          if(response.body)void response.body.cancel().catch(()=>{});
          throw failure;
        }
        if(response.body&&typeof TransformStream==='function'){
          activity();
          const stream=response.body.pipeThrough(new TransformStream({
            transform(chunk,out){activity();out.enqueue(chunk);}
          }));
          return await new Response(stream).arrayBuffer();
        }
        clearTimeout(idleTimer);idleTimer=setTimeout(expire,60000);
        return await response.arrayBuffer();
      })()]);
    }catch(e){
      error=e;
      if(attempt===2||error.retryable===false)throw error;
    }finally{
      done=true;clearTimeout(idleTimer);clearTimeout(hardTimer);
    }
    await new Promise(resolve=>setTimeout(resolve,350*(attempt+1)));
  }
}
// Один запит використовується для матеріалів та високого атласу; нижній
// атлас і каталожні кольори залишені як аварійний резерв при мережевій помилці.
const blockMaterialLibrary = (async () => {
  let buffer;
  try { buffer=await readMaterialBuffer(MATERIAL_ATLAS_HIGH); }
  catch (error) {
    console.warn('Block material library unavailable; using fallback', error);
    return null;
  }
  // Пошкоджений локальний GLB — не мережевий збій. Не маскуємо
  // некоректне редагування старими кольорами або координатами.
  return renderResourceConfig.decodeBlockMaterials(buffer);
})();
void blockMaterialLibrary.catch(()=>{});
let iconAtlasPixels = null, materialOverlay = null;
// Різні версії атласу не можуть мати однаковий ключ лише через наявність
// пікселів. Слабкий словник не утримує старі великі буфери в пам’яті.
const previewAtlasIdentities = new WeakMap();
let previewAtlasSerial = 0;
function previewAtlasKey(pixels = iconAtlasPixels) {
  if (!pixels) return 0;
  if (!previewAtlasIdentities.has(pixels)) previewAtlasIdentities.set(pixels, ++previewAtlasSerial);
  return previewAtlasIdentities.get(pixels);
}
function previewResourceKey() { return previewScale() + ':' + previewAtlasKey(); }
// Всі похідні дані отримуються з пікселів авторського атласу, без генератора фактур.
// Для незміненого high використовуються готові оригінальні low/overlay.
function buildMaterialOverlay(pixels) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 1024;
  const g = canvas.getContext('2d');
  const out = g.createImageData(512,1024), a = out.data;
  for (let y = 0; y < 1024; y++) {
    const sy = (y >> 7) * 128 + 2 + Math.round((y % 128) * 123 / 127);
    for (let x = 0; x < 512; x++) {
      const sx = (x >> 7) * 128 + 2 + Math.round((x % 128) * 123 / 127);
      const tone = Math.max(.28, Math.min(1.32, (pixels[(sy*512+sx)*4]/255-.65)*1.82+.96));
      const i = (y * 512 + x) * 4, shade = tone < 1 ? 0 : 255;
      a[i] = a[i+1] = a[i+2] = shade;
      a[i+3] = Math.round(Math.abs(tone-1)*255);
    }
  }
  g.putImageData(out,0,0);
  return canvas;
}
function materialAtlasDimensions(image) {
  const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height;
  const pitch = width / 4;
  return Number.isInteger(pitch / 32) && pitch >= 64 && height === pitch * 8;
}
// Готуємо повний CPU-атлас незалежно від активного стану рушія.
// Жоден читач не отримає частково створеної бібліотеки матеріалів.
function prepareIconAtlas(image, edited = false, actorImages = []) {
  if (!materialAtlasDimensions(image)) throw Error('Invalid preview material dimensions');
  if (![0,6].includes(actorImages.length)) throw Error('Incomplete preview material library');
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 1024;
  const c = cv.getContext('2d', { willReadFrequently: true });
  if (!c) throw Error('Preview material canvas unavailable');
  c.drawImage(image, 0, 0, cv.width, cv.height);
  const base = c.getImageData(0, 0, cv.width, cv.height).data;
  const overlay = edited ? buildMaterialOverlay(base) : null;
  if (!actorImages.length) return {pixels:base,overlay};
  const extended=document.createElement('canvas');
  extended.width=512;extended.height=1280;
  const ec=extended.getContext('2d',{willReadFrequently:true});
  if(!ec)throw Error('Authored preview atlas unavailable');
  ec.drawImage(cv,0,0);
  for(let i=0;i<6;i++){
    const x=(i%4)*128,y=(8+Math.floor(i/4))*128;
    ec.drawImage(actorImages[i],x+2,y+2,124,124);
  }
  return {pixels:ec.getImageData(0,0,512,1280).data,overlay};
}
function previewMaterial(size, col, shape) {
  const id = surfaceId(size, col, shape);
  return id === 16 && Math.min(...size) > 0.09 ? 28 : id === 25 ? 29 : id;
}
function scaledAtlas(image, maxSize) {
  const pitch = 2 ** Math.floor(Math.log2(Math.min((image.naturalWidth||image.width)/4, maxSize)));
  if (pitch < 64) throw Error('GPU texture size too small');
  const cv = document.createElement('canvas');
  cv.width = pitch * 4; cv.height = pitch * 8;
  const c = cv.getContext('2d');
  if (!c) throw Error('Material scaling canvas unavailable');
  c.drawImage(image, 0, 0, cv.width, cv.height);
  return cv;
}
// Авторські карти поверхонь: R — деталі, G — рельєф, B — шорсткість.
// Шість слотів у стабільному порядку, без створення фактур у коді.
const ACTOR_MATERIAL_LIBRARY = renderResourceConfig.actorMaterials;
const ACTOR_MATERIAL_NAMES = renderResourceConfig.actorMaterialNames;
function decodeActorMaterialLibrary(buffer) {
  const doc=KUBUMIXModelImporter.open(buffer,'Actor surfaces');
  return ACTOR_MATERIAL_NAMES.map(name=>{
    const matches=(doc.json.materials||[]).flatMap((m,i)=>m.name===name?[i]:[]);
    if(matches.length!==1)throw Error('Missing or duplicate authored actor material '+name);
    const index=matches[0];
    const material=KUBUMIXModelImporter.material(doc,index),texture=material.textures.baseColor;
    if(!texture||texture.texCoord!==0||texture.transform)throw Error('Invalid actor material texture '+name);
    const image=KUBUMIXModelImporter.image(doc,texture.source);
    if(!['image/png','image/jpeg','image/webp'].includes(image.mimeType))
      throw Error('Unsupported authored actor texture '+name);
    return new Blob([image.bytes],{type:image.mimeType});
  });
}
async function readActorMaterialLibrary(readImage) {
  try {
    const blobs=decodeActorMaterialLibrary(await readMaterialBuffer(ACTOR_MATERIAL_LIBRARY));
    const results=await Promise.allSettled(blobs.map(async blob=>{
      const url=URL.createObjectURL(blob);
      try {
        const image=await readImage(url);
        if((image.naturalWidth||image.width)!==(image.naturalHeight||image.height)||
           (image.naturalWidth||image.width)<124)throw Error('Invalid baked texture dimensions');
        return image;
      } finally {URL.revokeObjectURL(url);}
    }));
    const failure=results.find(result=>result.status==='rejected');
    if(failure)throw failure.reason;
    return results.map(result=>result.value);
  } catch(error) {
    console.warn('Authored actor materials unavailable; using baked base atlas',error);
    return [];
  }
}
// WebGPU може повернути помилку валідації асинхронно, а не кинути JS-виключення.
async function uploadCheckedMaterialAtlas(renderer,source,images) {
  const device=renderer.device;
  const scoped=typeof device?.pushErrorScope==='function'&&typeof device?.popErrorScope==='function';
  if(scoped){device.pushErrorScope('out-of-memory');device.pushErrorScope('validation');}
  let failure=null,failed=false;
  try {renderer.uploadAtlasImage(source,undefined,images);}
  catch(error){failure=error;failed=true;}
  if(scoped){
    const validation=device.popErrorScope(),memory=device.popErrorScope();
    const results=await Promise.all([validation,memory]);
    const problem=results.find(Boolean);
    if(problem&&!failed){failure=Error(problem.message||'Material upload rejected');failed=true;}
  }
  if(failed)throw failure;
}
async function installMaterialAtlas(renderer, source, actorImages, edited=false) {
  let images=actorImages;
  for(;;){
    try {
      const preview=prepareIconAtlas(source,edited,images);
      await uploadCheckedMaterialAtlas(renderer,source,images);
      // Лише після обох успішних операцій публікуємо відповідні пікселі.
      iconAtlasPixels=preview.pixels;
      materialOverlay=preview.overlay;
      return;
    } catch(error) {
      if(!images.length)throw error;
      console.warn('Authored actor materials unavailable; using same base atlas in world and previews',error);
      images=[];
    }
  }
}
// Нативний запуск володіє масивом текстур і міпмапами. Джерела лише локальні: авторський GLB і запечений атлас низької якості; без CDN.
async function loadNativeMaterialAtlas(renderer) {
  const readImage=src=>new Promise((resolve,reject)=>{
    const img=new Image();
    const timer=setTimeout(()=>finish(new Error('Material atlas timed out')),15000);
    function finish(error){clearTimeout(timer);img.onload=img.onerror=null;error?reject(error):resolve(img);}
    img.onload=()=>finish();img.onerror=()=>finish(new Error('Material atlas unavailable'));img.src=src;
  });
  // Незалежні GLB та декодування текстур можуть працювати паралельно.
  const [asset,actorImages]=await Promise.all([blockMaterialLibrary,readActorMaterialLibrary(readImage)]);
  if(asset){
    const url=URL.createObjectURL(asset.image);
    try {
      const image=await readImage(url);
      if(!materialAtlasDimensions(image))throw new Error('Invalid material atlas dimensions');
      const max=renderer.device.limits.maxTextureDimension2D;
      const pitch=(image.naturalWidth||image.width)/4;
      const source=pitch-pitch/32<=max?image:scaledAtlas(image,max);
      await installMaterialAtlas(renderer,source,actorImages,!asset.bakedVariants);
      return true;
    }catch(e){
      // Старий low-атлас не відповідає відредагованим UV/матеріалам.
      // Не підміняємо авторський ресурс старою картинкою при його пошкодженні.
      if(!asset.bakedVariants)throw e;
      console.warn('Authored material atlas unavailable; trying packaged low atlas',e);
    }
    finally{URL.revokeObjectURL(url);}
  }
  const image=await readImage(materialImageUrl(MATERIAL_ATLAS_LOW));
  if(!materialAtlasDimensions(image))throw new Error('Invalid packaged material atlas');
  await installMaterialAtlas(renderer,image,actorImages,false);
  return true;
}

// Запускаємо пристрій і локальні матеріали паралельно із завантаженням решти модулів гри.
const nativeRendererReady=prepareNativeGameRenderer(canvas);
nativeRendererReady.catch(()=>{});
const materialAtlasLoad=nativeRendererReady.then(()=>true);
materialAtlasLoad.catch(()=>{});
const iconAtlasLoad=materialAtlasLoad;
