// Спільний формат геометрії для нативного WebGPU.
// Логіка матеріалів і позицій не залежить від графічного API.
'use strict';
function terrainMaterialStreams(ids, transform) {
  if (!ids.some(id=>id>=32)) return {materialIds:ids,localUV:null};
  const localUV=new Float32Array(ids.length*6), materialIds=new Float32Array(ids);
  for(let i=0;i<ids.length;i+=6){
    const affine=transform(ids[i]);
    if(!affine)continue;
    materialIds.fill(32+ids[i]%32,i,i+6);
    for(let j=0;j<6;j++)localUV.set(affine,(i+j)*6);
  }
  return {materialIds,localUV};
}
// Звичайні трансформовані вершини й кешовані пози використовують один упорядкований потік. Додаткове зміщення стосується лише координат пози.
function copyBattleVertexRuns(target,runs,tail){
  let offset=0;
  for(const r of runs){
    if(r.data){
      target.set(r.data,offset);offset+=r.data.length;
    }else{
      const v=r.vertices;
      target.set(v,offset);
      // Абсолютні координати готового меша вже містяться у буфері.
      if(r.dx!==0||r.dy!==0||r.dz!==0) for(let i=0,j=offset;i<v.length;i+=9,j+=9){
        target[j]=v[i]+r.dx;target[j+1]=v[i+1]+r.dy;target[j+2]=v[i+2]+r.dz;
      }
      offset+=v.length;
    }
  }
  target.set(tail,offset);
}
// Нульові проміжки UV зберігають відповідність індексів вершин деталей без текстури.
function packBattleUVRuns(runs,tail,floats,record,storage=null){
  const used=runs.some(r=>r.data?record(r.data)?.used:r.uv?.length)||record(tail)?.used;
  if(!used||!floats)return null;
  const need=floats/3;
  if(!storage||storage.length<need)storage=new Float32Array(2**Math.ceil(Math.log2(Math.max(need,1024))));
  let offset=0;
  // Заповнені пози не потрібно обнуляти повторно перед перезаписом. Очищаємо тільки справжні проміжки UV.
  const copy=(data,count)=>{
    const written=Math.min(data?.length??0,count);
    if(written)storage.set(data.subarray(0,written),offset);
    if(written<count)storage.fill(0,offset+written,offset+count);
    offset+=count;
  };
  const copyRaw=data=>{
    const rec=record(data),count=data.length/3;
    copy(rec?.used?rec.buf.subarray(0,Math.min(rec.used,count)):null,count);
  };
  for(const r of runs){
    if(r.data)copyRaw(r.data);
    else copy(r.uv,r.vertices.length/3);
  }
  copyRaw(tail);
  return storage;
}
// Виключаємо суцільний діапазон вершин, що не відкидають тінь, із проходу тіней.
function battleShadowRanges(count,start=0,end=0){
  if(!Number.isInteger(count)||count<0||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<0||start>count||end>count)
    throw new RangeError("Invalid shadow vertex range");
  return (end>start?[[0,start],[end,count-end]]:[[0,count]]).filter(range=>range[1]>0);
}

// Загальні примітиви, буфер сітки та матричне множення.
function mesh(persistent = false) {
  return { data: [], count: 0, persistent };
}
const faces = [];
function box(m, x, y, z, w, h, d, c, mask = null, angle = 0, center = null) {
  let co = Math.cos(angle),
    si = Math.sin(angle),
    cx = center ? center[0] : x + w / 2,
    cz = center ? center[1] : z + d / 2;
  for (let f = 0; f < 6; f++) {
    if (mask && !mask[f]) continue;
    let [n, p] = faces[f],
      nx = n[0] * co + n[2] * si,
      nz = -n[0] * si + n[2] * co;
    for (let k of [0, 1, 2, 0, 2, 3]) {
      let a = p[k],
        px = x + a[0] * w - cx,
        pz = z + a[2] * d - cz;
      m.data.push(cx + px * co + pz * si, y + a[1] * h, cz - px * si + pz * co, nx, n[1], nz, ...c);
    }
  }
}
function mul(a, b) {
  let r = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 4; k++) r[c * 4 + row] += a[k * 4 + row] * b[c * 4 + k];
  return r;
}
