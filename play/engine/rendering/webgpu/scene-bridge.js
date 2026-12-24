"use strict";
// Адаптер нативних ресурсів приймає готовий результат підготовки світу. Завантаженими буферами GPU володіє тільки рендерер.
class WebGPUSceneBridge {
  constructor(renderer, materialTransform=()=>null) {
    this.renderer=renderer;
    this.materialTransform=materialTransform;
    this.sections=new Map();
    this.world=null;
    this.vertexScratch=null;
    this.uvScratch=null;
  }
  setWorld(world) {
    this.renderer.assertIdle();
    if(this.world!==world){this.clear();this.world=world;}
  }
  terrainSpec(mesh,shadow=null) {
    const {materialIds,localUV}=terrainMaterialStreams(mesh.materialIds,this.materialTransform);
    return {data:mesh.data,materialIds,localUV,shadow};
  }
  // Результати Worker уже містять об'єднані грані Greedy Meshing, AO, матеріали, воду та координати тіней. Немає другого проходу побудови сітки чи збереженої копії CPU.
  installSection(key,result) {
    const r=this.renderer;
    r.assertIdle();
    if(!result?.prepared)throw new TypeError("Expected prepared terrain section");
    const opaque=this.terrainSpec(result.section,result.shadow);
    const water=result.water?.data.length?this.terrainSpec(result.water):null;
    // Перевіряємо обидва формати перед змінами ресурсів GPU.
    r.meshData(opaque);
    if(water)r.meshData(water);
    const old=this.sections.get(key);
    let mesh=old?.mesh??null, waterMesh=old?.water??null;
    try {
      mesh=mesh?r.updateMesh(mesh,opaque):r.uploadMesh(opaque);
      if(water)waterMesh=waterMesh?r.updateMesh(waterMesh,water):r.uploadMesh(water);
      else if(waterMesh){r.destroyMesh(waterMesh);waterMesh=null;}
      const entry={mesh,water:waterMesh,x:result.section.x,y:result.section.y,z:result.section.z};
      this.sections.set(key,entry);
      return entry;
    } catch(error) {
      // Частково завантажену секцію небезпечно малювати.
      if(mesh)r.destroyMesh(mesh);
      if(waterMesh)r.destroyMesh(waterMesh);
      this.sections.delete(key);
      throw error;
    }
  }
  removeSection(key) {
    this.renderer.assertIdle();
    const section=this.sections.get(key);
    if(!section)return false;
    this.renderer.destroyMesh(section.mesh);
    if(section.water)this.renderer.destroyMesh(section.water);
    this.sections.delete(key);
    return true;
  }
  clear() {
    this.renderer.assertIdle();
    for(const key of this.sections.keys())this.removeSection(key);
  }
  // Спільний обхід видимості передає ключі в наявному порядку.
  drawOpaque(keys,scene) {
    const meshes=[];let drawnVertices=0;
    for(const key of keys){const entry=this.sections.get(key);if(entry?.mesh.count){meshes.push(entry.mesh);drawnVertices+=entry.mesh.count;}}
    this.renderer.drawTerrainBatch(meshes,scene);
    return drawnVertices;
  }
  drawShadows(keys) {
    for(const key of keys){const mesh=this.sections.get(key)?.mesh;if(mesh?.count)this.renderer.drawShadow(mesh);}
  }
  // Виклик передає ключі води в порядку від дальніх до близьких.
  drawWater(keys,scene) {
    const meshes=[];
    for(const key of keys){const water=this.sections.get(key)?.water;if(water?.count)meshes.push(water);}
    this.renderer.drawTerrainBatch(meshes,{...scene,opacity:.49,shadowOn:0},{transparent:true,cull:"none"});
  }
  // Споживаємо динамічну геометрію до повторного використання масивів CPU. Кожен виклик має окремий слот нативного буфера кадру.
  streamRuns(runs,tail,record) {
    const floats=runs.reduce((n,run)=>n+(run.data??run.vertices).length,tail.length);
    if(floats%27)throw new TypeError("Incomplete dynamic triangles");
    if(!floats)return null;
    if(!this.vertexScratch||this.vertexScratch.length<floats)
      this.vertexScratch=new Float32Array(2**Math.ceil(Math.log2(Math.max(8192,floats))));
    copyBattleVertexRuns(this.vertexScratch,runs,tail);
    const uv=packBattleUVRuns(runs,tail,floats,record,this.uvScratch);
    if(uv)this.uvScratch=uv;
    return this.renderer.streamMesh({data:this.vertexScratch.subarray(0,floats),localUV:uv?.subarray(0,floats/3)??null});
  }
}
