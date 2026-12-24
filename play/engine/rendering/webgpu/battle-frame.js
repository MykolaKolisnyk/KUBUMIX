"use strict";
// Упорядковані нативні проходи бою. API рендеру споживає готову геометрію; симуляція, видимість, пози та володіння ресурсами залишаються зовні.
class WebGPUBattleFrame {
  constructor(bridge){this.bridge=bridge;this.renderer=bridge.renderer;}
  mesh(item){
    if(!item)return null;
    if(item.mesh)return item.mesh;
    if(item.runs)return this.bridge.streamRuns(item.runs,item.tail??[],item.record??(()=>null));
    if(item.data instanceof Float32Array)
      return item.data.length?this.renderer.streamMesh({data:item.data,localUV:item.localUV??null}):null;
    throw new TypeError("Expected prepared battle geometry");
  }
  draw(items,scene,settings={},transparent=false){
    for(const item of items??[]){
      const mesh=this.mesh(item);
      if(mesh?.count)this.renderer.drawMesh(mesh,{...scene,...item.scene,...settings,...(item.opacity!==undefined?{opacity:item.opacity}:{})},
        {transparent,cull:item.cull??"none"});
    }
  }
  render(frame){
    const r=this.renderer,bridge=this.bridge,env=r.environment;
    r.beginFrame();
    try{
      const dynamic=this.mesh(frame.dynamic);
      const scene={...frame.scene,shadowOn:frame.scene?.shadowOn??(frame.shadow?1:0)};
      if(frame.shadow){
        r.beginTerrainShadow(frame.shadow.light,frame.shadow.size);
        bridge.drawShadows(frame.shadow.keys??frame.opaqueKeys??[]);
        for(const mesh of frame.shadow.meshes??[])if(mesh.count)r.drawShadow(mesh);
        r.beginActorShadow(frame.shadow.light,frame.shadow.size);
        if(dynamic)for(const [first,count] of battleShadowRanges(dynamic.count,frame.dynamic.noShadowStart??0,frame.dynamic.noShadowEnd??0))
          r.drawShadow(dynamic,{first,count});
      }
      r.beginWorld({clearColor:frame.clearColor??[.74,.86,.95,1]});
      if(frame.sky)env.drawSky({...scene,...frame.sky.scene},frame.sky.clouds??null,frame.sky.offsets??[]);
      bridge.drawOpaque(frame.opaqueKeys??[],scene);
      this.draw(frame.opaque,scene);
      const visibleVertices=frame.dynamic?.shadowOnlyStart??dynamic?.count??0;
      if(dynamic?.count&&visibleVertices>0)r.drawMesh(dynamic,{...scene,...frame.dynamic.scene},{cull:"none",count:visibleVertices});
      for(const decal of frame.decals??[]){
        const mesh=decal.mesh??env.streamDecal(decal.data);
        if(mesh.count)env.drawDecal(mesh,decal.texture,{...scene,...decal.scene});
      }
      this.draw(frame.breakMarkers,scene,{flat:1,shadowOn:0});
      bridge.drawWater(frame.waterKeys??[],scene);
      this.draw(frame.supplyBeams,scene,{flat:1,shadowOn:0},true);
      this.draw(frame.abilities,scene,{flat:1,shadowOn:0},true);
      this.draw(frame.mineGhost,scene,{flat:1,shadowOn:0});
      this.draw(frame.tracers,scene,{flat:1,shadowOn:0},true);
      if(frame.snow)env.drawSnow(frame.snow.data,{...scene,...frame.snow.scene});
      this.draw(frame.shields,scene,{shadowOn:0},true);
      this.draw(frame.lootOutlines,scene,{shadowOn:0},true);
      // Перша особа малюється поверх того самого кольорового буфера з незалежною камерою й глибиною, без контактних тіней світу та підводного освітлення.
      const first=this.mesh(frame.firstPerson);
      if(first?.count){
        const view=frame.firstPerson;
        if(!view.vp||view.vp.length!==16)throw new TypeError("Expected viewmodel camera");
        r.beginWorld({loadColor:true,loadDepth:false});
        r.drawMesh(first,{...scene,...(frame.viewLighting??{}),...view.scene,vp:view.vp,eye:[0,0,0],flat:view.flat??.08,
          shadowOn:0,contacts:[],wakes:[],fogEnabled:0,opacity:1},{cull:"none"});
      }
      r.endFrame();
      return r.frameStats;
    }catch(error){if(r.encoder)r.abortFrame();throw error;}
  }
}
