"use strict";
// Адаптер реальних виробників ігрових сіток. Геометрія, матеріали, результати Worker і видимість незалежні від рендерера.
function equalTerrainView(a,b){
  if(a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
  return true;
}
class WebGPUGameGeometry{
  constructor(bridge){
    this.bridge=bridge;this.renderer=bridge.renderer;
    this.sections=new Map();this.visibilityCache=null;this.ordinary=new WeakMap();this.cachedNative=new Set();
  }
  setWorld(world){
    if(this.bridge.world!==world){this.bridge.setWorld(world);this.sections.clear();this.visibilityCache=null;}
  }
  installTerrain(key,result,sx,sz,shadows,faceDefs){
    if(!result.prepared)result=prepareTerrainSectionGPU(result,sx,sz,shadows,faceDefs);
    const native=this.bridge.installSection(key,result);
    const s=result.section;
    // Зберігаємо метадані для наявних перевірок видимості, туману й тіней.
    const item={key,x:s.x,y:s.y,z:s.z,height:s.height,terrain:true,
      originalVertices:s.originalVertices,stats:s.stats,count:native.mesh.count};
    if(native.water)item.water={key,x:sx+4,y:result.water.y,z:sz+4,
      height:result.water.height,terrain:true,opacity:.49,count:native.water.count};
    this.sections.set(key,item);this.visibilityCache=null;return item;
  }
  clearTerrain(){this.bridge.clear();this.sections.clear();this.visibilityCache=null;}
  selectTerrain({eye,planes,fog=false,range=0,height,visible,outside,shadowVisible,opaqueVisible=null}){
    const opaqueKeys=[],water=[],shadowKeys=[];
    for(const [key,s] of this.sections){
      if(s.count&&shadowVisible?.(s))shadowKeys.push(key);
      if(s.count&&(opaqueVisible?opaqueVisible(s):(!fog||!outside(s,eye,s.height||height,range))&&visible(s,planes,height)))opaqueKeys.push(key);
      const w=s.water;
      if(w?.count&&visible(w,planes,height))water.push({key,distance:(w.x-eye[0])**2+(w.y-eye[1])**2+(w.z-eye[2])**2});
    }
    // Зберігаємо резервний вибір, якщо камера огляду не обрала жодної непрозорої секції. Вода й тіні не змінюються.
    if(opaqueVisible&&!opaqueKeys.length)for(const [key,s] of this.sections)
      if(s.count&&(s.x-eye[0])**2+(s.z-eye[2])**2<3600)opaqueKeys.push(key);
    water.sort((a,b)=>b.distance-a.distance);
    return {opaqueKeys,waterKeys:water.map(w=>w.key),shadowKeys};
  }
  selectTerrainFromView({eye,viewMatrix,fog=false,range=0,height,visible,outside,shadowVisible,makePlanes,makeOpaqueVisible}){
    // Кеш статичних секцій тільки для абсолютно однакової камери та параметрів огляду.
    const cached=this.visibilityCache;
    if(cached&&cached.fog===fog&&cached.range===range&&cached.height===height&&
        cached.makePlanes===makePlanes&&cached.makeOpaqueVisible===makeOpaqueVisible&&cached.visible===visible&&
        cached.outside===outside&&equalTerrainView(cached.viewMatrix,viewMatrix)&&equalTerrainView(cached.eye,eye)){
      const shadowKeys=[];
      // Тіні мають власний цикл оновлення, незалежний від незмінного огляду.
      if(shadowVisible)for(const [key,s] of this.sections)if(s.count&&shadowVisible(s))shadowKeys.push(key);
      return {opaqueKeys:cached.opaqueKeys,waterKeys:cached.waterKeys,shadowKeys};
    }
    const result=this.selectTerrain({eye,planes:makePlanes(viewMatrix),fog,range,height,visible,outside,shadowVisible,
      opaqueVisible:makeOpaqueVisible(viewMatrix,eye,height,range,fog)});
    // Буфери ключа перевикористовуються, навіть коли камера рухається щокадру.
    const dest=cached&&cached.viewMatrix.length===viewMatrix.length&&cached.eye.length===eye.length
      ?cached:{viewMatrix:new Float64Array(viewMatrix.length),eye:new Float64Array(eye.length)};
    dest.viewMatrix.set(viewMatrix);dest.eye.set(eye);
    dest.fog=fog;dest.range=range;dest.height=height;
    dest.makePlanes=makePlanes;dest.makeOpaqueVisible=makeOpaqueVisible;
    dest.visible=visible;dest.outside=outside;
    // Списки ключів споживаються лише для читання протягом кадру.
    dest.opaqueKeys=result.opaqueKeys;dest.waterKeys=result.waterKeys;this.visibilityCache=dest;
    return result;
  }
  // Викликаємо на кінцевій межі завантаження після всіх декораторів геометрії. Захоплюємо дані до їх очищення виробником.
  capture(mesh,{runs=[],record=()=>null,withUV=false}={}){
    const tail=mesh.data,n=runs.reduce((sum,r)=>sum+(r.data??r.vertices).length,tail.length);
    if(n%27)throw new TypeError("Incomplete game mesh triangle");
    let entry=this.ordinary.get(mesh);
    if(!entry){entry={data:null,uv:null,version:0,uploaded:0,native:null,stream:null,streamFrame:-1,streamVersion:-1};this.ordinary.set(mesh,entry);}
    const cap=need=>2**Math.ceil(Math.log2(Math.max(32,need)));
    // Великий одноразовий кадр не повинен залишати мегабайти CPU-буферів
    // на весь матч. Даємо 180 малим кадрам поспіль підтвердити новий попит.
    const trim=(storage,need,key)=>{
      if(mesh.persistent||!storage||storage.byteLength<256*1024||need*4>storage.length){
        entry[key]=0;return false;
      }
      if((entry[key]=(entry[key]??0)+1)<180)return false;
      entry[key]=0;return true;
    };
    if(!entry.data||entry.data.length<n||trim(entry.data,n,"smallData")){
      entry.data=new Float32Array(cap(n));entry.smallData=0;
    }
    copyBattleVertexRuns(entry.data,runs,tail);
    let uv=withUV?packBattleUVRuns(runs,tail,n,record,entry.uv):null;
    if(uv&&entry.uv!==uv){entry.uv=uv;entry.smallUV=0;}
    if(trim(entry.uv,uv?n/3:0,"smallUV")){
      // Копіюємо тільки актуальний діапазон, а не весь старий резерв.
      entry.uv=uv?new Float32Array(uv.subarray(0,cap(n/3))):null;
      uv=entry.uv;
    }
    entry.count=n/9;entry.hasUV=!!uv;entry.version++;
    mesh.count=entry.count;
    return entry;
  }
  spec(entry){return {data:entry.data.subarray(0,entry.count*9),localUV:entry.hasUV?entry.uv.subarray(0,entry.count*3):null};}
  // Кешуємо довгоживучі сітки до відкриття кадру; тимчасові буфери окремі за ревізією, щоб наступне завантаження не перезаписало попередній прохід.
  sync(mesh){
    const entry=this.ordinary.get(mesh);
    if(!entry||!entry.count)return null;
    this.renderer.assertIdle();
    if(entry.uploaded!==entry.version){
      if(entry.native)entry.native=this.renderer.updateMesh(entry.native,this.spec(entry));
      else {entry.native=this.renderer.uploadMesh(this.spec(entry));this.cachedNative.add(entry.native);}
      entry.uploaded=entry.version;
    }
    return entry.native;
  }
  resolve(mesh){
    const entry=this.ordinary.get(mesh);
    if(!entry?.count||!mesh.count)return null;
    const r=this.renderer;
    if(entry.uploaded===entry.version&&entry.native){
      entry.nativeUsedFrame=r.frameSerial;
      return entry.native;
    }
    if(mesh.persistent&&entry.nativeUsedFrame!==r.frameSerial){
      if(entry.native)r.replaceFramePersistentMesh(entry.native,this.spec(entry));
      else {
        entry.native=r.createFramePersistentMesh(this.spec(entry));
        this.cachedNative.add(entry.native);
      }
      entry.uploaded=entry.version;entry.nativeUsedFrame=r.frameSerial;
      return entry.native;
    }
    if(entry.streamFrame===r.frameSerial&&entry.streamVersion===entry.version)return entry.stream;
    entry.stream=r.streamMesh(this.spec(entry));
    entry.streamFrame=r.frameSerial;entry.streamVersion=entry.version;
    return entry.stream;
  }
  // Сітки кадру не є каталогом ресурсів; їх CPU-копії також звільняємо
  // при виході з бою. Статичні GLB та довгоживучі GPU-сітки не зачіпаємо.
  releaseTransient(mesh){
    this.renderer.assertIdle();
    if(mesh.persistent)throw new Error("Expected transient mesh");
    const entry=this.ordinary.get(mesh);
    if(entry?.native){this.renderer.destroyMesh(entry.native);this.cachedNative.delete(entry.native);}
    this.ordinary.delete(mesh);
    mesh.count=0;
  }
  clear(){
    this.renderer.assertIdle();this.clearTerrain();
    for(const mesh of this.cachedNative)this.renderer.destroyMesh(mesh);
    this.cachedNative.clear();this.ordinary=new WeakMap();
  }
}
