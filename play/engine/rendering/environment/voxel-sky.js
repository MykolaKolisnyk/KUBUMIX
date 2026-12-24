// Відображення воксельного неба.

'use strict';

const voxelSky = (() => {
  const tile = 384, clouds = [];
  let packed = new Float32Array(0);
  // Геометрія неба, палітра й розташування зберігаються виключно в GLB.
  function installSkyModels(models) {
    const data = [];
    clouds.splice(0, clouds.length, ...models);
    for (const cloud of clouds)for (const face of cloud.faces) {
      for (const k of face.pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2])data.push(...face.pts[k], ...face.c);
    }
    packed = new Float32Array(data);
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const wind = (seconds) => [
    (((seconds * 0.85) % tile) + tile) % tile,
    (((seconds * 0.21) % tile) + tile) % tile
  ];
  function offsets(eye, seconds) {
    const w = wind(seconds),
      cx = Math.floor((eye[0] - w[0]) / tile),
      cz = Math.floor((eye[2] - w[1]) / tile),
      out = [];
    for (let z = cz - 1; z <= cz + 1; z++)
      for (let x = cx - 1; x <= cx + 1; x++) out.push([x * tile + w[0], 0, z * tile + w[1]]);
    return out;
  }
  function basis(yaw, pitch, roll, zoom, W, H, fov = 70) {
    let sy = Math.sin(yaw),
      cy = Math.cos(yaw),
      sp = Math.sin(pitch),
      cp = Math.cos(pitch),
      cr = Math.cos(roll),
      sr = Math.sin(roll),
      r = [cy, 0, sy],
      u = [-sy * sp, cp, cy * sp];
    return {
      r: r.map((v, i) => v * cr + u[i] * sr),
      u: u.map((v, i) => v * cr - r[i] * sr),
      f: [sy * cp, sp, -cy * cp],
      focus:
        H /
        (2 * Math.tan(((fov / zoom) * Math.PI) / 360)),
      W,
      H
    };
  }
  function project(p, b) {
    const d = dot(p, b.f);
    return [b.W / 2 + (b.focus * dot(p, b.r)) / d, b.H / 2 - (b.focus * dot(p, b.u)) / d, d];
  }
  return {
    clouds,
    get data() {
      return packed;
    },
    installSkyModels,
    offsets,
    basis,
    project,
    dot
  };
})();
