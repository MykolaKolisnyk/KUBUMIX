"use strict";
// Керує всім ігровим кадром, зокрема проходом першої особи. Ефекти мають явний стан рендеру й не потребують прямого доступу до GPU.
class WebGPUGameFrame {
  constructor(geometry, sceneSource, onTerrainStats=()=>{}) {
    this.geometry=geometry;this.bridge=geometry.bridge;this.renderer=geometry.renderer;
    this.onTerrainStats=onTerrainStats;this.sceneSource=sceneSource;this.frame=null;this.scene=null;
    this.flat=0;this.transparent=false;this.firstPerson=false;
    this.shadowCache=null;this.pendingShadow=null;
  }
  refreshShadow(shadow) {
    const q=this.shadowCache,c=shadow?.cache;
    if(!shadow||!c||!q||!this.renderer.shadowReady)return !!shadow;
    return q.size!==shadow.size||q.distance!==c.distance||q.whole!==c.whole||q.sun.some((v,i)=>v!==c.sun[i])||
      shadowRefreshNeeded(q,c.eye,c.now,c.revision,c.world,c.quality,c.level);
  }
  begin(frame,dynamicMesh) {
    if(this.frame)throw new Error("Previous game frame was not submitted");
    const r=this.renderer;
    try {
      r.beginFrame({peripheralMotionBlur:frame.peripheralMotionBlur});
      this.frame=frame;this.scene={...frame.scene,shadowOn:frame.shadow?1:0};
      this.flat=0;this.transparent=false;this.firstPerson=false;
      // Використовуємо той самий потік геометрії персонажа для тіней і світу.
      this.pendingShadow=null;
      if(!frame.shadow)this.shadowCache=null;
      if(frame.shadow){
        if(frame.shadow.refresh??this.refreshShadow(frame.shadow)){
          this.pendingShadow=frame.shadow.cache?{...frame.shadow.cache,size:frame.shadow.size,
            light:frame.shadow.light,active:true,updatedAt:frame.shadow.cache.now}:null;
          r.beginTerrainShadow(frame.shadow.light,frame.shadow.size);
          this.bridge.drawShadows(frame.shadow.keys);
        }
        // Рухомі силуети не залежать від частоти оновлення статичного шару.
        r.beginActorShadow(frame.shadow.light,frame.shadow.size);
        const native=this.geometry.resolve(dynamicMesh);
        if(native?.count)for(const [first,count] of battleShadowRanges(native.count,dynamicMesh.noShadowStart??0,dynamicMesh.noShadowEnd??0))
          r.drawShadow(native,{first,count});
      }
      r.beginWorld({clearColor:[...frame.scene.fog,1]});
      if(frame.sky)r.environment.drawSky({...this.scene,...frame.sky.scene},frame.sky.clouds,frame.sky.offsets);
    }catch(e){this.abort();throw e;}
  }
  assertActive(){if(!this.frame)throw new Error("No active game frame");}
  uniforms(mesh){
    return {...this.scene,flat:this.flat,opacity:mesh.opacity??1,
      shadowOn:this.flat>=.9||this.firstPerson?0:this.scene.shadowOn};
  }
  draw(mesh){
    this.assertActive();
    if(mesh.terrain){
      const entry=this.bridge.sections.get(mesh.key);
      const water=mesh.opacity!==undefined,native=water?entry?.water:entry?.mesh;
      if(native?.count)this.renderer.drawMesh(native,this.uniforms(mesh),{transparent:water||this.transparent,cull:water?"none":"back"});
      return;
    }
    const native=this.geometry.resolve(mesh);
    // Тінь локального або прихованого бійця не робить його видимим у першій особі.
    const count = mesh.shadowOnlyStart ?? native?.count ?? 0;
    if(native?.count && count>0)this.renderer.drawMesh(native,this.uniforms(mesh),{transparent:this.transparent,cull:"none",count});
  }
  drawTerrain(){
    this.assertActive();
    const keys=this.frame.opaqueKeys;
    const drawnVertices=this.bridge.drawOpaque(keys,this.scene);
    this.onTerrainStats({drawn:keys.length,total:this.geometry.sections.size,drawnVertices});
  }
  drawWater(){
    this.assertActive();
    this.bridge.drawWater(this.frame.waterKeys,this.scene);
  }
  drawSnow(){
    this.assertActive();
    const snow=this.frame.snow;
    if(snow)this.renderer.environment.drawSnow(snow.data,{...this.scene,...snow.scene});
  }
  decal(data,texture,opacity=1){
    this.assertActive();
    if(data.length&&texture){
      const env=this.renderer.environment,mesh=env.streamDecal(data);
      if(mesh.count)env.drawDecal(mesh,texture,{...this.scene,opacity});
    }
  }
  view(vp,flat=.08){
    this.assertActive();
    if(this.firstPerson)throw new Error("First-person pass opened more than once");
    this.renderer.beginWorld({loadColor:true,loadDepth:false});
    this.scene={...this.scene,...(this.frame.viewLighting??{}),vp,eye:[0,0,0],contacts:[],wakes:[],shadowOn:0,fogEnabled:0,nightAtmosphere:0};
    this.firstPerson=true;this.flat=flat;this.transparent=false;
  }
  finish(){
    if(!this.frame)return;
    try {this.renderer.endFrame();if(this.pendingShadow)this.shadowCache=this.pendingShadow;return this.renderer.frameStats;}
    catch(e){this.abort();throw e;}
    finally{this.frame=this.scene=this.pendingShadow=null;}
  }
  abort(){
    try{if(this.renderer.encoder)this.renderer.abortFrame();}
    finally{this.frame=this.scene=this.pendingShadow=null;this.shadowCache=null;this.flat=0;this.transparent=this.firstPerson=false;}
  }
}
