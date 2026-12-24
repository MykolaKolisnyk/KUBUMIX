// Event Sheet ігрових сіток: світ, динамічні моделі, руки та порядок ефектів.

'use strict';

const terrain = mesh(),
  dynamic = mesh(),
  view = mesh();
let terrainRevision = 0;
// Динамічна геометрія кадру: звичайні JS-діапазони чергуються з
// готовими Float32-позами. До GPU вони підуть одним буфером, у тому самому
// порядку, без копіювання готових поз у проміжний JS-масив.
const dynamicRuns = [], dynamicPool = [];
let dynamicRunFloats = 0, dynamicRunsActive = false;
function recycleDynamicRun(data) {
  if (typeof clearDynamicUV === 'function') clearDynamicUV(data, true);
  data.length = 0;
  if (dynamicPool.length < 16) dynamicPool.push(data);
}
function resetDynamicRuns() {
  for (const r of dynamicRuns) if (r.data) recycleDynamicRun(r.data);
  dynamicRuns.length = 0;
  dynamicRunFloats = 0;
  dynamicRunsActive = false;
}
// Завершення матчу: не переносимо резерв великої сцени в меню.
function releaseBattleMeshScratch(){
  resetDynamicRuns();
  for(const data of dynamicPool)localRecords.delete(data);
  dynamicPool.length=0;
  for(const transient of [dynamic,view]){
    localRecords.delete(transient.data);
    transient.data=[];
    transient.count=0;
    nativeGameGeometry?.releaseTransient(transient);
  }
  dynamic.appendShadowOnly=null;
  view.visibleThisFrame=false;
}
function beginDynamicRuns() {
  resetDynamicRuns();
  // Після перерваного кадру не лишаємо старі вершини або UV.
  if (typeof clearDynamicUV === 'function') clearDynamicUV(dynamic.data);
  dynamic.data.length = 0;
  dynamicRunsActive = true;
}
function dynamicVertexCount() {
  return (dynamicRunFloats + dynamic.data.length) / 9;
}
function queueDynamicPose(cached, dx, dy, dz) {
  if (!dynamicRunsActive) return false;
  const data = dynamic.data;
  if (data.length) {
    dynamicRuns.push({ data });
    dynamicRunFloats += data.length;
    dynamic.data = dynamicPool.pop() || [];
  }
  dynamicRuns.push({
    vertices: cached.vertices, uv: cfg.textures === false ? null : cached.uv,
    dx, dy, dz
  });
  dynamicRunFloats += cached.vertices.length;
  return true;
}
// Рендерер підключено до першого завантаження ігрової сітки.
let nativeGameGeometry = null;
function uploadNativeGameMesh(m) {
  if (m === terrain) throw new Error("Use native section installation for terrain");
  const runs = m === dynamic ? dynamicRuns : [];
  nativeGameGeometry.capture(m, {
    runs, withUV: m === dynamic || m === view,
    record: data => localRecords.get(data)
  });
  if (m === dynamic) resetDynamicRuns();
  if (m === dynamic || m === view) clearDynamicUV(m.data);
  m.data.length = 0;
}
function upload(m) {
  // Усі обгортки upload додають видимі об'єкти (падаючі блоки,
  // предмети, гранати й уламки) до базового upload. Тільки тепер
  // завершуємо видиму частину; приховані актори йдуть останніми.
  if (m === dynamic && m.appendShadowOnly) {
    const append = m.appendShadowOnly;
    m.appendShadowOnly = null;
    append();
  }
  if(!nativeGameGeometry)throw new Error("Game graphics not ready");
  uploadNativeGameMesh(m);
}
function draw(m) {
  if(m===view)view.visibleThisFrame=true;
  return m===terrain?nativeGameFrame.drawTerrain():nativeGameFrame.draw(m);
}
