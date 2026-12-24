// Геометрія предметів підбирання та відображення гільз.
'use strict';

const battleItemModels = new Map();
function installBattleItemModel(kind, parts) {
  const data = [];
  let minX = Infinity, maxX = -Infinity, minY=Infinity, maxY=-Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const part of parts) {
    for (const [normal, points] of facesMeshPrimitives(part.shape)) {
      const n = [normal[0] / part.w, normal[1] / part.h, normal[2] / part.d];
      const length = Math.hypot(...n) || 1;
      const worldNormal = n.map(v => v / length);
      // Завантажувач спорядження триангулює авторську сітку; старі чотирикутники підтримуються для спільного каталогу, не для процедурної підміни.
      for (const index of points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
        const p = points[index], x = part.x + (p[0] + .5) * part.w,
          y = part.y + (p[1] + .5) * part.h, z = part.z + (p[2] + .5) * part.d;
        data.push(x, y, z, ...worldNormal, ...part.c);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY=Math.min(minY,y);maxY=Math.max(maxY,y);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
    }
  }
  if (!data.length || !data.every(Number.isFinite)) throw Error('Missing battle item GLB: ' + kind);
  battleItemModels.set(kind, { vertices: data, cx: (minX + maxX) / 2, cy:(minY+maxY)/2, cz: (minZ + maxZ) / 2 });
}
function appendBattleItemModel(m, kind, x, y, z, yaw = 0) {
  const { vertices: v, cx, cz } = battleItemModels.get(kind);
  const co = Math.cos(yaw), si = Math.sin(yaw);
  for (let i = 0; i < v.length; i += 9) {
    const px = v[i] - cx, pz = v[i + 2] - cz;
    m.data.push(x + cx + px * co + pz * si, y + v[i + 1], z + cz - px * si + pz * co,
      v[i + 3] * co + v[i + 5] * si, v[i + 4], -v[i + 3] * si + v[i + 5] * co,
      v[i + 6], v[i + 7], v[i + 8]);
  }
}
function appendCasingModel(m,c) {
  const model=battleItemModels.get('casing');
  if(!model)return;
  const {vertices:v,cx,cy,cz}=model, A=debrisAxes(c.rotation237);
  for(let i=0;i<v.length;i+=9){
    const x=v[i]-cx,y=v[i+1]-cy,z=v[i+2]-cz;
    const nx=v[i+3],ny=v[i+4],nz=v[i+5];
    for(let k=0;k<3;k++)m.data.push(c.p[k]+A[0][k]*x+A[1][k]*y+A[2][k]*z);
    for(let k=0;k<3;k++)m.data.push(A[0][k]*nx+A[1][k]*ny+A[2][k]*nz);
    m.data.push(v[i+6],v[i+7],v[i+8]);
  }
}
const uploadBeforePickupModels = upload;
upload = function (m) {
  if (m === dynamic && state !== 'menu' && cfg.quality > 0) {
    for (let c of combatFeedbackState.casings) {
      if (!player || Math.hypot(c.x - player.x, c.z - player.z) > 12) continue;
      appendCasingModel(m,c);
    }
  }
  return uploadBeforePickupModels(m);
};
