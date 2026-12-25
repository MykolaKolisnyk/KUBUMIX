"use strict";
// Спільний формат uniform-даних шейдера світу й кодування команд малювання.
const WEBGPU_SCENE_BYTES = 464;
const WEBGPU_SCENE_IDENTITY = Object.freeze([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const WEBGPU_SCENE_EYE = Object.freeze([0,0,0]);
const WEBGPU_SCENE_FOG = Object.freeze([.74,.86,.95]);
const WEBGPU_SCENE_SUN = Object.freeze([.4,.8,.3]);
const WEBGPU_SCENE_NO_WAKE = Object.freeze([0,0,-1,0]);
const WEBGPU_SCENE_EMPTY = Object.freeze([]);
function putWebGPUSceneVector(output, offset, length, values) {
  if (values.length !== length) throw new RangeError("Invalid scene vector");
  for (let i=0;i<length;i++) {
    const value=values[i];
    if (!Number.isFinite(value)) throw new RangeError("Non-finite scene uniform");
    output[offset+i]=value;
  }
}
function putWebGPUScene4(output, offset, a,b,c,d) {
  if (!Number.isFinite(a)||!Number.isFinite(b)||!Number.isFinite(c)||!Number.isFinite(d))
    throw new RangeError("Non-finite scene uniform");
  output[offset]=a;output[offset+1]=b;output[offset+2]=c;output[offset+3]=d;
}
function putWebGPUScene3(output, offset, vector, tail) {
  if (vector.length!==3) throw new RangeError("Invalid scene vector");
  putWebGPUScene4(output,offset,vector[0],vector[1],vector[2],tail);
}
function packWebGPUScene(scene, output = new Float32Array(WEBGPU_SCENE_BYTES / 4)) {
  if (!(output instanceof Float32Array) || output.length !== WEBGPU_SCENE_BYTES / 4) throw new TypeError("Invalid scene buffer");
  const wakes=scene.wakes??WEBGPU_SCENE_EMPTY,contacts=scene.contacts??WEBGPU_SCENE_EMPTY;
  if (wakes.length>6||contacts.length>8) throw new RangeError("Too many scene effects");
  // Записуємо всі поля напряму, без тимчасових масивів та повторного очищення вже заповнених слів.
  putWebGPUSceneVector(output,0,16,scene.vp??WEBGPU_SCENE_IDENTITY);
  putWebGPUSceneVector(output,16,16,scene.light??WEBGPU_SCENE_IDENTITY);
  putWebGPUScene3(output,32,scene.eye??WEBGPU_SCENE_EYE,0);
  putWebGPUScene3(output,36,scene.fog??WEBGPU_SCENE_FOG,0);
  putWebGPUScene3(output,40,scene.sun??WEBGPU_SCENE_SUN,scene.sunVisibility??1);
  putWebGPUScene4(output,44,scene.winter??0,scene.night??0,scene.flat??0,scene.terrain??0);
  putWebGPUScene4(output,48,scene.quality??2,scene.time??0,scene.opacity??1,scene.fogEnabled??1);
  putWebGPUScene4(output,52,scene.viewDistance??100,scene.underwater??0,scene.shadowOn??0,scene.shadowTexel??1);
  putWebGPUScene4(output,56,scene.atlasReady??0,scene.atlasSide??1,contacts.length,scene.authoredMaterialLayers??0);
  for(let i=0;i<6;i++)putWebGPUSceneVector(output,60+i*4,4,wakes[i]??WEBGPU_SCENE_NO_WAKE);
  for(let i=0;i<contacts.length;i++)putWebGPUSceneVector(output,84+i*4,4,contacts[i]);
  output.fill(0,84+contacts.length*4);
  return output;
}
