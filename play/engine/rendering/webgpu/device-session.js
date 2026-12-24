"use strict";
// Один нативний пристрій для світу, переглядача спорядження й моделей меню. Режим сумісності також WebGPU; іншого графічного API немає.
let webGPUDeviceTask=null;
async function acquireWebGPUDevice(gpu=globalThis.navigator?.gpu){
  if(!gpu)throw new Error("WebGPU is unavailable in this browser.");
  // Chromium на Windows ігнорує powerPreference та друкує попередження.
  // На інших платформах зберігаємо запит продуктивного адаптера.
  const platform=globalThis.navigator?.userAgentData?.platform ?? globalThis.navigator?.platform ?? "";
  const options=/^win/i.test(platform)?{}:{powerPreference:"high-performance"};
  let last;
  for(const featureLevel of ["core","compatibility"]){
    try{
      const adapter=await gpu.requestAdapter({...options,featureLevel});
      if(!adapter)continue;
      const device=await adapter.requestDevice();
      return {device,adapter,format:gpu.getPreferredCanvasFormat(),featureLevel};
    }catch(error){last=error;}
  }
  throw new Error("No compatible WebGPU graphics device. Update the browser and graphics driver.",{cause:last});
}
function gameWebGPUDevice(){
  if(!webGPUDeviceTask)webGPUDeviceTask=acquireWebGPUDevice().catch(error=>{
    webGPUDeviceTask=null;
    throw error;
  });
  return webGPUDeviceTask;
}
