"use strict";
// Динамічні зміщення uniform визначають незмінний блок кожної команди малювання. Підготовка на CPU, одне завантаження на сторінку перед відправленням.
class WebGPUFrameUniforms {
  constructor(device,layout,bytes,pack) {
    this.device=device;this.layout=layout;this.bytes=bytes;this.pack=pack;
    this.stride=Math.ceil(bytes/device.limits.minUniformBufferOffsetAlignment)*device.limits.minUniformBufferOffsetAlignment;
    this.pageSlots=Math.min(256,Math.floor(device.limits.maxBufferSize/this.stride));
    if(!this.pageSlots)throw new RangeError("Uniform page too large");
    this.pages=[];this.slots=0;this.reuses=0;this.peakUniformPages=0;this.uniformTrimFrameCount=0;this.scratch=new Float32Array(bytes/4);
    this.scratchBits=new Uint32Array(this.scratch.buffer);
  }
  begin(){this.slots=0;this.reuses=0;}
  allocate(...args){
    const slot=this.slots, index=Math.floor(slot/this.pageSlots), offset=slot%this.pageSlots*this.stride;
    // Перевіряємо й пакуємо дані до резервування слота, щоб неповні параметри не займали пам'ять.
    const data=this.pack(this.scratch,...args);
    // Порівнюємо вже упаковані біти, а не посилання на змінюваний стан сцени.
    // Повторно використовуємо лише попередній блок поточного кадру: він незмінний до submit.
    if(data instanceof Float32Array&&data.length===this.bytes/4&&slot>0){
      const prior=slot-1, page=this.pages[Math.floor(prior/this.pageSlots)];
      const priorOffset=prior%this.pageSlots*this.stride;
      const bits=data===this.scratch?this.scratchBits:new Uint32Array(data.buffer,data.byteOffset,data.length);
      const start=priorOffset/4;
      let i=0;
      while(i<bits.length&&bits[i]===page.bits[start+i])i++;
      if(i===bits.length){this.reuses++;return [page.group,priorOffset];}
    }
    if(!this.pages[index]){
      const size=this.stride*this.pageSlots;
      const buffer=this.device.createBuffer({size,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
      try {
        const group=this.device.createBindGroup({layout:this.layout,entries:[{binding:0,resource:{buffer,size:this.bytes}}]});
        const staging=new Float32Array(size/4);
        this.pages[index]={buffer,group,staging,bits:new Uint32Array(staging.buffer)};
      } catch (error) { buffer.destroy();throw error; }
    }
    const page=this.pages[index];
    page.staging.set(data,offset/4);this.slots++;
    return [page.group,offset];
  }
  flush(){
    let writes=0,bytes=0;
    for(let i=0;i*this.pageSlots<this.slots;i++){
      const used=Math.min(this.pageSlots,this.slots-i*this.pageSlots);
      const count=used*this.stride;
      this.device.queue.writeBuffer(this.pages[i].buffer,0,this.pages[i].staging.subarray(0,count/4));
      writes++;bytes+=count;
    }
    return {writes,bytes,slots:this.slots,reuses:this.reuses};
  }
  trimUniformPool(){
    this.peakUniformPages=Math.max(this.peakUniformPages,Math.ceil(this.slots/this.pageSlots));
    if(++this.uniformTrimFrameCount>=600){
      while(this.pages.length>this.peakUniformPages)this.pages.pop().buffer.destroy();
      this.peakUniformPages=0;this.uniformTrimFrameCount=0;
    }
  }
  destroy(){for(const page of this.pages)page.buffer.destroy();this.pages.length=0;this.slots=0;this.reuses=0;this.peakUniformPages=0;this.uniformTrimFrameCount=0;}
}
