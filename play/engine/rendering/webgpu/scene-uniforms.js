"use strict";
// Спільний формат uniform-даних шейдера світу й кодування команд малювання.
const WEBGPU_SCENE_BYTES = 464;
const WEBGPU_SCENE_IDENTITY = Object.freeze([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function packWebGPUScene(scene, output = new Float32Array(WEBGPU_SCENE_BYTES / 4)) {
  if (!(output instanceof Float32Array) || output.length !== WEBGPU_SCENE_BYTES / 4) throw new TypeError("Invalid scene buffer");
  function put(offset, length, values) {
    if (values.length !== length) throw new RangeError("Invalid scene vector");
    for (let i = 0; i < length; i++) {
      if (!Number.isFinite(values[i])) throw new RangeError("Non-finite scene uniform");
      output[offset + i] = values[i];
    }
  }
  const wakes = scene.wakes ?? [];
  const contacts = scene.contacts ?? [];
  if (wakes.length > 6 || contacts.length > 8) throw new RangeError("Too many scene effects");
  output.fill(0);
  put(0,16,scene.vp ?? WEBGPU_SCENE_IDENTITY);
  put(16,16,scene.light ?? WEBGPU_SCENE_IDENTITY);
  put(32,4,[...(scene.eye ?? [0,0,0]),scene.nightAtmosphere ?? 0]);
  put(36,4,[...(scene.fog ?? [.74,.86,.95]),0]);
  put(40,4,[...(scene.sun ?? [.4,.8,.3]),scene.sunVisibility ?? 1]);
  put(44,4,[scene.winter ?? 0,scene.night ?? 0,scene.flat ?? 0,scene.terrain ?? 0]);
  put(48,4,[scene.quality ?? 2,scene.time ?? 0,scene.opacity ?? 1,scene.fogEnabled ?? 1]);
  put(52,4,[scene.viewDistance ?? 100,scene.underwater ?? 0,scene.shadowOn ?? 0,scene.shadowTexel ?? 1]);
  put(56,4,[scene.atlasReady ?? 0,scene.atlasSide ?? 1,contacts.length,scene.authoredMaterialLayers ?? 0]);
  for (let i=0;i<6;i++) put(60+i*4,4,wakes[i] ?? [0,0,-1,0]);
  for (let i=0;i<contacts.length;i++) put(84+i*4,4,contacts[i]);
  return output;
}
