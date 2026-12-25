"use strict";
// Нативний рендерер WebGPU. Апаратну перевірку всіх графічних проходів і візуальної відповідності потрібно виконувати окремо.
// Обмежена група незалежних задач WebGPU; порядок результатів відповідає порядку описів.
async function settleGraphicsTasks(tasks) {
  const results = await Promise.allSettled(tasks.map(task => Promise.resolve().then(task)));
  const failure = results.find(result => result.status === "rejected");
  if (failure) throw failure.reason;
  return results.map(result => result.value);
}
async function createWebGPUWorld(canvas, options = {}) {
  const gpu = options.gpu ?? globalThis.navigator?.gpu;
  if (!gpu && !options.session) return null;
  let device, renderer;
  const ownsDevice=!options.session;
  try {
    if(options.session)device=options.session.device;
    else {
      const adapter = await gpu.requestAdapter();
      if (!adapter) return null;
      device = await adapter.requestDevice();
    }
    const base = options.shaderBase ?? "engine/rendering/webgpu/";
    const readSource = options.readSource ?? (async name => {
      const response = await fetch(base + name + (typeof GAME_BUILD_VERSION !== "undefined" ? "?v=" + GAME_BUILD_VERSION : ""));
      if (!response.ok) throw new Error("Shader unavailable: " + name);
      return response.text();
    });
    // Незалежні шейдери завантажуємо одночасно. Чекаємо завершення всіх задач
    // навіть при помилці, щоб не знищити пристрій під час компіляції іншої задачі.
    const modules = Object.fromEntries(await settleGraphicsTasks(
      ["world", "shadow", "mipmap", "environment", "peripheral-motion"].map(name => async () => {
        const module = device.createShaderModule({label:name, code:await readSource(name + "-shader.wgsl")});
        if (module.getCompilationInfo) {
          const info = await module.getCompilationInfo();
          const errors = info.messages.filter(message => message.type === "error");
          if (errors.length) throw new Error(name + ": " + errors.map(message => message.message).join("; "));
        }
        return [name, module];
      })
    ));
    renderer = new WebGPUWorldRenderer(device, canvas, options.format ?? options.session?.format ?? gpu.getPreferredCanvasFormat(), options.onFailure, ownsDevice);
    await renderer.initialize(modules);
    return renderer;
  } catch (error) {
    if (renderer) renderer.destroy(); else if(ownsDevice)device?.destroy();
    options.onFailure?.(error);
    return null;
  }
}
class WebGPUWorldRenderer {
  constructor(device, canvas, format, onFailure, ownsDevice=true) {
    this.device = device; this.canvas = canvas; this.format = format;
    this.onFailure = onFailure; this.ownsDevice=ownsDevice;
    this.meshes = new Set(); this.pipelines = new Map();
    this.streamMeshes=[]; this.streamUsed=0; this.frameSerial=0;
    this.peakStreamMeshCount=0;this.meshTrimFrameCount=0;
    // Кеш команд належить лише поточному render pass.
    this.cachedPassPipeline=null;this.cachedPassBindGroups=[];this.cachedPassBindOffsets=[];this.cachedPassVertexBuffers=[];
    this.destroyed = false; this.lost = false; this.shadowReady = false; this.terrainShadowReady = false; this.atlasReady = false;
  }
  async initialize(modules) {
    const d = this.device;
    this.sceneLayout = d.createBindGroupLayout({entries:[
      {binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform",hasDynamicOffset:true,minBindingSize:WEBGPU_SCENE_BYTES}}
    ]});
    this.textureLayout = d.createBindGroupLayout({entries:[
      {binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{viewDimension:"2d-array",sampleType:"float"}},
      {binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},
      {binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{viewDimension:"2d",sampleType:"float"}},
      {binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},
      {binding:4,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},
      {binding:5,visibility:GPUShaderStage.FRAGMENT,texture:{viewDimension:"2d",sampleType:"float"}},
      {binding:6,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}
    ]});
    this.uniforms=new WebGPUFrameUniforms(d,this.sceneLayout,WEBGPU_SCENE_BYTES,(scratch,scene)=>packWebGPUScene(scene,scratch));
    const layout = d.createPipelineLayout({bindGroupLayouts:[this.sceneLayout,this.textureLayout]});
    const vertices = {arrayStride:36,attributes:[0,1,2].map(i=>({shaderLocation:i,offset:i*12,format:"float32x3"}))};
    const material = {arrayStride:4,attributes:[{shaderLocation:3,offset:0,format:"float32"}]};
    const modelUV = {arrayStride:12,attributes:[{shaderLocation:4,offset:0,format:"float32x3"}]};
    const terrainUV = {arrayStride:24,attributes:[{shaderLocation:4,offset:0,format:"float32x3"},{shaderLocation:5,offset:12,format:"float32x3"}]};
    const kinds = {mesh:[vertices],model:[vertices,modelUV],terrain:[vertices,material],terrainUV:[vertices,material,terrainUV]};
    const alphaBlend = {srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"};
    // Компілюємо всі підтримані формати до підключення нативного контексту полотна.
    const worldPipelines = [];
    for (const [kind,buffers] of Object.entries(kinds)) {
      for (const cullMode of ["none","back"]) for (const transparent of [false,true]) {
        const target = {format:this.format};
        if (transparent) target.blend = {color:alphaBlend,alpha:alphaBlend};
        const label = kind + "/" + cullMode + "/" + transparent;
        worldPipelines.push(async () => [label, await d.createRenderPipelineAsync({
          label,layout,
          vertex:{module:modules.world,entryPoint:kind+"Vertex",buffers},
          fragment:{module:modules.world,entryPoint:"worldFragment",targets:[target]},
          primitive:{topology:"triangle-list",frontFace:"ccw",cullMode},
          depthStencil:{format:"depth24plus",depthWriteEnabled:!transparent,depthCompare:"less"}
        })]);
      }
    }
    // Чотири одночасні компіляції замість 16 послідовних очікувань.
    // Не запускаємо всі конвеєри одразу, щоб обмежити навантаження слабких пристроїв.
    for (let i=0; i<worldPipelines.length; i+=4) {
      for (const [label,pipeline] of await settleGraphicsTasks(worldPipelines.slice(i,i+4)))
        this.pipelines.set(label,pipeline);
    }
    this.shadowLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"uniform",minBindingSize:64}}]});
    const shadowLayout=d.createPipelineLayout({bindGroupLayouts:[this.shadowLayout]});
    for (const stride of [12,36]) {
      const p=await d.createRenderPipelineAsync({layout:shadowLayout,
        vertex:{module:modules.shadow,entryPoint:"shadowVertex",buffers:[{arrayStride:stride,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]}]},
        fragment:{module:modules.shadow,entryPoint:"shadowFragment",targets:[{format:"rgba8unorm"}]},
        primitive:{topology:"triangle-list",cullMode:"none"},
        depthStencil:{format:"depth24plus",depthWriteEnabled:true,depthCompare:"less"}
      });
      this.pipelines.set("shadow/"+stride,p);
    }
    this.mipmapPipeline=await d.createRenderPipelineAsync({layout:"auto",
      vertex:{module:modules.mipmap,entryPoint:"mipVertex"},
      fragment:{module:modules.mipmap,entryPoint:"mipFragment",targets:[{format:"rgba8unorm"}]},
      primitive:{topology:"triangle-list"}
    });
    this.peripheralMotionPipeline=await d.createRenderPipelineAsync({label:"peripheral-motion",layout:"auto",
      vertex:{module:modules["peripheral-motion"],entryPoint:"peripheralVertex"},
      fragment:{module:modules["peripheral-motion"],entryPoint:"peripheralFragment",targets:[{format:this.format}]},
      primitive:{topology:"triangle-list"}
    });
    this.peripheralMotionSampler=d.createSampler({minFilter:"linear",magFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"});
    this.peripheralMotionUniform=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    this.surfaceSampler=d.createSampler({minFilter:"linear",magFilter:"nearest",mipmapFilter:"linear",addressModeU:"repeat",addressModeV:"repeat"});
    // Анізотропна фільтрація зберігає чіткість похилих і віддалених блоків.
    this.detailSamplers=[this.surfaceSampler,...[8,16].map(maxAnisotropy=>d.createSampler({
      minFilter:"linear",magFilter:"linear",mipmapFilter:"linear",addressModeU:"repeat",addressModeV:"repeat",maxAnisotropy
    }))];
    // Модель має власну UV-розгортку: не переносимо протилежний край
    // текстури на рукав, обличчя чи іншу грань після зменшення міп-рівня.
    this.modelSampler=d.createSampler({minFilter:"linear",magFilter:"nearest",mipmapFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"});
    this.modelDetailSamplers=[this.modelSampler,...[8,16].map(maxAnisotropy=>d.createSampler({
      minFilter:"linear",magFilter:"linear",mipmapFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge",maxAnisotropy
    }))];
    this.mipmapSampler=d.createSampler({minFilter:"linear",magFilter:"linear"});
    this.shadowBuffer=d.createBuffer({size:64,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    this.shadowGroup=d.createBindGroup({layout:this.shadowLayout,entries:[{binding:0,resource:{buffer:this.shadowBuffer}}]});
    this.atlasTexture=d.createTexture({size:[1,1,32],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
    d.queue.writeTexture({texture:this.atlasTexture},new Uint8Array(32*4).fill(255),{bytesPerRow:4,rowsPerImage:1},[1,1,32]);
    this.atlasSide=1; this.authoredMaterialLayers=0;
    this.shadowTexture=this.emptyShadowTexture();
    this.actorShadowTexture=this.emptyShadowTexture();
    this.shadowSize=1;
    this.refreshTextures();
    this.environment=new WebGPUEnvironmentPasses(this);
    await this.environment.initialize(modules.environment);
    this.context=this.canvas.getContext("webgpu");
    if(!this.context) throw new Error("WebGPU canvas unavailable");
    this.context.configure({device:d,format:this.format,alphaMode:"opaque"});
    d.lost?.then(info=>{if(!this.destroyed){this.lost=true;this.onFailure?.(new Error(info.message||"GPU device lost"));}});
  }
  refreshTextures() {
    this.textureGroups=this.createTextureGroups();
    this.textureGroup=this.textureGroups[0];
  }
  createTextureGroups(atlas=this.atlasTexture, terrain=this.shadowTexture, actors=this.actorShadowTexture) {
    // Три режими якості використовують ті самі представлення текстур.
    const atlasView=atlas.createView({dimension:"2d-array"}),shadowView=terrain.createView(),
      actorShadowView=actors.createView();
    return this.detailSamplers.map((sampler,index)=>this.createTextureGroup(atlasView,shadowView,actorShadowView,sampler,this.modelDetailSamplers[index]));
  }
  textureGroupFor(quality=2) {return this.textureGroups[quality>=1.5?2:quality>=1?1:0];}
  createTextureGroup(atlasView,shadowView,actorShadowView,detailSampler,modelDetailSampler) {
    return this.device.createBindGroup({layout:this.textureLayout,entries:[
      {binding:0,resource:atlasView},
      {binding:1,resource:this.surfaceSampler},
      {binding:2,resource:shadowView},
      {binding:3,resource:this.modelSampler},
      {binding:4,resource:detailSampler},
      {binding:5,resource:actorShadowView},
      {binding:6,resource:modelDetailSampler}
    ]});
  }
  assertIdle() {if(this.destroyed || this.lost || this.encoder) throw new Error("Renderer unavailable or a frame is open");}
  assertFrame() {if(!this.encoder || this.destroyed || this.lost) throw new Error("No active frame");}
  uploadAtlas(side,layers) {
    this.assertIdle();
    if(!Number.isInteger(side)||side<1||side>this.device.limits.maxTextureDimension2D||layers.length!==32||
       layers.some(p=>!(p instanceof Uint8Array)||p.byteLength!==side*side*4)) throw new RangeError("Invalid atlas");
    this.uploadAtlasReader(side,i=>layers[i]);
  }
  uploadAtlasImage(source,makeCanvas=()=>document.createElement("canvas"),authorTextures=[]) {
    this.assertIdle();
    const reader=createMaterialAtlasReader(source,makeCanvas);
    if(authorTextures.length!==0&&authorTextures.length!==6)throw new RangeError("Incomplete authored material library");
    if(!authorTextures.length){this.uploadAtlasReader(reader.side,reader.read);return;}
    const canvas=makeCanvas();canvas.width=canvas.height=reader.side;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    if(!ctx)throw new Error("Authored material canvas unavailable");
    this.uploadAtlasReader(reader.side,i=>{
      if(i<32)return reader.read(i);
      ctx.clearRect(0,0,reader.side,reader.side);
      ctx.drawImage(authorTextures[i-32],0,0,reader.side,reader.side);
      return new Uint8Array(ctx.getImageData(0,0,reader.side,reader.side).data.buffer);
    },32+authorTextures.length);
  }
  // Читаємо по одному шару, не зберігаємо другу повну копію атласу на CPU.
  uploadAtlasReader(side,read,layerCount=32) {
    this.assertIdle();
    if(!Number.isInteger(side)||side<1||side>this.device.limits.maxTextureDimension2D||
      ![32,38].includes(layerCount)||layerCount>(this.device.limits.maxTextureArrayLayers??256))
      throw new RangeError("Invalid atlas");
    const d=this.device, mipLevelCount=1+Math.floor(Math.log2(side));
    const texture=d.createTexture({size:[side,side,layerCount],mipLevelCount,format:"rgba8unorm",
      usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
    let group;
    try {
      for(let layer=0;layer<layerCount;layer++){
        const pixels=read(layer);
        if(!(pixels instanceof Uint8Array)||pixels.byteLength!==side*side*4)throw new RangeError("Invalid atlas layer");
        d.queue.writeTexture({texture,origin:[0,0,layer]},pixels,{bytesPerRow:side*4,rowsPerImage:side},[side,side,1]);
      }
      this.generateMips(texture,layerCount,mipLevelCount);
      group=this.createTextureGroups(texture);
    }catch(error){texture.destroy();throw error;}
    this.atlasTexture.destroy();this.atlasTexture=texture;this.atlasSide=side;this.authoredMaterialLayers=layerCount-32;this.atlasReady=true;this.textureGroups=group;this.textureGroup=group[0];
  }
  // Спільна побудова міп-рівнів для масивного атласу й звичайних текстур міток.
  generateMips(texture,layers,mipLevelCount) {
    if(mipLevelCount<=1)return;
    const d=this.device,encoder=d.createCommandEncoder();
    const layout=this.mipmapPipeline.getBindGroupLayout(0);
    for(let layer=0;layer<layers;layer++){
      const view=level=>texture.createView({dimension:"2d",baseArrayLayer:layer,arrayLayerCount:1,baseMipLevel:level,mipLevelCount:1});
      let previous=view(0);
      for(let mip=1;mip<mipLevelCount;mip++){
        const next=view(mip);
        const group=d.createBindGroup({layout,entries:[{binding:0,resource:previous},{binding:1,resource:this.mipmapSampler}]});
        const pass=encoder.beginRenderPass({colorAttachments:[{view:next,loadOp:"clear",storeOp:"store",clearValue:[0,0,0,1]}]});
        pass.setPipeline(this.mipmapPipeline);pass.setBindGroup(0,group);pass.draw(3);pass.end();
        previous=next;
      }
    }
    d.queue.submit([encoder.finish()]);
  }
  meshData({data,materialIds=null,localUV=null,shadow=null}) {
    if(!(data instanceof Float32Array)||data.length%27) throw new TypeError("Invalid mesh vertices");
    const count=data.length/9;
    const valid=(value,length)=>value instanceof Float32Array && value.length===length;
    if(materialIds&&!valid(materialIds,count)) throw new TypeError("Invalid material buffer");
    if(localUV&&!valid(localUV,count*(materialIds?6:3))) throw new TypeError("Invalid UV buffer");
    if(shadow&&(!(shadow instanceof Float32Array)||shadow.length%9)) throw new TypeError("Invalid shadow buffer");
    return {count,kind:materialIds?(localUV?"terrainUV":"terrain"):(localUV?"model":"mesh"),
      values:[data,materialIds,localUV].filter(Boolean),shadow};
  }
  writeMeshBuffer(buffer,value) {
    if(!value.byteLength)return;
    this.device.queue.writeBuffer(buffer,0,value);
    if(this.encoder){
      this.meshUploadWrites++;
      this.meshUploadBytes+=value.byteLength;
    }
  }
  meshBuffer(value,capacity=Math.max(4,value.byteLength)) {
    if(capacity<value.byteLength||capacity>this.device.limits.maxBufferSize)throw new RangeError("Mesh buffer exceeds device limit");
    const b=this.device.createBuffer({size:capacity,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
    try{this.writeMeshBuffer(b,value);}
    catch(error){b.destroy();throw error;}
    return b;
  }
  uploadMesh(spec) {
    this.assertIdle();return this.createMesh(spec);
  }
  createMesh(spec) {
    const source=this.meshData(spec);
    const mesh={count:source.count,kind:source.kind,buffers:[],capacities:[]};
    try {
      for(const value of source.values){
        const size=Math.max(4,value.byteLength);mesh.buffers.push(this.meshBuffer(value,size));mesh.capacities.push(size);
      }
      if(source.shadow){
        mesh.shadowCapacity=Math.max(4,source.shadow.byteLength);mesh.shadow=this.meshBuffer(source.shadow,mesh.shadowCapacity);
        mesh.shadowCount=source.shadow.length/3;
      }
    }catch(error){for(const b of mesh.buffers)b.destroy();mesh.shadow?.destroy();throw error;}
    this.meshes.add(mesh);return mesh;
  }
  // Перебудова секції або анімованої сітки зазвичай не змінює місткість. Зберігаємо буфери GPU й нарощуємо їх геометрично лише за потреби.
  updateMesh(mesh,spec) {
    this.assertIdle();
    if(mesh?.streamOwned||mesh?.streamSerial!==undefined)throw new Error("Stream meshes are frame-owned");
    return this.replaceMesh(mesh,spec);
  }
  replaceMesh(mesh,spec,trimStream=false) {
    if(!this.meshes.has(mesh))throw new Error("Unknown mesh");
    const source=this.meshData(spec), replacements=[];
    const sizeFor=bytes=>{
      if(bytes>this.device.limits.maxBufferSize)throw new RangeError("Mesh buffer exceeds device limit");
      return Math.max(4,Math.min(this.device.limits.maxBufferSize,2**Math.ceil(Math.log2(Math.max(4,bytes)))));
    };
    const nextBuffers=[],nextCapacities=[],nextLowUsage=[];
    // Vertex-буфери мають однакові прапорці незалежно від матеріального
    // формату. Менший активний формат не вимагає повторного створення
    // спільних слотів; усе їх активне наповнення перезаписуємо.
    function canTrim(capacity, bytes, count) {
      return trimStream && capacity >= 256 * 1024 && bytes * 4 <= capacity && count >= 180;
    }
    function lowUsage(capacity, bytes, previous) {
      return trimStream && capacity >= 256 * 1024 && bytes * 4 <= capacity ? previous + 1 : 0;
    }
    let nextShadow=null,nextShadowCapacity=0;
    try {
      for(let i=0;i<source.values.length;i++){
        const value=source.values[i],old=mesh.buffers[i],capacity=mesh.capacities[i]||0;
        const low=lowUsage(capacity,value.byteLength,mesh.lowUsage?.[i]??0);
        if(old&&capacity>=value.byteLength&&!canTrim(capacity,value.byteLength,low)){
          nextBuffers.push(old);nextCapacities.push(capacity);nextLowUsage.push(low);
        }else {
          const size=sizeFor(value.byteLength),buffer=this.meshBuffer(value,size);
          replacements.push(buffer);nextBuffers.push(buffer);nextCapacities.push(size);nextLowUsage.push(0);
        }
      }
      if(source.shadow){
        if(mesh.shadow&&mesh.shadowCapacity>=source.shadow.byteLength){nextShadow=mesh.shadow;nextShadowCapacity=mesh.shadowCapacity;}
        else {nextShadowCapacity=sizeFor(source.shadow.byteLength);nextShadow=this.meshBuffer(source.shadow,nextShadowCapacity);replacements.push(nextShadow);}
      }
      for(let i=0;i<source.values.length;i++)if(!replacements.includes(nextBuffers[i])&&source.values[i].byteLength)
        this.writeMeshBuffer(nextBuffers[i],source.values[i]);
      if(nextShadow&&!replacements.includes(nextShadow)&&source.shadow.byteLength)this.writeMeshBuffer(nextShadow,source.shadow);
    }catch(error){for(const buffer of replacements)buffer.destroy();throw error;}
    for(const buffer of mesh.buffers)if(!nextBuffers.includes(buffer))buffer.destroy();
    if(mesh.shadow&&mesh.shadow!==nextShadow)mesh.shadow.destroy();
    Object.assign(mesh,{kind:source.kind,count:source.count,buffers:nextBuffers,capacities:nextCapacities,lowUsage:nextLowUsage,
      shadow:nextShadow,shadowCount:source.shadow?source.shadow.length/3:0,shadowCapacity:nextShadowCapacity});
    return mesh;
  }
  destroyMesh(mesh) {
    this.assertIdle();
    if(mesh?.streamOwned||mesh?.streamSerial!==undefined)throw new Error("Stream meshes are frame-owned");
    this.freeMesh(mesh);
  }
  freeMesh(mesh) {
    if(this.meshes.delete(mesh)){for(const b of mesh.buffers)b.destroy();mesh.shadow?.destroy();}
  }
  // Довгоживучі буфери декорацій і секторів можна підготувати при кодуванні кадру, якщо їх попередній прохід ще не закодовано.
  createFramePersistentMesh(spec) {
    this.assertFrame();return this.createMesh(spec);
  }
  replaceFramePersistentMesh(mesh,spec) {
    this.assertFrame();
    if(!this.meshes.has(mesh)||mesh.streamOwned||mesh.lastDrawFrame===this.frameSerial)
      throw new Error("Persistent mesh already referenced by this frame");
    return this.replaceMesh(mesh,spec);
  }
  // Кожне пізнє завантаження має власний слот до відправлення кадру. Перезапис раннього слота змінив би геометрію вже закодованих команд.
  streamMesh(spec) {
    this.assertFrame();
    const slot=this.streamUsed;
    let mesh=this.streamMeshes[slot];
    if(mesh)this.replaceMesh(mesh,spec,true);
    else {mesh=this.createMesh(spec);this.streamMeshes[slot]=mesh;}
    mesh.streamOwned=true;
    this.streamUsed++;
    return {...mesh,streamOwner:mesh,streamSerial:this.frameSerial};
  }
  meshAvailable(mesh) {
    return mesh?.streamOwner ? (mesh.streamSerial===this.frameSerial&&this.meshes.has(mesh.streamOwner)) : this.meshes.has(mesh)&&!mesh.streamOwned;
  }
  uniformGroup(scene) {return this.uniforms.allocate(scene);}
  get pages(){return this.uniforms.pages;}
  get uniformStride(){return this.uniforms.stride;}
  beginFrame({peripheralMotionBlur=0}={}) {
    this.assertIdle();const d=this.device;
    const width=this.canvas.width,height=this.canvas.height;
    if(width<1||height<1)throw new RangeError("Empty canvas");
    if(!this.depthTexture||width!==this.width||height!==this.height){
      this.depthTexture?.destroy();
      this.depthTexture=d.createTexture({size:[width,height],format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT});
      this.worldDepthTextureView=this.depthTexture.createView();
      this.width=width;this.height=height;
    }
    const destination=this.context.getCurrentTexture().createView();
    this.peripheralMotionStrength=Number.isFinite(peripheralMotionBlur)?Math.max(0,Math.min(1,peripheralMotionBlur)):0;
    // The regular path renders directly to the canvas; no extra pass or color texture until needed.
    this.frameDestination=null;
    if(this.peripheralMotionStrength>.012){
      this.ensurePeripheralMotionTarget(width,height);
      this.frameView=this.peripheralMotionTarget.view;this.frameDestination=destination;
    }else this.frameView=destination;
    this.encoder=d.createCommandEncoder();this.meshUploadWrites=0;this.meshUploadBytes=0;this.worldDrawCalls=0;this.shadowDrawCalls=0;this.worldVertices=0;this.shadowVertices=0;this.framePipelineChanges=0;this.frameBindGroupChanges=0;this.frameVertexBindingChanges=0;this.uniforms.begin();this.frameSerial++;this.streamUsed=0;this.worldStarted=false;this.terrainShadowStarted=false;this.actorShadowStarted=false;this.worldDrawn=false;this.environment.beginFrame();
  }
  ensurePeripheralMotionTarget(width,height){
    const previous=this.peripheralMotionTarget;
    if(previous?.width===width&&previous.height===height)return;
    const texture=this.device.createTexture({label:"peripheral-motion-scene",size:[width,height],format:this.format,
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
    try{
      const view=texture.createView(),group=this.device.createBindGroup({layout:this.peripheralMotionPipeline.getBindGroupLayout(0),entries:[
        {binding:0,resource:view},{binding:1,resource:this.peripheralMotionSampler},{binding:2,resource:{buffer:this.peripheralMotionUniform}}
      ]});
      this.peripheralMotionTarget={width,height,texture,view,group};
      previous?.texture.destroy();
    }catch(error){texture.destroy();throw error;}
  }
  resolvePeripheralMotion(){
    if(!this.frameDestination||!this.worldStarted)return;
    this.device.queue.writeBuffer(this.peripheralMotionUniform,0,new Float32Array([this.peripheralMotionStrength,0,0,0]));
    const pass=this.encoder.beginRenderPass({label:"peripheral-motion",colorAttachments:[{
      view:this.frameDestination,loadOp:"clear",storeOp:"store",clearValue:[0,0,0,1]
    }]});
    pass.setPipeline(this.peripheralMotionPipeline);pass.setBindGroup(0,this.peripheralMotionTarget.group);pass.draw(3);pass.end();
  }
  releasePeripheralMotionTarget(){
    this.peripheralMotionTarget?.texture.destroy();this.peripheralMotionTarget=null;
  }
  resetCachedPassBindings() {
    this.cachedPassPipeline=null;this.cachedPassBindGroups.length=0;
    this.cachedPassBindOffsets.length=0;this.cachedPassVertexBuffers.length=0;
  }
  bindCachedPipeline(pipeline) {
    if(this.cachedPassPipeline===pipeline)return;
    this.pass.setPipeline(pipeline);this.framePipelineChanges++;
    // Навіть якщо layout сумісний, після зміни pipeline прив'язуємо ресурси заново.
    this.resetCachedPassBindings();this.cachedPassPipeline=pipeline;
  }
  bindCachedGroup(index,group,offset=undefined) {
    if(this.cachedPassBindGroups[index]===group&&this.cachedPassBindOffsets[index]===offset)return;
    if(offset===undefined)this.pass.setBindGroup(index,group);
    else this.pass.setBindGroup(index,group,[offset]);
    this.cachedPassBindGroups[index]=group;this.cachedPassBindOffsets[index]=offset;this.frameBindGroupChanges++;
  }
  bindCachedVertexBuffer(index,buffer) {
    if(this.cachedPassVertexBuffers[index]===buffer)return;
    this.pass.setVertexBuffer(index,buffer);
    this.cachedPassVertexBuffers[index]=buffer;this.frameVertexBindingChanges++;
  }
  endPass() {
    if(this.pass){this.pass.end();this.pass=null;this.passKind=null;}
    this.resetCachedPassBindings();
  }
  emptyShadowTexture() {
    const d=this.device,texture=d.createTexture({size:[1,1],format:"rgba8unorm",
      usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
    d.queue.writeTexture({texture},new Uint8Array([255,255,0,255]),{bytesPerRow:4},[1,1]);
    return texture;
  }
  ensureShadowTargets(size) {
    if(this.shadowDepth&&this.shadowSize===size)return;
    const d=this.device;
    // Два кольорові шари зберігаються окремо, але ділять один depth attachment:
    // статичний прохід завершився до початку динамічного.
    let terrain=null, actors=null, depth=null;
    try {
      const color=label=>d.createTexture({label,size:[size,size],format:"rgba8unorm",
        usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
      terrain=color("terrain-shadow"); actors=color("actor-shadow");
      depth=d.createTexture({label:"shared-shadow-depth",size:[size,size],format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT});
      const terrainView=terrain.createView(),actorsView=actors.createView(),depthView=depth.createView();
      const groups=this.createTextureGroups(this.atlasTexture,terrain,actors);
      const old=[this.shadowTexture,this.actorShadowTexture,this.shadowDepth];
      this.shadowTexture=terrain;this.actorShadowTexture=actors;this.shadowDepth=depth;
      this.shadowColorTextureView=terrainView;this.actorShadowColorTextureView=actorsView;this.shadowDepthTextureView=depthView;
      this.textureGroups=groups;this.textureGroup=groups[0];
      this.shadowSize=size;this.shadowReady=false;this.terrainShadowReady=false;
      for(const resource of old)resource?.destroy();
    }catch(e){terrain?.destroy();actors?.destroy();depth?.destroy();throw e;}
  }
  openShadowPass(view,label) {
    this.endPass();
    this.pass=this.encoder.beginRenderPass({
      label,colorAttachments:[{view,clearValue:[1,1,0,1],loadOp:"clear",storeOp:"store"}],
      depthStencilAttachment:{view:this.shadowDepthTextureView,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"discard"}
    });
    this.passKind="shadow";
  }
  beginTerrainShadow(light,size=1024) {
    this.assertFrame();
    if(this.worldStarted||this.terrainShadowStarted||this.actorShadowStarted||light?.length!==16||
       !Array.from(light).every(Number.isFinite))throw new Error("Invalid terrain shadow pass");
    if(!Number.isInteger(size)||size<1||size>this.device.limits.maxTextureDimension2D)throw new RangeError("Invalid shadow size");
    this.endPass();
    this.ensureShadowTargets(size);
    // Матриця пишеться тільки при оновленні статичного шару. Рухомий шар
    // читає ті ж самі координати та глибину, без повторного запису uniform.
    this.light=new Float32Array(light);this.device.queue.writeBuffer(this.shadowBuffer,0,this.light);
    this.openShadowPass(this.shadowColorTextureView,"terrain-shadow");
    this.terrainShadowStarted=true;this.terrainShadowReady=true;this.shadowReady=false;
  }
  beginActorShadow(light,size=1024) {
    this.assertFrame();
    if(this.worldStarted||this.actorShadowStarted||!this.terrainShadowReady||this.shadowSize!==size||
       light?.length!==16||!this.light||!this.light.every((v,i)=>v===Math.fround(light[i])))
      throw new Error("Invalid actor shadow pass");
    this.openShadowPass(this.actorShadowColorTextureView,"actor-shadow");
    this.actorShadowStarted=true;this.shadowReady=true;
  }
  drawShadow(mesh,{first=0,count=(mesh.shadow?mesh.shadowCount:mesh.count)-first}={}) {
    if(this.passKind!=="shadow"||!this.meshAvailable(mesh))throw new Error("Invalid shadow draw");
    const available=mesh.shadow?mesh.shadowCount:mesh.count;
    this.checkRange(first,count,available);
    const pipeline=this.pipelines.get("shadow/"+(mesh.shadow?12:36));
    this.bindCachedPipeline(pipeline);this.bindCachedGroup(0,this.shadowGroup);
    this.bindCachedVertexBuffer(0,mesh.shadow??mesh.buffers[0]);
    this.pass.draw(count,1,first);
    mesh.lastDrawFrame=this.frameSerial;this.shadowDrawCalls++;this.shadowVertices+=count;
  }
  beginWorld({clearColor=[.74,.86,.95,1],loadColor=false,loadDepth=false,storeDepth=false}={}) {
    this.assertFrame();
    if(!this.worldStarted&&(loadColor||loadDepth))throw new Error("Uninitialized frame attachment");
    if(loadDepth&&!this.worldDepthStored)throw new Error("Previous pass did not preserve depth");
    this.endPass();
    this.pass=this.encoder.beginRenderPass({
      colorAttachments:[{view:this.frameView,clearValue:clearColor,loadOp:loadColor?"load":"clear",storeOp:"store"}],
      depthStencilAttachment:{view:this.worldDepthTextureView,depthClearValue:1,depthLoadOp:loadDepth?"load":"clear",depthStoreOp:storeDepth?"store":"discard"}
    });
    this.passKind="world";this.worldStarted=true;this.worldDepthStored=storeDepth;
  }
  checkRange(first,count,total) {
    if(!Number.isInteger(first)||!Number.isInteger(count)||first<0||count<0||first+count>total)throw new RangeError("Invalid draw range");
  }
  drawMesh(mesh,scene={}, {transparent=false,cull=(mesh.kind.startsWith("terrain")?"back":"none"),first=0,count=mesh.count-first}={}) {
    if(this.passKind!=="world"||!this.meshAvailable(mesh))throw new Error("Invalid world draw");
    this.checkRange(first,count,mesh.count);
    const pipeline=this.pipelines.get(mesh.kind+"/"+cull+"/"+transparent);
    if(!pipeline)throw new Error("Unsupported draw mode");
    const [group,offset]=this.uniformGroup({...scene,terrain:mesh.kind.startsWith("terrain")?1:0,
      shadowOn:this.shadowReady?(scene.shadowOn??1):0,light:scene.light??this.light,
      shadowTexel:1/this.shadowSize,atlasReady:this.atlasReady&&scene.atlasReady!==0&&scene.atlasReady!==false?1:0,atlasSide:this.atlasSide,authoredMaterialLayers:this.authoredMaterialLayers});
    this.worldDrawn=true;
    this.bindCachedPipeline(pipeline);this.bindCachedGroup(0,group,offset);this.bindCachedGroup(1,this.textureGroupFor(scene.quality));
    for(let i=0;i<mesh.buffers.length;i++)this.bindCachedVertexBuffer(i,mesh.buffers[i]);
    this.pass.draw(count,1,first);
    mesh.lastDrawFrame=this.frameSerial;this.worldDrawCalls++;this.worldVertices+=count;
  }
  // Статичні секції мають спільний стан камери й матеріалу. Для пакета однаково освітлених секцій досить одного динамічного блока uniform.
  drawTerrainBatch(meshes,scene={}, {transparent=false,cull="back"}={}) {
    if(this.passKind!=="world")throw new Error("No world render pass");
    if(!meshes.length)return;
    if(meshes.some(mesh=>!this.meshAvailable(mesh)||!mesh.kind.startsWith("terrain")))throw new Error("Invalid terrain batch");
    const [group,offset]=this.uniformGroup({...scene,terrain:1,
      shadowOn:this.shadowReady?(scene.shadowOn??1):0,light:scene.light??this.light,
      shadowTexel:1/this.shadowSize,atlasReady:this.atlasReady&&scene.atlasReady!==0&&scene.atlasReady!==false?1:0,atlasSide:this.atlasSide,authoredMaterialLayers:this.authoredMaterialLayers});
    this.worldDrawn=true;
    let previous=null;
    for(const mesh of meshes){
      if(!mesh.count)continue;
      const pipeline=this.pipelines.get(mesh.kind+"/"+cull+"/"+transparent);
      if(!pipeline)throw new Error("Unsupported terrain mode");
      if(pipeline!==previous){
        this.bindCachedPipeline(pipeline);this.bindCachedGroup(0,group,offset);this.bindCachedGroup(1,this.textureGroupFor(scene.quality));
        previous=pipeline;
      }
      for(let i=0;i<mesh.buffers.length;i++)this.bindCachedVertexBuffer(i,mesh.buffers[i]);
      this.pass.draw(mesh.count);
      mesh.lastDrawFrame=this.frameSerial;this.worldDrawCalls++;this.worldVertices+=mesh.count;
    }
  }
  endFrame() {
    this.assertFrame();this.endPass();
    this.resolvePeripheralMotion();
    const world=this.uniforms.flush(),environment=this.environment.flushUniforms();
    this.device.queue.submit([this.encoder.finish()]);
    this.encoder=null;this.frameView=null;this.frameDestination=null;
    // Після submit жоден слот цього кадру не буде перезаписаний. Залишаємо піковий
    // попит за останні 600 успішних кадрів, а зайві хвостові буфери звільняємо.
    this.peakStreamMeshCount=Math.max(this.peakStreamMeshCount,this.streamUsed);
    if(++this.meshTrimFrameCount>=600){
      while(this.streamMeshes.length>this.peakStreamMeshCount)this.freeMesh(this.streamMeshes.pop());
      this.peakStreamMeshCount=0;this.meshTrimFrameCount=0;
    }
    this.environment.trimDecalCache();
    this.uniforms.trimUniformPool();this.environment.uniforms.trimUniformPool();
    this.frameStats={uniformBlocks:world.slots+environment.slots,uniformWrites:world.writes+environment.writes,
      uniformBytes:world.bytes+environment.bytes,uniformReuses:world.reuses+environment.reuses,streamMeshes:this.streamUsed,
      meshUploadWrites:this.meshUploadWrites,meshUploadBytes:this.meshUploadBytes,
      worldDrawCalls:this.worldDrawCalls,shadowDrawCalls:this.shadowDrawCalls,
      worldVertices:this.worldVertices,shadowVertices:this.shadowVertices,
      pipelineBinds:this.framePipelineChanges,bindGroupBinds:this.frameBindGroupChanges,vertexBinds:this.frameVertexBindingChanges};
  }
  abortFrame() {
    // Відкидаємо невідправлений буфер команд. Уже видані записи в невикористані потокові буфери безпечні та передують наступному кадру.
    const invalidShadow=this.terrainShadowStarted||this.actorShadowStarted;
    try{this.endPass();}finally{
      this.encoder=null;this.frameView=null;this.frameDestination=null;
      if(invalidShadow){this.shadowReady=false;this.terrainShadowReady=false;}
    }
  }
  // Після виходу з бою довгоживучі моделі й атлас лишаються; ресурси кадру
  // повертаються пристрою. Наступний бій створює їх за фактичної потреби.
  releaseTransientBattleResources() {
    this.assertIdle();
    for(const mesh of this.streamMeshes)this.freeMesh(mesh);
    this.streamMeshes.length=0;this.streamUsed=0;this.peakStreamMeshCount=0;this.meshTrimFrameCount=0;
    this.uniforms.destroy();this.environment.releaseTransientBattleResources();
    this.releasePeripheralMotionTarget();
    this.depthTexture?.destroy();this.depthTexture=null;this.worldDepthTextureView=null;
    if(this.shadowDepth){
      const old=[this.shadowTexture,this.actorShadowTexture,this.shadowDepth];
      const terrain=this.emptyShadowTexture(),actors=this.emptyShadowTexture();
      let groups;
      try{groups=this.createTextureGroups(this.atlasTexture,terrain,actors);}
      catch(e){terrain.destroy();actors.destroy();throw e;}
      this.shadowTexture=terrain;this.actorShadowTexture=actors;
      this.textureGroups=groups;this.textureGroup=groups[0];
      this.shadowDepth=null;this.shadowSize=1;this.shadowReady=false;this.terrainShadowReady=false;
      this.shadowColorTextureView=this.actorShadowColorTextureView=this.shadowDepthTextureView=null;
      for(const resource of old)resource?.destroy();
    }
  }
  destroy() {
    if(this.destroyed)return;
    this.destroyed=true;this.endPass();this.encoder=null;
    this.releasePeripheralMotionTarget();this.peripheralMotionUniform?.destroy();
    for(const mesh of this.meshes){for(const buffer of mesh.buffers)buffer.destroy();mesh.shadow?.destroy();}
    this.uniforms?.destroy();
    this.meshes.clear();this.streamMeshes.length=0;this.environment?.destroy();
    for(const resource of [this.shadowBuffer,this.shadowTexture,this.actorShadowTexture,this.shadowDepth,this.depthTexture,this.atlasTexture])resource?.destroy();
    this.worldDepthTextureView=this.shadowDepthTextureView=this.shadowColorTextureView=this.actorShadowColorTextureView=null;
    this.context?.unconfigure();if(this.ownsDevice)this.device.destroy();
  }
}
