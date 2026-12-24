"use strict";
// Керує ресурсами нативних проходів неба, хмар, погоди й міток без залежності від стану гри.
class WebGPUEnvironmentPasses {
  constructor(world) {
    this.world=world;this.device=world.device;this.meshes=new Set();this.textures=new Set();
    this.size=192;this.snowCapacity=0;this.decalStreams=[];this.decalUsed=0;
    this.peakDecalStreamCount=0;this.decalTrimFrameCount=0;
  }
  async initialize(shader) {
    const d=this.device;
    this.layout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform",hasDynamicOffset:true,minBindingSize:this.size}}]});
    this.uniforms=new WebGPUFrameUniforms(d,this.layout,this.size,(scratch,p,offset)=>this.pack(p,offset,scratch));
    this.decalLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}]});
    this.sampler=d.createSampler({minFilter:"linear",magFilter:"linear",mipmapFilter:"linear"});
    const standard=d.createPipelineLayout({bindGroupLayouts:[this.layout]});
    const decal=d.createPipelineLayout({bindGroupLayouts:[this.layout,this.decalLayout]});
    this.pipelines={};
    const alpha={srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"};
    for(const [name,buffers,transparent,depthWrite,layout] of [
      ["sky",[],false,false,standard],
      ["cloud",[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}],false,true,standard],
      ["snow",[{arrayStride:24,stepMode:"instance",attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}],true,false,standard],
      ["decal",[{arrayStride:20,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x2"}]}],true,false,decal]
    ]){
      const target={format:this.world.format};
      if(transparent)target.blend={color:alpha,alpha};
      this.pipelines[name]=await d.createRenderPipelineAsync({label:name,layout,
        vertex:{module:shader,entryPoint:name+"Vertex",buffers},fragment:{module:shader,entryPoint:name+"Fragment",targets:[target]},
        primitive:{topology:"triangle-list",cullMode:"none"},
        depthStencil:{format:"depth24plus",depthWriteEnabled:depthWrite,depthCompare:name==="sky"?"always":"less"}});
    }
  }
  beginFrame(){this.uniforms.begin();this.snowDrawn=false;this.skyDrawn=false;this.decalUsed=0;}
  pack(p={},offset=[0,0,0],s=new Float32Array(48)){
    const put=(index,n,values)=>{if(values.length!==n||!Array.from(values).every(Number.isFinite))throw new RangeError("Invalid environment uniform");s.set(values,index);};
    put(0,16,p.vp??WEBGPU_SCENE_IDENTITY);
    put(16,4,[...(p.eye??[0,0,0]),p.night??0]);
    put(20,4,[...(p.fog??[.74,.86,.95]),p.winter??0]);
    put(24,4,[...(p.sun??[.4,.8,.3]),0]);
    put(28,4,[...(p.angles??[0,0,0]),0]);
    const tan=Math.tan(((p.fov??70)/(p.zoom??1))*Math.PI/360);
    put(32,4,[tan*this.world.width/this.world.height,tan,p.viewDistance??100,p.fogEnabled??1]);
    put(36,4,[...offset,0]);
    put(40,4,[this.world.width,this.world.height,this.world.height*.5/tan,p.maxSnowPoint??Math.max(10,Math.min(44,this.world.height*.024))]);
    put(44,4,[...(p.tint??(p.night?[.62,.73,.88]:[.94,.97,1])),p.opacity??1]);
    return s;
  }
  bind(p,offset){
    const [group,byteOffset]=this.uniforms.allocate(p,offset);
    this.world.bindCachedGroup(0,group,byteOffset);
  }
  flushUniforms(){return this.uniforms.flush();}
  checkPass(){if(this.world.passKind!=="world")throw new Error("No world render pass");}
  uploadMesh(data,kind){
    this.world.assertIdle();
    const stride=kind==="cloud"?6:kind==="decal"?5:0;
    if(!stride||!(data instanceof Float32Array)||data.length%(stride*3))throw new TypeError("Invalid environment vertices");
    const buffer=this.device.createBuffer({size:Math.max(4,data.byteLength),usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
    try{if(data.byteLength)this.device.queue.writeBuffer(buffer,0,data);}catch(e){buffer.destroy();throw e;}
    const mesh={buffer,count:data.length/stride,kind};this.meshes.add(mesh);return mesh;
  }
  destroyMesh(mesh){this.world.assertIdle();if(this.meshes.delete(mesh))mesh.buffer.destroy();}
  uploadDecal(width,height,data){
    this.world.assertIdle();
    const limit=this.device.limits.maxTextureDimension2D;
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>limit||height>limit||!(data instanceof Uint8Array)||data.byteLength!==width*height*4)throw new TypeError("Invalid decal texture");
    const d=this.device,levels=1+Math.floor(Math.log2(Math.max(width,height)));
    const texture=d.createTexture({size:[width,height],mipLevelCount:levels,format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
    try{
      d.queue.writeTexture({texture},data,{bytesPerRow:width*4,rowsPerImage:height},[width,height,1]);
      this.world.generateMips(texture,1,levels);
      const group=d.createBindGroup({layout:this.decalLayout,entries:[{binding:0,resource:texture.createView()},{binding:1,resource:this.sampler}]});
      const decal={texture,group};this.textures.add(decal);return decal;
    }catch(e){texture.destroy();throw e;}
  }
  destroyDecal(decal){this.world.assertIdle();if(this.textures.delete(decal))decal.texture.destroy();}
  drawSky(scene={},clouds=null,offsets=[]){
    this.checkPass();
    if(this.skyDrawn||this.world.worldDrawn)throw new Error("Sky must precede world geometry");
    if(clouds&&(!this.meshes.has(clouds)||clouds.kind!=="cloud"))throw new Error("Invalid cloud mesh");
    const pass=this.world.pass;
    this.world.bindCachedPipeline(this.pipelines.sky);this.bind(scene);pass.draw(3);
    if(clouds&&clouds.count){
      this.world.bindCachedPipeline(this.pipelines.cloud);this.world.bindCachedVertexBuffer(0,clouds.buffer);
      for(const offset of offsets){this.bind(scene,offset);pass.draw(clouds.count);}
    }
    // Глибина фону не повинна перекривати геометрію сцени.
    this.skyDrawn=true;this.world.beginWorld({loadColor:true,loadDepth:false});
  }
  drawSnow(data,scene={}){
    this.checkPass();
    if(this.snowDrawn||!(data instanceof Float32Array)||data.length%6)throw new Error("Invalid or repeated snow batch");
    if(!data.length)return;
    if(data.byteLength>this.device.limits.maxBufferSize)throw new RangeError("Snow buffer too large");
    // Один інстансований прохід та одне завантаження; без окремих сіток сніжинок.
    if(!this.snowBuffer||data.byteLength>this.snowCapacity){
      this.snowBuffer?.destroy();this.snowCapacity=Math.max(data.byteLength,1100*24);
      this.snowBuffer=this.device.createBuffer({size:this.snowCapacity,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
    }
    this.snowDrawn=true;this.world.worldDrawn=true;
    this.device.queue.writeBuffer(this.snowBuffer,0,data);
    const pass=this.world.pass;this.world.bindCachedPipeline(this.pipelines.snow);this.bind(scene);this.world.bindCachedVertexBuffer(0,this.snowBuffer);pass.draw(6,data.length/6);
  }
  // Кожна мітка має окреме місце у буфері кадру. Багато бризок повторно використовують один тимчасовий масив CPU.
  streamDecal(data){
    this.checkPass();
    if(!(data instanceof Float32Array)||data.length%15)throw new TypeError("Invalid decal vertices");
    if(data.byteLength>this.device.limits.maxBufferSize)throw new RangeError("Decal too large");
    const slot=this.decalUsed;
    let item=this.decalStreams[slot];
    if(!item||item.capacity<data.byteLength){
      const capacity=Math.min(this.device.limits.maxBufferSize,2**Math.ceil(Math.log2(Math.max(4,data.byteLength))));
      const buffer=this.device.createBuffer({size:capacity,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
      item?.buffer.destroy();item={buffer,capacity};this.decalStreams[slot]=item;
    }
    if(data.byteLength)this.device.queue.writeBuffer(item.buffer,0,data);
    this.decalUsed++;
    return {buffer:item.buffer,kind:"decal",count:data.length/5,streamOwner:item,frame:this.world.frameSerial};
  }
  drawDecal(mesh,decal,scene={}){
    this.checkPass();
    if(!(mesh?.streamOwner?mesh.frame===this.world.frameSerial&&this.decalStreams.includes(mesh.streamOwner):this.meshes.has(mesh))||mesh.kind!=="decal"||!this.textures.has(decal))throw new Error("Invalid decal");
    this.world.worldDrawn=true;
    const pass=this.world.pass;this.world.bindCachedPipeline(this.pipelines.decal);this.bind(scene);this.world.bindCachedGroup(1,decal.group);
    this.world.bindCachedVertexBuffer(0,mesh.buffer);pass.draw(mesh.count);
  }
  trimDecalCache(){
    this.peakDecalStreamCount=Math.max(this.peakDecalStreamCount,this.decalUsed);
    if(++this.decalTrimFrameCount>=600){
      while(this.decalStreams.length>this.peakDecalStreamCount)this.decalStreams.pop().buffer.destroy();
      this.peakDecalStreamCount=0;this.decalTrimFrameCount=0;
    }
  }
  releaseTransientBattleResources(){
    this.uniforms?.destroy();
    for(const item of this.decalStreams)item.buffer.destroy();
    this.decalStreams.length=0;this.decalUsed=0;this.peakDecalStreamCount=0;this.decalTrimFrameCount=0;
    this.snowBuffer?.destroy();this.snowBuffer=null;this.snowCapacity=0;
  }
  destroy(){
    this.releaseTransientBattleResources();
    for(const mesh of this.meshes)mesh.buffer.destroy();
    for(const decal of this.textures)decal.texture.destroy();
    this.meshes.clear();this.textures.clear();
  }
}
