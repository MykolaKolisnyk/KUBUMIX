"use strict";
// Обидва переглядачі 3D використовують спільні геометрію, шейдери й пристрій. Canvas2D меню отримує лише готові пікселі GPU; студія виводить на WebGPU без програмного 3D-рендеру.
function packPreviewVertices(mesh){
  const out=[];
  for(const f of mesh.poly)for(let i=1;i<f.pts.length-1;i++)for(const j of [0,i,i+1]){
    const p=f.pts[j];
    out.push(p[0]-mesh.mid[0],p[1]-mesh.mid[1],p[2]-mesh.mid[2],...f.normal,...f.col,...(f.uv?.[j]??[0,0]),f.mat??-1);
  }
  return new Float32Array(out);
}
function previewParams(mesh,yaw,pitch,zoom,W,H,{studio=false,panX=0,panY=0,breath=0,atlas=false,fit=null,profile=studio?1:0,clip=H}={}){
  const span=mesh.span,radius=Math.max(.01,Math.hypot(...span)),sp=Math.sin(pitch);
  if(fit===null){
    if(studio)fit=Math.min(W*.86,H*1.3)/radius*zoom;
    else {
      const wide=Math.hypot(span[0],span[2]);
      fit=Math.min(W*.86/Math.max(.01,wide),H*.84/Math.max(.01,span[1]+wide*Math.abs(sp)))*Math.max(.65,Math.min(1.12,zoom));
    }
  }
  return new Float32Array([Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),sp,
    2*fit/W,2*fit/H,studio?1.9/radius:.9/Math.max(.1,radius),breath,
    panX,-panY,mesh.mid[1],Number(atlas),profile,clip,1,0]);
}
// Єдине налаштування якості з бойовим рендерером. Зберігаємо вихідний розмір, обмежуємо тільки проміжну супервибірку бюджетом кадру й GPU.
function previewScale(){
  const scale=typeof cfg==="undefined"?1.25:cfg.ssaa;
  return [1,1.1,1.25,1.4,1.5].includes(scale)?scale:1.25;
}
function previewDimensions(W,H,requested,deviceLimit){
  if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||W>deviceLimit||H>deviceLimit)
    throw new RangeError("Invalid preview dimensions");
  const scale=[1,1.1,1.25,1.4,1.5].includes(requested)?requested:1.25;
  const cap=Math.max(1,Math.min(4096,deviceLimit));
  const ratio=Math.max(1,Math.min(scale,cap/W,cap/H,Math.sqrt(11475000/(W*H))));
  return [Math.max(W,Math.floor(W*ratio)),Math.max(H,Math.floor(H*ratio))];
}
class WebGPUPreviewRenderer{
  constructor(session){
    this.session=session;this.device=session.device;this.entries=new Map();this.targets=new Set();
    this.format=session.format;this.lost=false;this.atlasSource=null;this.atlasEnabled=false;
    this.staging=null;this.reading=false;this.readbackTail=Promise.resolve();this.pendingReads=0;
  }
  async initialize(source){
    const d=this.device,module=d.createShaderModule({label:"equipment-preview",code:source});
    const info=await module.getCompilationInfo?.();
    const errors=info?.messages.filter(m=>m.type==="error")??[];
    if(errors.length)throw new Error(errors.map(m=>m.message).join("; "));
    this.layout=d.createBindGroupLayout({entries:[
      {binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform",minBindingSize:64}},
      {binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}
    ]});
    const layout=d.createPipelineLayout({bindGroupLayouts:[this.layout]});
    this.pipelines=new Map();this.resolvePipelines=new Map();
    this.resolveLayout=d.createBindGroupLayout({entries:[
      {binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},
      {binding:3,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"uniform",minBindingSize:16}}
    ]});
    const resolveLayout=d.createPipelineLayout({bindGroupLayouts:[this.resolveLayout]});
    const buffers=[{arrayStride:48,attributes:[
      {shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"},
      {shaderLocation:2,offset:24,format:"float32x3"},{shaderLocation:3,offset:36,format:"float32x2"},
      {shaderLocation:4,offset:44,format:"float32"}]}];
    for(const format of new Set(["rgba8unorm",this.format])){
      this.pipelines.set(format,await d.createRenderPipelineAsync({layout,
        vertex:{module,entryPoint:"previewVertex",buffers},
        fragment:{module,entryPoint:"previewFragment",targets:[{format}]},
        primitive:{topology:"triangle-list",cullMode:"none"},
        depthStencil:{format:"depth24plus",depthWriteEnabled:true,depthCompare:"less-equal"}}));
      this.resolvePipelines.set(format,await d.createRenderPipelineAsync({layout:resolveLayout,
        vertex:{module,entryPoint:"resolveVertex"},
        fragment:{module,entryPoint:"resolveFragment",targets:[{format}]},
        primitive:{topology:"triangle-list"}}));
    }
    this.uniform=d.createBuffer({size:64,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    this.resolveUniform=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    this.setAtlas(null);
    d.lost?.then(()=>{this.lost=true;});
    return this;
  }
  setAtlas(pixels){
    if(this.atlas&&this.atlasSource===pixels)return;
    const d=this.device,W=pixels?512:1,H=pixels?pixels.byteLength/(512*4):1;
    const bytes=pixels?new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength):new Uint8Array([166,166,166,255]);
    if(bytes.byteLength!==W*H*4||(pixels&&![1024,1280].includes(H)))throw new RangeError("Invalid preview atlas");
    const texture=d.createTexture({size:[W,H],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
    try{
      d.queue.writeTexture({texture},bytes,{bytesPerRow:W*4,rowsPerImage:H},[W,H]);
      const group=d.createBindGroup({layout:this.layout,entries:[{binding:0,resource:{buffer:this.uniform}},{binding:1,resource:texture.createView()}]});
      this.atlas?.destroy();this.atlas=texture;this.group=group;this.atlasSource=pixels;this.atlasEnabled=!!pixels;
    }catch(error){texture.destroy();throw error;}
  }
  mesh(geometry){
    let entry=this.entries.get(geometry);
    if(entry){this.entries.delete(geometry);this.entries.set(geometry,entry);return entry;}
    const data=packPreviewVertices(geometry),d=this.device;
    const buffer=d.createBuffer({size:Math.max(4,data.byteLength),usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
    if(data.length)d.queue.writeBuffer(buffer,0,data);
    entry={buffer,count:data.length/12};this.entries.set(geometry,entry);
    if(this.entries.size>6){const key=this.entries.keys().next().value;this.entries.get(key).buffer.destroy();this.entries.delete(key);}
    return entry;
  }
  target(W,H,format,old=null,scale=previewScale()){
    const d=this.device,[RW,RH]=previewDimensions(W,H,scale,d.limits.maxTextureDimension2D);
    if(old?.W===W&&old.H===H&&old.RW===RW&&old.RH===RH&&old.format===format)return old;
    const next={W,H,RW,RH,format};
    try{
      if(RW!==W||RH!==H){
        next.color=d.createTexture({size:[RW,RH],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
        next.group=d.createBindGroup({layout:this.resolveLayout,entries:[
          {binding:2,resource:next.color.createView()},
          {binding:3,resource:{buffer:this.resolveUniform}}
        ]});
      }
      next.depth=d.createTexture({size:[RW,RH],format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT});
      if(old)this.releaseTarget(old);
      this.targets.add(next);return next;
    }catch(error){next.color?.destroy();next.depth?.destroy();throw error;}
  }
  releaseTarget(target){if(this.targets.delete(target)){target.color?.destroy();target.depth.destroy();target.resolve?.destroy();}}
  draw(geometry,params,target,destination,encoder){
    if(this.lost)throw new Error("WebGPU graphics device lost");
    const entry=this.mesh(geometry);
    if(target.RH!==target.H){
      params=new Float32Array(params);
      // Обрізання задано в екранних пікселях початкового виходу.
      params[13]*=target.RH/target.H;
    }
    this.device.queue.writeBuffer(this.uniform,0,params);
    const pass=encoder.beginRenderPass({colorAttachments:[{view:target.color?.createView()??destination,
      loadOp:"clear",storeOp:"store",clearValue:[0,0,0,0]}],
      depthStencilAttachment:{view:target.depth.createView(),depthLoadOp:"clear",depthStoreOp:"discard",depthClearValue:1}});
    pass.setPipeline(this.pipelines.get(target.format));pass.setBindGroup(0,this.group);pass.setVertexBuffer(0,entry.buffer);
    pass.draw(entry.count);pass.end();
    if(target.color){
      this.device.queue.writeBuffer(this.resolveUniform,0,new Float32Array([target.W,target.H,0,0]));
      const resolve=encoder.beginRenderPass({colorAttachments:[{view:destination,loadOp:"clear",storeOp:"store",clearValue:[0,0,0,0]}]});
      resolve.setPipeline(this.resolvePipelines.get(target.format));resolve.setBindGroup(0,target.group);
      resolve.draw(3);resolve.end();
    }
  }
  attachStudio(canvas){
    const context=canvas.getContext("webgpu");
    if(!context)throw new Error("WebGPU canvas unavailable");
    context.configure({device:this.device,format:this.format,alphaMode:"premultiplied"});
    let target=null;
    return {draw:(mesh,s,W,H,atlas)=>{
      this.setAtlas(atlas??null);
      target=this.target(W,H,this.format,target);
      const enc=this.device.createCommandEncoder();
      const params=previewParams(mesh,s.yaw,s.pitch,s.zoom,W,H,{studio:true,panX:s.panX,panY:s.panY,atlas:this.atlasEnabled});
      this.draw(mesh,params,target,context.getCurrentTexture().createView(),enc);
      this.device.queue.submit([enc.finish()]);
    },dispose:()=>{if(target)this.releaseTarget(target);target=null;context.unconfigure();}};
  }
  // Прозорі пікселі GPU копіюємо в наявне полотно меню. Явне читання не залежить від моменту показу прихованого полотна.
  renderPixels(mesh,params,W,H,atlas=undefined,scale=previewScale()){
    this.pendingReads++;
    const task=this.readbackTail.then(()=>this.renderPixelsNow(mesh,params,W,H,atlas,scale));
    this.readbackTail=task.catch(()=>{});
    return task.finally(()=>{this.pendingReads--;});
  }
  async renderPixelsNow(mesh,params,W,H,atlas,scale){
    if(this.lost)throw new Error("WebGPU graphics device lost");
    if(this.reading)throw new Error("Preview readback already running");
    if(atlas!==undefined){
      this.setAtlas(atlas);
      params=new Float32Array(params);params[11]=Number(this.atlasEnabled);
    }
    this.reading=true;
    const d=this.device;
    let buffer,mapped=false;
    try{
      this.offscreen=this.target(W,H,"rgba8unorm",this.offscreen,scale);
      this.offscreen.resolve??=d.createTexture({size:[W,H],format:"rgba8unorm",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
      const texture=this.offscreen.resolve;
      const row=Math.ceil(W*4/256)*256,size=row*H;
      // Один обмежений буфер читання повторно використовується завданнями меню.
      if(!this.staging||this.staging.size<size){
        this.staging?.destroy();this.staging=d.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      }
      buffer=this.staging;
      const enc=d.createCommandEncoder();
      this.draw(mesh,params,this.offscreen,texture.createView(),enc);
      enc.copyTextureToBuffer({texture},{buffer,bytesPerRow:row,rowsPerImage:H},[W,H]);
      d.queue.submit([enc.finish()]);
      await buffer.mapAsync(GPUMapMode.READ,0,size);mapped=true;
      const source=new Uint8Array(buffer.getMappedRange(0,size)),result=new Uint8ClampedArray(W*H*4);
      for(let y=0;y<H;y++)result.set(source.subarray(y*row,y*row+W*4),y*W*4);
      // На згладжених краях RGB попередньо помножено на альфа-канал. ImageData потребує прямої альфи: відновлюємо колір частково покритих пікселів.
      for(let i=0;i<result.length;i+=4)if(result[i+3]>0&&result[i+3]<255)
        for(let j=0;j<3;j++)result[i+j]=Math.round(result[i+j]*255/result[i+3]);
      return result;
    }finally{
      if(mapped)buffer.unmap();this.reading=false;
    }
  }
  // Звільняємо ресурси перегляду без знищення спільного пристрою.
  destroy(){
    if(this.reading||this.pendingReads)throw new Error("Preview readback is active");
    if(this.lost&&this.destroyed)return;
    this.destroyed=this.lost=true;
    for(const target of this.targets)this.releaseTarget(target);
    for(const item of this.entries.values())item.buffer.destroy();
    this.entries.clear();
    this.atlas?.destroy();this.uniform?.destroy();this.resolveUniform?.destroy();this.staging?.destroy();
  }
}
let previewDeviceTask=null;
function gameWebGPUPreview(){
  if(!previewDeviceTask)previewDeviceTask=(async()=>{
    const session=await gameWebGPUDevice();
    const response=await fetch("engine/rendering/webgpu/preview-shader.wgsl?v="+GAME_BUILD_VERSION);
    if(!response.ok)throw new Error("Preview shader unavailable");
    return new WebGPUPreviewRenderer(session).initialize(await response.text());
  })().catch(error=>{previewDeviceTask=null;throw error;});
  return previewDeviceTask;
}
// Лише найновіший запит кожного полотна, одне активне читання на меню. Зміна розміру, вилучені вузли та застаріла геометрія не показують старі пікселі.
class WebGPUMenuPreviewQueue{
  constructor(getRenderer,onPaint=()=>{},onError=()=>{}){
    this.getRenderer=getRenderer;this.onPaint=onPaint;this.onError=onError;
    this.pending=new Map();this.latest=new WeakMap();this.running=false;
  }
  enqueue(canvas,job){
    const old=this.latest.get(canvas);
    if(old&&old.mesh===job.mesh&&old.key===job.key&&old.scale===job.scale&&old.atlas===job.atlas&&(old.pending||old.painted&&canvas.width===job.W&&canvas.height===job.H&&canvas.dataset.rendered==="1"))return true;
    const entry={...job,pending:true};this.latest.set(canvas,entry);this.pending.set(canvas,entry);
    if(!this.running){this.running=true;void this.drain();}
    return true;
  }
  async drain(){
    try{
      while(this.pending.size){
        const [canvas,job]=this.pending.entries().next().value;this.pending.delete(canvas);
        try{
          if(canvas.isConnected===false)continue;
          const gpu=await this.getRenderer(),pixels=await gpu.renderPixels(job.mesh,job.params,job.W,job.H,job.atlas,job.scale);
          const latest=this.latest.get(canvas);
          if(latest.scale!==job.scale||job.scale!==undefined&&job.scale!==previewScale()||latest.mesh!==job.mesh||latest.atlas!==job.atlas||latest.W!==job.W||latest.H!==job.H||canvas.isConnected===false||canvas.clientWidth!==job.clientWidth||canvas.clientHeight!==job.clientHeight)continue;
          if(pixels?.length!==job.W*job.H*4||!equipmentHasPixels(pixels))
            throw new Error("Empty preview image");
          if(canvas.width!==job.W)canvas.width=job.W;if(canvas.height!==job.H)canvas.height=job.H;
          const context=canvas.getContext("2d");
          if(!context)throw new Error("Menu preview canvas unavailable");
          const image=context.createImageData(job.W,job.H);image.data.set(pixels);context.putImageData(image,0,0);
          canvas.dataset.rendered="1";job.painted=true;this.onPaint(canvas);
        }catch(error){
          // Не позначаємо новіший кадр помилковим через старий запит.
          if(this.latest.get(canvas)===job)canvas.dataset.rendered="0";
          this.onError(error,canvas);
        }
        finally{job.pending=false;}
      }
    }finally{
      this.running=false;
      if(this.pending.size){this.running=true;void this.drain();}
    }
  }
}

// Усі позаекранні портрети раструє нативний пристрій.
async function nativePreviewPixels(mesh,params,W,H,scale=previewScale(),atlas=iconAtlasPixels){
  const renderer=await gameWebGPUPreview();
  return renderer.renderPixels(mesh,params,W,H,atlas,scale);
}
// Перетворюємо вже орієнтовані й освітлені полігони іконок на спільний формат WebGPU. CPU обчислює межі, нормалі й геометрію, а не покриття пікселів.
function nativeIconGeometry(faces,vertices){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of vertices)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]);}
  if(!vertices.length||!faces.length)return null;
  return {
    mid:lo.map((v,i)=>(v+hi[i])*.5),span:lo.map((v,i)=>hi[i]-v),
    poly:faces.map(f=>({pts:f.p,normal:[0,0,1],col:f.c.map(v=>v/255),mat:f.mat,uv:f.uv}))
  };
}
