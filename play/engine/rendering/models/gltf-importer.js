// Спільний імпорт glTF 2.0 / GLB. Дані моделі належать авторським ресурсам;
// підсистеми рендеру отримують їх через один декодер (без генерації геометрії).
'use strict';
const glbDocuments = new WeakMap();
function openGLB(buffer, label = 'GLB') {
  // ArrayBuffer from fetch or an explicit file import. Never loads external URIs itself.
  if (!(buffer instanceof ArrayBuffer)) throw new TypeError(label + ': expected ArrayBuffer');
  const cached = glbDocuments.get(buffer);
  if (cached) return cached;
  const d = new DataView(buffer);
  const fail = (reason) => { throw Error(label + ': ' + reason); };
  if (buffer.byteLength < 20 || d.getUint32(0, true) !== 0x46546c67 ||
      d.getUint32(4, true) !== 2 || d.getUint32(8, true) !== buffer.byteLength)
    fail('invalid GLB header');
  let json = null, base = 0, binaryLength = 0, offset = 12, index = 0, hasBin = false;
  while (offset < buffer.byteLength) {
    if (offset + 8 > buffer.byteLength) fail('truncated chunk');
    const length = d.getUint32(offset, true), type = d.getUint32(offset + 4, true), start = offset + 8;
    if (length % 4 || start + length > buffer.byteLength) fail('invalid chunk length');
    if (index === 0) {
      if (type !== 0x4e4f534a || !length) fail('JSON must be first');
      try { json = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(new Uint8Array(buffer, start, length))); }
      catch (_) { fail('invalid JSON'); }
    } else if (type === 0x004e4942) {
      if (hasBin || index !== 1) fail('duplicate or misplaced BIN chunk');
      hasBin = true; base = start; binaryLength = length;
    } else if (type === 0x4e4f534a) fail('duplicate JSON chunk');
    offset = start + length; index++;
  }
  if (!json || json.asset?.version !== '2.0' || (json.asset.minVersion && json.asset.minVersion !== '2.0'))
    fail('unsupported glTF version');
  const declared = json.buffers?.[0];
  if (hasBin && (!declared || declared.uri !== undefined || !Number.isSafeInteger(declared.byteLength) ||
      declared.byteLength < 0 || declared.byteLength > binaryLength || binaryLength - declared.byteLength > 3))
    fail('invalid embedded buffer');
  if (declared && declared.uri === undefined && !hasBin) fail('missing embedded buffer');
  const doc = Object.freeze({buffer, json, view:d, base, binaryLength, hasBin});
  glbDocuments.set(buffer, doc);
  return doc;
}
const gltfComponents = Object.freeze({
  5120: {width:1, read:'getInt8', type:Int8Array, signed:true, max:127},
  5121: {width:1, read:'getUint8', type:Uint8Array, max:255},
  5122: {width:2, read:'getInt16', type:Int16Array, signed:true, max:32767},
  5123: {width:2, read:'getUint16', type:Uint16Array, max:65535},
  5125: {width:4, read:'getUint32', type:Uint32Array, max:4294967295},
  5126: {width:4, read:'getFloat32', type:Float32Array, float:true}
});
const gltfDimensions = Object.freeze({SCALAR:[1,1],VEC2:[2,1],VEC3:[3,1],VEC4:[4,1],MAT2:[2,2],MAT3:[3,3],MAT4:[4,4]});
function glbBufferView(g, d, base, index) {
  const v = g.bufferViews?.[index], o = v?.byteOffset ?? 0, n = v?.byteLength;
  const cap = g.buffers?.[0]?.byteLength;
  if (!v || v.buffer !== 0 || g.buffers?.[0]?.uri !== undefined ||
      !Number.isSafeInteger(o) || o < 0 || !Number.isSafeInteger(n) || n < 1 ||
      !Number.isSafeInteger(cap) || o+n > cap || base+o+n > d.byteLength)
    throw Error('Invalid GLB buffer view ' + index);
  return {v,start:base+o,length:n};
}
function gltfAccessorShape(type, component) {
  const dim = gltfDimensions[type], c = gltfComponents[component];
  if (!dim || !c) throw Error('Unsupported GLB accessor type');
  const [rows, columns]=dim, columnBytes=rows*c.width,
    columnStride=columns>1 ? Math.ceil(columnBytes/4)*4 : columnBytes;
  const offsets=Array.from({length:rows*columns},(_,i)=>Math.floor(i/rows)*columnStride+(i%rows)*c.width);
  return {c,count:rows*columns,offsets,elementBytes:columnStride*columns};
}
function gltfViewLayout(g,d,base,index,byteOffset,count,shape,allowStride=true) {
  const {v,start,length}=glbBufferView(g,d,base,index);
  const stride=allowStride ? (v.byteStride ?? shape.elementBytes) : shape.elementBytes;
  if ((!allowStride && v.byteStride !== undefined) || !Number.isSafeInteger(byteOffset) || byteOffset<0 ||
      !Number.isSafeInteger(count) || count<1 || !Number.isSafeInteger(stride) || stride<shape.elementBytes ||
      stride % shape.c.width || byteOffset % shape.c.width ||
      (start+byteOffset)%shape.c.width ||
      byteOffset+(count-1)*stride+shape.elementBytes>length) throw Error('Invalid GLB accessor bounds');
  return {start:start+byteOffset,stride};
}
function gltfAccessorLayout(g,d,base,index) {
  const a=g.accessors?.[index];
  if (!a || !Number.isSafeInteger(a.count) || a.count<1) throw Error('Invalid GLB accessor '+index);
  const shape=gltfAccessorShape(a.type,a.componentType), pos=a.bufferView===undefined?null:
    gltfViewLayout(g,d,base,a.bufferView,a.byteOffset??0,a.count,shape);
  if (!pos && !a.sparse) {
    if (a.byteOffset) throw Error('Missing GLB accessor data');
  }
  return {a,shape,pos};
}
const gltfNativeLittleEndian = new Uint16Array(Uint8Array.of(1,0).buffer)[0] === 1;
function readGLBAccessor(g,d,base,index,normalized=true) {
  const {a,shape,pos}=gltfAccessorLayout(g,d,base,index), {c,count,offsets}=shape;
  // Щільні скалярні та векторні accessor-и: використовуємо перевірений
  // typed view без окремого виклику DataView для кожної компоненти.
  // Нормалізація, sparse, міжрядковий stride та матриці лишаються
  // на універсальному шляху; результат, як і раніше, незалежні масиви.
  if (gltfNativeLittleEndian && pos && !a.sparse &&
      (!normalized || !a.normalized || c.float) &&
      pos.stride === shape.elementBytes && shape.elementBytes === count*c.width &&
      (a.type === 'SCALAR' || a.type === 'VEC2' || a.type === 'VEC3' || a.type === 'VEC4') &&
      (d.byteOffset+pos.start)%c.width === 0) {
    const source = new c.type(d.buffer,d.byteOffset+pos.start,a.count*count);
    if (count === 1) return Array.from(source);
    const out = new Array(a.count);
    if (count === 2) {
      for (let i=0,j=0;i<out.length;i++,j+=2) out[i]=[source[j],source[j+1]];
    } else if (count === 3) {
      for (let i=0,j=0;i<out.length;i++,j+=3) out[i]=[source[j],source[j+1],source[j+2]];
    } else {
      for (let i=0,j=0;i<out.length;i++,j+=4) out[i]=[source[j],source[j+1],source[j+2],source[j+3]];
    }
    return out;
  }

  const norm = value => normalized && a.normalized && !c.float ?
    (c.signed?Math.max(-1,value/c.max):value/c.max) : value;
  const get = (at) => norm(d[c.read](at,true));
  const value = (start) => count===1 ? get(start) : offsets.map(off=>get(start+off));
  const out=Array.from({length:a.count},(_,i)=>pos?value(pos.start+i*pos.stride)
    : count===1?0:Array(count).fill(0));
  if (a.sparse) {
    const s=a.sparse, it=s.indices?.componentType;
    if (!Number.isSafeInteger(s.count) || s.count<1 || s.count>a.count || ![5121,5123,5125].includes(it))
      throw Error('Invalid sparse accessor');
    const ishape=gltfAccessorShape('SCALAR',it), ir=gltfViewLayout(g,d,base,s.indices.bufferView,s.indices.byteOffset??0,s.count,ishape,false);
    const vr=gltfViewLayout(g,d,base,s.values.bufferView,s.values.byteOffset??0,s.count,shape,false);
    let prev=-1;
    for(let i=0;i<s.count;i++) {
      const at=d[ishape.c.read](ir.start+i*ir.stride,true);
      if(at<=prev || at>=a.count) throw Error('Invalid sparse index');
      out[at]=value(vr.start+i*vr.stride);prev=at;
    }
  }
  return out;
}
// Packed typed views for existing fast animation/skin path; retain strict validation and zero-copy.
function packedGLBAccessor(g,d,base,index) {
  const {a,shape,pos}=gltfAccessorLayout(g,d,base,index), {c,count,elementBytes}=shape;
  if (!pos || a.normalized || a.sparse || g.bufferViews[a.bufferView].byteStride ||
      elementBytes!==count*c.width || pos.start%c.width) throw Error('Expected packed GLB accessor');
  return new c.type(d.buffer,d.byteOffset+pos.start,a.count*count);
}
// Common compatibility adapter: the established voxel renderer consumes raw integer IDs/coordinates.
function modelAccessor(glb,dv,base,index) { return readGLBAccessor(glb,dv,base,index,false); }

// GLB scene transforms use column-major matrices. Pose components consume this same implementation.
const matrixIdentity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function multiplyTransformMatrices(a,b) {
  return Array.from({length:16},(_,i)=>{const row=i%4,col=i-row;
    return a[row]*b[col]+a[row+4]*b[col+1]+a[row+8]*b[col+2]+a[row+12]*b[col+3];});
}
function nodeMatrix(node) {
  if(node.matrix)return node.matrix;
  const [x,y,z,w]=node.rotation||[0,0,0,1],[sx,sy,sz]=node.scale||[1,1,1],[a,b,c]=node.translation||[0,0,0];
  return [(1-2*y*y-2*z*z)*sx,2*(x*y+w*z)*sx,2*(x*z-w*y)*sx,0,
    2*(x*y-w*z)*sy,(1-2*x*x-2*z*z)*sy,2*(y*z+w*x)*sy,0,
    2*(x*z+w*y)*sz,2*(y*z-w*x)*sz,(1-2*x*x-2*y*y)*sz,0,a,b,c,1];
}
function transformPointByMatrix(m,v) {
  return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];
}
function gltfSceneNodes(doc, scene = doc.json.scene ?? 0) {
  const g=doc.json, result=[], visited=new Set(), active=new Set();
  if (!g.scenes?.[scene]) throw Error('Invalid GLB scene');
  const visit=(i,parent,matrix)=>{
    if (active.has(i) || visited.has(i) || !g.nodes?.[i]) throw Error('Invalid GLB node hierarchy');
    const node=g.nodes[i], local=nodeMatrix(node);
    if(local.length!==16 || !local.every(Number.isFinite))throw Error('Invalid GLB node transform');
    const world=multiplyTransformMatrices(matrix,local);
    active.add(i);visited.add(i);result.push({index:i,parent,name:node.name??'',mesh:node.mesh,skin:node.skin,
      matrix:world,extras:node.extras,weights:node.weights});
    for(const j of node.children||[])visit(j,i,world);
    active.delete(i);
  };
  for(const i of g.scenes[scene].nodes||[])visit(i,null,matrixIdentity);
  return result;
}
function gltfImage(doc,index) {
  const image=doc.json.images?.[index];
  if(!image)throw Error('Missing GLB image '+index);
  if(image.bufferView===undefined)throw Error('Select embedded images when exporting a GLB');
  const {start,length}=glbBufferView(doc.json,doc.view,doc.base,image.bufferView);
  if(!['image/png','image/jpeg','image/webp','image/ktx2'].includes(image.mimeType))throw Error('Unsupported GLB image');
  return {name:image.name??'',mimeType:image.mimeType,bytes:new Uint8Array(doc.buffer,start,length)};
}
function gltfTexture(doc,info) {
  if(!info)return null;
  const g=doc.json,t=g.textures?.[info.index];
  if(!t)throw Error('Missing GLB texture');
  const source=t.extensions?.EXT_texture_webp?.source??t.extensions?.KHR_texture_basisu?.source??t.source;
  if(!Number.isInteger(source) || !g.images?.[source])throw Error('Missing GLB texture image');
  return {source,texCoord:info.extensions?.KHR_texture_transform?.texCoord??info.texCoord??0,
    transform:info.extensions?.KHR_texture_transform??null,sampler:t.sampler===undefined?null:g.samplers?.[t.sampler]??null,
    scale:info.scale??1,strength:info.strength??1};
}
function gltfMaterial(doc,index) {
  const m=index===undefined?{}:doc.json.materials?.[index];
  if(!m)throw Error('Missing GLB material '+index);
  const p=m.pbrMetallicRoughness||{};
  return {name:m.name??'',baseColorFactor:p.baseColorFactor??[1,1,1,1],
    metallicFactor:p.metallicFactor??1,roughnessFactor:p.roughnessFactor??1,
    emissiveFactor:m.emissiveFactor??[0,0,0],alphaMode:m.alphaMode??'OPAQUE',alphaCutoff:m.alphaCutoff??.5,
    doubleSided:!!m.doubleSided,unlit:!!m.extensions?.KHR_materials_unlit,
    textures:{baseColor:gltfTexture(doc,p.baseColorTexture),metallicRoughness:gltfTexture(doc,p.metallicRoughnessTexture),
      normal:gltfTexture(doc,m.normalTexture),occlusion:gltfTexture(doc,m.occlusionTexture),
      emissive:gltfTexture(doc,m.emissiveTexture)},extras:m.extras,extensions:m.extensions};
}
function gltfPrimitive(doc,meshIndex,primitiveIndex=0) {
  const p=doc.json.meshes?.[meshIndex]?.primitives?.[primitiveIndex];
  if(!p || p.attributes?.POSITION===undefined)throw Error('Invalid GLB primitive');
  const get=i=>readGLBAccessor(doc.json,doc.view,doc.base,i);
  const attributes=Object.fromEntries(Object.entries(p.attributes).map(([name,i])=>[name,get(i)]));
  const indices=p.indices===undefined?null:readGLBAccessor(doc.json,doc.view,doc.base,p.indices,false);
  return {mode:p.mode??4,attributes,indices,material:gltfMaterial(doc,p.material),
    targets:(p.targets||[]).map(t=>Object.fromEntries(Object.entries(t).map(([name,i])=>[name,get(i)]))),extras:p.extras};
}
function gltfAnimation(doc,index) {
  const a=doc.json.animations?.[index];if(!a)throw Error('Missing GLB animation');
  const get=i=>readGLBAccessor(doc.json,doc.view,doc.base,i);
  const samplers=a.samplers.map(s=>{const time=get(s.input),value=get(s.output);
    if(!time.every((v,i)=>Number.isFinite(v)&&v>=0&&(!i||v>time[i-1])))throw Error('Unordered animation frames');
    return {interpolation:s.interpolation??'LINEAR',time,value};});
  const channels=a.channels.map(c=>{
    if(!samplers[c.sampler] || !doc.json.nodes?.[c.target?.node] || !['translation','rotation','scale','weights'].includes(c.target.path))
      throw Error('Invalid GLB animation channel');
    return {sampler:c.sampler,node:c.target.node,path:c.target.path};});
  return {name:a.name??'',samplers,channels};
}
function gltfSkin(doc,index) {
  const s=doc.json.skins?.[index];if(!s||!s.joints?.length)throw Error('Invalid GLB skin');
  return {name:s.name??'',joints:s.joints.slice(),skeleton:s.skeleton,
    inverseBindMatrices:s.inverseBindMatrices===undefined?null:readGLBAccessor(doc.json,doc.view,doc.base,s.inverseBindMatrices)};
}
// One model data interface: authoring/import tools can use it without game category-specific adapters.
// Rendering a model still requires the engine's material/scene binding, not parsing geometry a second time.
const KUBUMIXModelImporter = Object.freeze({
  open:openGLB, scene:gltfSceneNodes, primitive:gltfPrimitive, material:gltfMaterial, image:gltfImage,
  animation:gltfAnimation, skin:gltfSkin, accessor:(doc,index,normalized=true)=>readGLBAccessor(doc.json,doc.view,doc.base,index,normalized)
});

// Low-level GLB skeletal playback; same importer, no separate decoder.
// Низькорівневий програвач glTF: читає вершини, скелет, ваги та анімації з GLB. Не створює деталі
// персонажа з примітивів.

'use strict';
// Пряме скелетне відтворення glTF 2.0 авторських трикутних скінів KUBUMIX. Позиції, нормалі, кольори, суглоби та ваги надходять із GLB без генерації сітки.
(function (root) {
  function multiply(a, b, o = new Float64Array(16)) {
    for (let c = 0; c < 16; c += 4) {
      const x = b[c], y = b[c + 1], z = b[c + 2], w = b[c + 3];
      for (let r = 0; r < 4; r++)
        o[c + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w;
    }
    return o;
  }
  function trs(t, q, s, out = new Float64Array(16)) {
    let [x, y, z, w] = q;
    const l = Math.hypot(x, y, z, w) || 1;
    x /= l;
    y /= l;
    z /= l;
    w /= l;
    out[0] = (1 - 2 * (y * y + z * z)) * s[0];
    out[1] = 2 * (x * y + z * w) * s[0];
    out[2] = 2 * (x * z - y * w) * s[0];
    out[3] = 0;
    out[4] = 2 * (x * y - z * w) * s[1];
    out[5] = (1 - 2 * (x * x + z * z)) * s[1];
    out[6] = 2 * (y * z + x * w) * s[1];
    out[7] = 0;
    out[8] = 2 * (x * z + y * w) * s[2];
    out[9] = 2 * (y * z - x * w) * s[2];
    out[10] = (1 - 2 * (x * x + y * y)) * s[2];
    out[11] = 0;
    out[12] = t[0];
    out[13] = t[1];
    out[14] = t[2];
    out[15] = 1;
    return out;
  }
  function normalMatrix(m, out) {
    const a = m[0], b = m[1], c = m[2],
      d = m[4], e = m[5], f = m[6],
      g = m[8], h = m[9], i = m[10];
    const det = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e);
    if (Math.abs(det) < 1e-12) throw Error('Singular joint transform');
    out[0] = (e * i - f * h) / det;
    out[1] = (f * g - d * i) / det;
    out[2] = (d * h - e * g) / det;
    out[3] = (c * h - b * i) / det;
    out[4] = (a * i - c * g) / det;
    out[5] = (b * g - a * h) / det;
    out[6] = (b * f - c * e) / det;
    out[7] = (c * d - a * f) / det;
    out[8] = (a * e - b * d) / det;
    return out;
  }
  // Читаємо ключові кадри прямо з accessor GLB без створення двох підмасивів і тимчасових масивів на канал. Одна інтерполяція для вибраних і змішаних поз.
  function interpolate(a, b, t, rotation, ai = 0, bi = 0) {
    if (!rotation) {
      const x = a[ai], y = a[ai + 1], z = a[ai + 2];
      return [
        x + (b[bi] - x) * t,
        y + (b[bi + 1] - y) * t,
        z + (b[bi + 2] - z) * t
      ];
    }
    const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3];
    let bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
    let dot = 0 + ax * bx + ay * by + az * bz + aw * bw;
    if (dot < 0) {
      bx = -bx;
      by = -by;
      bz = -bz;
      bw = -bw;
      dot = -dot;
    }
    dot = Math.min(1, dot);
    let f = 1 - t, g = t;
    if (dot < 0.9995) {
      const angle = Math.acos(dot), sin = Math.sin(angle);
      f = Math.sin((1 - t) * angle) / sin;
      g = Math.sin(t * angle) / sin;
    }
    const x = ax * f + bx * g, y = ay * f + by * g,
      z = az * f + bz * g, w = aw * f + bw * g,
      l = Math.hypot(x, y, z, w) || 1;
    return [x / l, y / l, z / l, w / l];
  }
  // Перевіряє контейнер GLB і будує читачі бінарних масивів. Зберігає геометрію в типізованих масивах для
  // швидкого відтворення.
  function parse(buffer) {
    const {view:d,base,json:g}=openGLB(buffer, 'Skinned model');
    if (g.buffers?.length !== 1 || g.buffers[0].uri || g.skins?.length !== 1)
      throw Error('Expected one embedded skin');
    const cache = new Map();
    function acc(id) {
      if (cache.has(id)) return cache.get(id);
      const out = packedGLBAccessor(g,d,base,id);
      cache.set(id, out);
      return out;
    }
    const nodes = g.nodes,
      parents = new Int32Array(nodes.length).fill(-1);
    nodes.forEach((node, i) =>
      (node.children || []).forEach((j) => {
        if (parents[j] !== -1) throw Error('Multiple parents');
        parents[j] = i;
      })
    );
    const skin = g.skins[0],
      bind = acc(skin.inverseBindMatrices);
    if (bind.length !== skin.joints.length * 16) throw Error('Invalid inverse bind matrices');
    const parts = [], usedJoints = new Set();
    let count = 0;
    for (const node of nodes) {
      if (node.mesh === undefined) continue;
      if (node.skin !== 0 || node.matrix || node.translation || node.rotation || node.scale)
        throw Error('Unsupported mesh transform');
      for (const p of g.meshes[node.mesh].primitives) {
        if (p.mode !== undefined && p.mode !== 4) throw Error('Expected triangles');
        const a = p.attributes,
          pos = acc(a.POSITION),
          norm = acc(a.NORMAL),
          color = acc(a.COLOR_0),
          joint = acc(a.JOINTS_0),
          weight = acc(a.WEIGHTS_0),
          uv = acc(a.TEXCOORD_0),
          n = pos.length / 3,
          indices = p.indices === undefined ? null : acc(p.indices);
        if (
          norm.length !== pos.length ||
          color.length !== pos.length ||
          joint.length !== n * 4 ||
          weight.length !== n * 4 ||
          uv.length !== n * 2 ||
          (indices?.length ?? n) % 3
        )
          throw Error('Invalid mesh attributes');
        for (let i = 0; i < n; i++) {
          let sum = 0;
          for (let j = 0; j < 4; j++) {
            if (joint[i * 4 + j] >= skin.joints.length || weight[i * 4 + j] < 0)
              throw Error('Invalid skin weight');
            sum += weight[i * 4 + j];
            if (weight[i * 4 + j] > 0) usedJoints.add(joint[i * 4 + j]);
          }
          if (Math.abs(sum - 1) > 1e-4) throw Error('Unnormalized skin weight');
        }
        if (indices && indices.some((i) => i >= n)) throw Error('Invalid mesh indices');
        const rigidJoint = joint[0];
        let rigid = true;
        for (let i = 0; i < n; i++) {
          if (
            joint[i * 4] !== rigidJoint ||
            weight[i * 4] !== 1 ||
            weight[i * 4 + 1] ||
            weight[i * 4 + 2] ||
            weight[i * 4 + 3]
          ) {
            rigid = false;
            break;
          }
        }
        // Жорстка деталь GLB часто повторює нормаль на сотнях вершин. Зберігаємо точні значення й використовуємо трансформовану нормаль повторно без зміни топології чи інтерполяції.
        let normalGroups = null;
        if (rigid && n >= 96) {
          const ids = new Uint32Array(n), values = [], lut = new Map();
          for (let i = 0; i < n; i++) {
            const j = i * 3, x = norm[j], y = norm[j + 1], z = norm[j + 2];
            const key = (Object.is(x, -0) ? '-0' : x) + '|' +
              (Object.is(y, -0) ? '-0' : y) + '|' + (Object.is(z, -0) ? '-0' : z);
            let id = lut.get(key);
            if (id === undefined) {
              id = values.length / 3;
              lut.set(key, id);
              values.push(x, y, z);
            }
            ids[i] = id;
          }
          if (values.length / 3 <= n / 4)
            normalGroups = { ids, values: new Float32Array(values), transformed: new Float64Array(values.length) };
        }
        parts.push({
          normalGroups,
          name: node.name,
          pos,
          norm,
          color,
          joint,
          weight,
          uv,
          indices,
          rigidJoint: rigid ? rigidJoint : null
        });
        count += indices?.length ?? n;
      }
    }
    // Один робочий буфер для індексованих жорстких деталей; спільні вершини трансформуються один раз без зміни порядку трикутників.
    const indexedScratch = new Float32Array(count >= 12000 ? parts.reduce((max, p) =>
      p.rigidJoint !== null && p.indices && p.indices.length >= 96 &&
      p.indices.length >= p.pos.length / 3 * 1.35
        ? Math.max(max, p.pos.length * 3) : max, 0) : 0);
    const clips = new Map();
    for (const a of g.animations || []) {
      let duration = 0;
      const channels = a.channels.map((c) => {
        const s = a.samplers[c.sampler],
          path = c.target.path,
          time = acc(s.input),
          values = acc(s.output),
          k = path === 'rotation' ? 4 : 3;
        if (
          !['translation', 'rotation', 'scale'].includes(path) ||
          !['LINEAR', 'STEP', undefined].includes(s.interpolation) ||
          !time.length ||
          values.length !== time.length * k
        )
          throw Error('Unsupported animation');
        for (let i = 1; i < time.length; i++) if (time[i] <= time[i - 1]) throw Error('Unordered animation');
        duration = Math.max(duration, time[time.length - 1]);
        return { node: c.target.node, path, time, values, k, step: s.interpolation === 'STEP' };
      });
      clips.set(a.name, { duration, channels });
    }
    // Обчислює локальні трансформації вузлів на потрібному часі кліпу. Між ключовими кадрами
    // інтерполюються переміщення, масштаб і обертання.
    function pose(clip, t, loop = true) {
      const poses = nodes.map((n) => ({
        translation: n.translation || [0, 0, 0],
        rotation: n.rotation || [0, 0, 0, 1],
        scale: n.scale || [1, 1, 1]
      }));
      if (clip !== null && clip !== undefined) {
        const a = clips.get(clip);
        if (!a) throw Error('Unknown clip: ' + clip);
        t =
          loop && a.duration > 0
            ? ((t % a.duration) + a.duration) % a.duration
            : Math.max(0, Math.min(t, a.duration));
        for (const c of a.channels) {
          let lo = 0,
            hi = c.time.length - 1;
          if (t <= c.time[0]) hi = 0;
          else if (t >= c.time[hi]) lo = hi;
          else
            while (hi - lo > 1) {
              const mid = (hi + lo) >> 1;
              if (c.time[mid] <= t) lo = mid;
              else hi = mid;
            }
          const f = hi === lo || c.step ? 0 : (t - c.time[lo]) / (c.time[hi] - c.time[lo]);
          poses[c.node][c.path] = interpolate(
            c.values, c.values, f, c.path === 'rotation', lo * c.k, hi * c.k
          );
        }
      }
      return poses;
    }
    function blendPoses(a, b, f) {
      if (a.length !== nodes.length || b.length !== nodes.length || !Number.isFinite(f))
        throw Error('Invalid pose blend');
      f = Math.max(0, Math.min(1, f));
      return a.map((p, i) => ({
        translation: interpolate(p.translation, b[i].translation, f, false),
        rotation: interpolate(p.rotation, b[i].rotation, f, true),
        scale: interpolate(p.scale, b[i].scale, f, false)
      }));
    }
    // Перетворює локальні пози кісток у матриці деформації сітки з урахуванням її початкової пози.
    // Визначаємо незмінну ієрархію скелета один раз. Кадри повторно використовують пам'ять матриць; відкритий API вибірок повертає незалежні матриці.
    const jointOrder = [], visited = new Uint8Array(nodes.length);
    function visitJoint(i) {
      if (visited[i] === 2) return;
      if (visited[i] === 1) throw Error('Cyclic skeleton');
      if (!nodes[i]) throw Error('Invalid joint node');
      visited[i] = 1;
      if (parents[i] >= 0) visitJoint(parents[i]);
      visited[i] = 2;
      jointOrder.push(i);
    }
    for (const id of skin.joints) visitJoint(id);
    const bindViews = skin.joints.map((_, i) => bind.subarray(i * 16, i * 16 + 16));
    function matrixScratch() {
      const world = new Array(nodes.length), local = new Float64Array(16);
      for (const i of jointOrder) world[i] = new Float64Array(16);
      return { world, local, mats: skin.joints.map(() => new Float64Array(16)) };
    }
    const frameMatrices = matrixScratch(), frameNormals = new Array(skin.joints.length);
    for (const i of usedJoints) frameNormals[i] = new Float64Array(9);
    function skinMatrices(poses, scratch = matrixScratch()) {
      const { world, local, mats } = scratch;
      for (const i of jointOrder) {
        const p = poses[i], parent = parents[i], target = world[i];
        if (parent < 0) {
          if (nodes[i].matrix) target.set(nodes[i].matrix);
          else trs(p.translation, p.rotation, p.scale, target);
        } else {
          const transform = nodes[i].matrix || trs(p.translation, p.rotation, p.scale, local);
          multiply(world[parent], transform, target);
        }
      }
      for (let i = 0; i < skin.joints.length; i++)
        multiply(world[skin.joints[i]], bindViews[i], mats[i]);
      return mats;
    }
    function sample(clip, t, loop = true) {
      return skinMatrices(pose(clip, t, loop));
    }
    // Відповідає наявному змішаному буферу трикутників позиція/нормаль/RGB (9 чисел float).
    // Застосовує матриці скелета до готових вершин і нормалей та формує буфер, сумісний із рендерером гри.
    function framePose(poses, out = new Float32Array(count * 9)) {
      if (out.length !== count * 9) throw Error('Wrong output size');
      const mats = skinMatrices(poses, frameMatrices), normals = frameNormals;
      // Матриця нормалей потрібна тільки суглобам, що впливають на вершини.
      for (const joint of usedJoints) normalMatrix(mats[joint], normals[joint]);
      let o = 0;
      for (const part of parts) {
        const { pos, norm, color, joint, weight, indices } = part;
        const n = indices?.length ?? pos.length / 3;
        // Жорсткі воксельні деталі KUBUMIX мають один суглоб на сітку. Використовуємо матрицю деталі замість читання чотирьох ваг на вершину.
        if (part.rigidJoint !== null) {
          const m = mats[part.rigidJoint],
            a = normals[part.rigidJoint];
          const group = part.normalGroups;
          if (group) {
            const { values, transformed } = group;
            for (let j = 0; j < values.length; j += 3) {
              const nx = values[j], ny = values[j + 1], nz = values[j + 2],
                NX = a[0] * nx + a[3] * ny + a[6] * nz,
                NY = a[1] * nx + a[4] * ny + a[7] * nz,
                NZ = a[2] * nx + a[5] * ny + a[8] * nz,
                l = Math.hypot(NX, NY, NZ) || 1;
              transformed[j] = NX / l;
              transformed[j + 1] = NY / l;
              transformed[j + 2] = NZ / l;
            }
          }
          const unique = count >= 12000 && indices && n >= 96 && n >= pos.length / 3 * 1.35;
          const target = unique ? indexedScratch : out;
          let at = unique ? 0 : o;
          const limit = unique ? pos.length / 3 : n;
          for (let k = 0; k < limit; k++) {
            const v = (unique || !indices ? k : indices[k]) * 3,
              x = pos[v],
              y = pos[v + 1],
              z = pos[v + 2],
              nx = norm[v],
              ny = norm[v + 1],
              nz = norm[v + 2];
            target[at++] = m[0] * x + m[4] * y + m[8] * z + m[12];
            target[at++] = m[1] * x + m[5] * y + m[9] * z + m[13];
            target[at++] = m[2] * x + m[6] * y + m[10] * z + m[14];
            if (group) {
              const g = group.ids[v / 3] * 3, normals = group.transformed;
              target[at++] = normals[g];
              target[at++] = normals[g + 1];
              target[at++] = normals[g + 2];
            } else {
              const NX = a[0] * nx + a[3] * ny + a[6] * nz,
                NY = a[1] * nx + a[4] * ny + a[7] * nz,
                NZ = a[2] * nx + a[5] * ny + a[8] * nz,
                l = Math.hypot(NX, NY, NZ) || 1;
              target[at++] = NX / l;
              target[at++] = NY / l;
              target[at++] = NZ / l;
            }
            target[at++] = color[v];
            target[at++] = color[v + 1];
            target[at++] = color[v + 2];
          }
          if (unique) {
            for (let k = 0; k < n; k++) {
              const i = indices[k] * 9;
              out[o++] = target[i];
              out[o++] = target[i + 1];
              out[o++] = target[i + 2];
              out[o++] = target[i + 3];
              out[o++] = target[i + 4];
              out[o++] = target[i + 5];
              out[o++] = target[i + 6];
              out[o++] = target[i + 7];
              out[o++] = target[i + 8];
            }
          } else o = at;
          continue;
        }
        for (let k = 0; k < n; k++) {
          const i = indices ? indices[k] : k,
            v = i * 3,
            j = i * 4,
            x = pos[v],
            y = pos[v + 1],
            z = pos[v + 2],
            nx = norm[v],
            ny = norm[v + 1],
            nz = norm[v + 2];
          let X = 0,
            Y = 0,
            Z = 0,
            NX = 0,
            NY = 0,
            NZ = 0;
          for (let l = 0; l < 4; l++) {
            const w = weight[j + l];
            if (!w) continue;
            const m = mats[joint[j + l]],
              a = normals[joint[j + l]];
            X += w * (m[0] * x + m[4] * y + m[8] * z + m[12]);
            Y += w * (m[1] * x + m[5] * y + m[9] * z + m[13]);
            Z += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
            NX += w * (a[0] * nx + a[3] * ny + a[6] * nz);
            NY += w * (a[1] * nx + a[4] * ny + a[7] * nz);
            NZ += w * (a[2] * nx + a[5] * ny + a[8] * nz);
          }
          const l = Math.hypot(NX, NY, NZ) || 1;
          out[o++] = X;
          out[o++] = Y;
          out[o++] = Z;
          out[o++] = NX / l;
          out[o++] = NY / l;
          out[o++] = NZ / l;
          out[o++] = color[v];
          out[o++] = color[v + 1];
          out[o++] = color[v + 2];
        }
      }
      return out;
    }
    function frame(clip, t = 0, loop = true, out = new Float32Array(count * 9)) {
      return framePose(pose(clip, t, loop), out);
    }
    return {
      parts,
      clips,
      count,
      jointCount: skin.joints.length,
      pose,
      blendPoses,
      framePose,
      sample,
      frame
    };
  }
  root.SkinnedModel = Object.freeze({ parse });
})(typeof window === 'undefined' ? globalThis : window);
