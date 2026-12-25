// Правила візуальної сцени KUBUMIX: карта, атмосфера, ракурс, параметри тіней.
"use strict";
// Фактична камера, атмосфера, вибір світу та параметри оточення. Викликається власником нативного кадру після підготовки сіток.
function sceneIsNight() {
  return !window.studioRangeSession && nightMode(modeIndex);
}
function winterScene() {
  return mapLighting[mapIndex]?.winter === true;
}
function sceneSun() {
  return (mapLighting[mapIndex]?.sun || [-0.48, 0.82, 0.35]).slice();
}
function sceneFog() {
  const light = mapLighting[mapIndex];
  if (sceneIsNight()) return (light?.nightFog || [0.09, 0.13, 0.21]).map(channel=>channel*.5);
  return light?.dayFogOverride ? light.dayFogOverride.slice() : mapDefs[mapIndex].fog;
}

class WebGPUGameScene{
  constructor(geometry){
    this.geometry=geometry;this.renderer=geometry.renderer;
    this.cloudSource=null;this.cloudMesh=null;this.localSun=createLocalSunTracker();
  }
  clouds(data){
    if(this.cloudSource!==data){
      if(this.cloudMesh)this.renderer.environment.destroyMesh(this.cloudMesh);
      this.cloudMesh=data.length?this.renderer.environment.uploadMesh(data,"cloud"):null;
      this.cloudSource=data;
    }
    return this.cloudMesh;
  }
  shadowPlan(eye, needsRefresh=()=>true,cachedLight=null){
    if(!shadowAvailable())return null;
    const size=Math.min(cfg.shadowQuality,this.renderer.device.limits.maxTextureDimension2D);
    const coverage=shadowCoverage(eye,getRenderViewDistance(),N,H),focus=coverage.focus;
    const cache={eye:focus.slice(),distance:coverage.distance,whole:coverage.whole,now:performance.now(),world:blocks,revision:terrainRevision,
      quality:Math.max(0,[512,1024,2048,4096].indexOf(cfg.shadowQuality)),level:perfPerformance.level,sun:sceneSun()};
    const shadow={size,cache};
    shadow.refresh=!cachedLight||needsRefresh(shadow);
    // Обидва шари мають ту саму світлову матрицю. Рухомий шар оновлюється
    // кожен кадр, навіть якщо статична геометрія карти не змінилася.
    shadow.light=shadow.refresh?lightMatrix(focus,size,cache.sun,coverage):cachedLight;
    return shadow;
  }
  prepare(eye,yaw,pitch,zoom,roll=0,shadow=this.shadowPlan(eye),vp=battleCamera(...eye,yaw,pitch,zoom,roll)){
    const now=performance.now(),sun=shadow?.cache.sun??sceneSun();
    const night=sceneIsNight()?1:0,winter=winterScene()?1:0,fog=sceneFog();
    const overview=state==="teamselect"&&!battleRedeploy;
    const plane=sectionFrustum(vp),fogCull=state==="play"||state==="chat",range=getRenderViewDistance();
    const selection=this.geometry.selectTerrain({eye,planes:plane,fog:fogCull,range,height:H,
      opaqueVisible:terrainOpaqueVisibility(vp,eye,H,range,fogCull),
      visible:sectionVisible,outside:outsideFog,
      shadowVisible:shadow?.refresh?s=>shadowSection(s,shadow.light,s.height||H):null});
    const wakes=[];
    if(selection.waterKeys.length){
      const src=collectWaterWakes(eye);
      for(let i=0;i<6;i++)wakes.push(Array.from(src.subarray(i*4,i*4+4)));
    }
    const scene={vp,eye,sun,fog,night,winter,quality:cfg.quality===3?2:cfg.quality===2?1:cfg.quality===1?.65:.25,
      time:now*.001,opacity:1,fogEnabled:overview||cfg.fog===false?0:1,viewDistance:range,
      nightAtmosphere:night&&!overview?1:0,
      underwater:cameraWaterDepth(eye),atlasReady:cfg.textures!==false?1:0,contacts:[],wakes};
    const sky={scene:{angles:[yaw,pitch,roll],fov:typeof worldFov==="function"?worldFov():70,zoom},
      clouds:this.clouds(voxelSky.data),offsets:voxelSky.offsets(eye,now*.001)};
    const snow=collectSnowInstances(eye);
    // Небо, тіні та відображення у камері використовують одне сонце.
    // У меню/огляді карти додаткові промені не потрібні.
    const firstPersonLight=!!shadow&&!overview&&!['menu','loading','teamselect'].includes(state);
    const visibility=this.localSun({world:blocks,revision:voxelMutation,position:eye,direction:sun,now,
      enabled:firstPersonLight,blocked:(point,light)=>ray(...point,...light,54).a!==undefined});
    const viewSun=cameraLocalDirection(sun,yaw,pitch,roll);
    // Дзеркальний вигляд лівої руки має той самий напрямок світла на екрані.
    if(cfg.leftHand)viewSun[0]*=-1;
    const viewLighting={sun:viewSun,sunVisibility:visibility,underwater:scene.underwater};
    return {scene,viewLighting,sky,snow:snow.length?{data:snow,scene:{fov:sky.scene.fov,zoom}}:null,
      opaqueKeys:selection.opaqueKeys,waterKeys:selection.waterKeys,
      shadow:shadow?{...shadow,keys:selection.shadowKeys}:null};
  }
  destroy(){
    if(this.cloudMesh)this.renderer.environment.destroyMesh(this.cloudMesh);
    this.cloudMesh=this.cloudSource=null;
  }
}

function shadowAvailable(){
  return !(state==='teamselect'&&!battleRedeploy)&&cfg.shadowQuality>0;
}
function resetShadow(){if(nativeGameFrame)nativeGameFrame.shadowCache=null;}

// Карта, збереження редактора й загальні атласи не змінюються.
function releaseBattleTerrain() {
  // Початкове меню відкривається раніше, ніж модулі ландшафту й
  // графічні ресурси бою створені. До ініціалізації звільняти нічого.
  // Після створення геометрії виконуються всі звичайні кроки очищення.
  if (!nativeGameGeometry) return;
  clearTerrainSections();
  releaseBattleMeshScratch();
  nativeGameGeometry?.renderer.releaseTransientBattleResources();
  battleViewProjection=battleEye=null;
  terrainBakeState.pending.clear();
  terrainBakeState.changes.clear();
  terrainBakeState.dirtySectionColumnTops.clear();
  terrainBakeState.world = null;
  terrainBakeState.map = -1;
  terrainBakeState.sunDirection = null;
  terrainBakeState.sectionColumnTopHeights = null;
  terrainBakeState.top = 0;
  terrainBakeState.rebuilt = 0;
  terrainBakeState.reused = 0;
  terrainBakeState.loadingBudget = false;
  terrain.count = 0;
  terrain.data.length = 0;
  if (typeof sectionStats !== 'undefined') sectionStats = {drawn:0,total:0,drawnVertices:0};
  resetShadow();
  if (typeof radarCache !== 'undefined') radarCache = null;
  if (typeof radarInvalidate === 'function') radarInvalidate();
  waterWakeWorld = null;
  waterWakes.length = 0;
  waterWakeActors.clear();
  if (typeof clearSnowWeather === 'function') clearSnowWeather();
  if (typeof clearCrowdBattle === 'function') clearCrowdBattle();
  terrainRevision++;
  dirty = true;
}

// Занурення камери, хвилі персонажів, поверхня води та колір блоків.

// Камера занурена лише тоді, коли її очі у водному блоці, а не просто ноги.
function cameraWaterDepth(eye) {
  const x = Math.floor(eye[0]), y = Math.floor(eye[1]), z = Math.floor(eye[2]);
  if (resolvedBlockId(get(x, y, z)) !== 24) return 0;
  return 1;
}
// Зберігає останні шість хвиль: координати гравця, час появи, висота води.
let waterWakes = [],
  waterWakeWorld = null,
  waterWakeActors = new Map(),
  waterWakeLocation = null;
// Робочі буфери перевикористовуються: вони не містять стану ігрового світу.
const waterWakePresent = new Set();
const waterWakeUniformBuffer = new Float32Array(24);
// Знаходить верхній рівень води на координатах персонажа.
function waterSurfaceAt(p) {
  const x = Math.floor(p.x),
    z = Math.floor(p.z);
  for (let y = Math.floor(p.y + 1.4); y >= Math.floor(p.y - 0.18); y--) {
    if (resolvedBlockId(get(x, y, z)) !== 24) continue;
    while (y < H - 1 && resolvedBlockId(get(x, y + 1, z)) === 24) y++;
    return y + 1;
  }
  return null;
}
// Створює хвилю лише при вході у воду або переміщенні, а не кожен кадр.
function collectWaterWakes(eye) {
  if (waterWakeWorld !== blocks) {
    waterWakeWorld = blocks;
    waterWakes.length = 0;
    waterWakeActors.clear();
  }
  const now = performance.now() / 1000;
  // Видаляємо прострочені хвилі на місці, зберігаючи порядок появи.
  let active = 0;
  for (const w of waterWakes) {
    if (now - w.time < 2.2) waterWakes[active++] = w;
  }
  waterWakes.length = active;
  if (state === 'play' || state === 'chat' || state === 'spectate') {
    const present = waterWakePresent;
    present.clear();
    // Гравець перший, далі боти в тому самому порядку, без проміжних масивів.
    for (let i = -1; i < bots.length; i++) {
      const p = i < 0 ? player : bots[i];
      if (!p || p.dead || p.awaitingDeployment || !(Math.hypot(p.x - eye[0], p.z - eye[2]) < 24)) continue;
      const key = p === player ? 'local' : (p.id ?? p.name);
      present.add(key);
      const y = waterSurfaceAt(p),
        old = waterWakeActors.get(key);
      if (y === null || p.y > y + 0.08 || p.y < y - 2.2) {
        waterWakeActors.delete(key);
        continue;
      }
      if (!old || (now - old.time > 0.22 && Math.hypot(p.x - old.x, p.z - old.z) > 0.27)) {
        waterWakes.push({ x: p.x, z: p.z, y, time: now });
        waterWakeActors.set(key, { x: p.x, z: p.z, time: now });
      }
    }
    for (const key of waterWakeActors.keys()) if (!present.has(key)) waterWakeActors.delete(key);
  }
  // Обмеження кількості хвиль захищає продуктивність рендера.
  if (waterWakes.length > 6) waterWakes.splice(0, waterWakes.length - 6);
  // Заповнюємо той самий буфер: неактивні слоти мають вік -1, як раніше.
  const data = waterWakeUniformBuffer;
  data.fill(0);
  for (let i = 0; i < 6; i++) data[i * 4 + 2] = -1;
  for (let i = 0; i < waterWakes.length; i++) {
    const w = waterWakes[i], at = i * 4;
    data[at] = w.x;
    data[at + 1] = w.z;
    data[at + 2] = now - w.time;
    data[at + 3] = w.y;
  }
  return data;
}

let battleViewProjection = null,
  battleEye = null,
  sectionStats = { drawn: 0, total: 0 };


// Підключення відокремлено від ініціалізації пристрою. Нативний контекст і необхідний атлас готові до створення ігрових сіток.
let nativeGameFrame=null;
async function prepareNativeGameRenderer(target){
  const session=await gameWebGPUDevice();
  let error;
  nativeGraphicsProfile=session.featureLevel==="compatibility"?"WebGPU (Compatibility)":"WebGPU";
  const renderer=await createWebGPUWorld(target,{session,onFailure:e=>{
    error=e;
    if(nativeGameFrame?.renderer.lost)reportGraphicsDeviceLost(e);
  }});
  if(!renderer)throw error??new Error("Native game renderer initialization failed");
  try {
    await loadNativeMaterialAtlas(renderer);
    return new WebGPUSceneBridge(renderer,terrainUVTransform);
  }catch(e){renderer.destroy();throw e;}
}
function attachNativeGameFrame(bridge){
  if(nativeGameFrame)throw new Error("Game renderer is already attached");
  bridge.renderer.assertIdle();
  if(!bridge.renderer.atlasReady)throw new Error("Native game atlas is not ready");
  const geometry=new WebGPUGameGeometry(bridge);
  const frame=new WebGPUGameFrame(geometry,new WebGPUGameScene(geometry),stats=>{sectionStats=stats;});
  nativeGameGeometry=geometry;nativeGameFrame=frame;
  return frame;
}
function runWebGPUGameFrame(render){
  try{const result=render();nativeGameFrame?.finish();return result;}
  catch(error){nativeGameFrame?.abort();throw error;}
}
function setGameFlat(value){nativeGameFrame.assertActive();nativeGameFrame.flat=value;}
function setGameTransparency(enabled){nativeGameFrame.assertActive();nativeGameFrame.transparent=enabled;}
function beginGameView(flat=.08){
  const vp=viewmodelCamera();
  nativeGameFrame.view(vp,flat);
  view.data.length=0;
}
