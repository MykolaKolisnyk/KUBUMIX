// Пов’язує геометрію з матеріалами й текстурними координатами. Динамічні моделі мають спільний формат
// буфера для передачі в графічний рушій.

'use strict';
const localRecords = new WeakMap(),
  materialCapture = new WeakSet();
const baseEmit = emitMeshPrimitives;
// Визначення матеріалу за типом геометрії.
function surfaceId(size, col, shape) {
  if (shape?.includes('|item/')) shape = shape.split('|item/')[0];
  if (shape === 'infectedTorso90') return 31;
  if (shape === '__default') return -1;
  if (shape?.startsWith('paintedUniform507_')) return 16;
  if (shape?.startsWith('boot177Paint507_')) return 25;
  if (shape?.startsWith('worldSleeve')) return 16;
  if (shape?.startsWith('worldGlove')) return 30;
  if (shape?.startsWith('worldSkinHand')) return 23;
  if (shape === 'armSleeveContinuous' || shape === 'armEndContinuous') return 16;
  if (shape === 'armSkinContinuous') return 23;
  if (shape === 'hairCharacterDetail') return -1;
  if (shape?.startsWith('paintedHead127_')) return -1;
  if (
    shape === 'torsoCharacterRig' ||
    shape === 'fabricFlat' ||
    shape === 'paintedTorso127' ||
    shape === 'paintedCloth127'
  )
    return 16;
  if (shape === 'metalFlat' || shape === 'armorMetal525') return 17;
  if (shape === 'armorFabric525') return 16;
  if (shape === 'actorFlat') return -1;
  if (shape === 'voxelTile12' || shape?.startsWith('voxelTile12|')) return 12;
  if (shape?.startsWith('metalFlat|block/')) return 17;
  if (shape?.startsWith('blockGlow544|')) return -1;
  if (shape === 'skin177') return 23;
  if (shape === 'glass177') return 24;
  if (shape === 'boot177') return 25;
  if (shape === 'fabric167') return 16;
  if (shape === 'metal167' || shape === 'roundSectorControl') return 17;
  if (!shape || Math.min(...size) < 0.025) return -1;
  if (col[0] > col[1] * 1.2 && col[1] > 0.24 && col[1] > col[2] * 1.12) return col[0] > 0.64 ? 20 : 19;
  if (/^(art(?:Receiver|Slide|Pin|AkCover|SidePlate)|wheelWeaponArt|roundSectorControl)/.test(shape))
    return 17;
  if (
    shape === 'blockChamferedMesh' ||
    shape === 'bevel' ||
    shape === 'stock' ||
    shape === 'mag' ||
    shape === 'grip' ||
    shape === 'wedge' ||
    shape === 'voxelFeedBlock' ||
    shape.startsWith('voxelArt_') ||
    /^(?:art(?:AkStock|ShotStock|PistolGrip)|shell[A-Z]|grip[A-Z])/.test(shape)
  )
    return 18;
  return -1;
}
emitMeshPrimitives = function (data, center, A, size, col, shape) {
  let begin = data.length / 9;
  const originalShape = shape?.includes('|item/') ? shape.split('|item/')[0] : shape;
  const geometry =
    compactActorGeometry &&
    data === dynamic.data &&
    !shape?.includes('|item/body/') &&
    ['blockChamferedMesh', 'fabricFlat', 'fabric167', 'metal167', 'bevel'].includes(shape?.split('|item/')[0]) &&
    Math.min(...size) < 0.085
      ? 'actorFlat'
      : shape; // Матеріали рук відповідають палітрі екіпірованого скіна.
  const fpSleeve = data === view.data && shape === 'armSleeveContinuous',
    fpGlove = data === view.data && shape === 'armEndContinuous';
  // Руки людей у світі (боти, віддалені гравці, тіла) мають ті самі тканину й рукавички, що й модель першої особи. Заражені зберігають власну текстуру.
  const isWorldHumanMaterial =
    (shape === 'armSleeveContinuous' || shape === 'armEndContinuous') &&
    facesMeshPrimitives(shape).isWorldHumanMaterial === true;
  const isSleeveMaterial = fpSleeve || (isWorldHumanMaterial && shape === 'armSleeveContinuous');
  const isGloveMaterial = fpGlove || (isWorldHumanMaterial && shape === 'armEndContinuous');
  // Людська форма має однаковий базовий RGB у прев’ю, світі та від першої особи.
  // Стару камеру зараженого не змінюємо; освітлення сцени залишається окремим.
  const armShade = fpSleeve && facesMeshPrimitives(shape).infectedArm306 ? 0.78 : 1;
  const r = baseEmit(
    data,
    center,
    A,
    size,
    armShade === 1 ? col : col.map((v) => v * armShade),
    geometry
  );
  const captured = materialCapture.has(data);
  if (
    !captured &&
    (
      (cfg.textures === false && !shape?.startsWith('voxelTile12')) ||
      (cfg.quality < 2 &&
        data === dynamic.data &&
        compactActorGeometry &&
        !shape?.startsWith('paintedUniform507_') &&
        !shape?.startsWith('boot177Paint507_') &&
        !shape?.startsWith('worldGlovePaint507_') &&
        !shape?.startsWith('voxelTile12|') &&
        ![
          'armSleeveContinuous',
          'armEndContinuous',
          'armSkinContinuous',
          'worldSleeveSquare',
          'worldSleeveJoint',
          'worldGloveJoined',
          'worldSkinHandJoined',
          'boot177',
          'fabricFlat',
          'torsoCharacterRig',
          'infectedTorso90',
          'paintedTorso127',
          'paintedCloth127',
          'voxelTile12'
        ].includes(originalShape)) ||
      (data !== dynamic.data && data !== view.data))
  )
    return r;
  let id = isGloveMaterial ? 30 : surfaceId(size, col, shape);
  if (!isSleeveMaterial && (data === dynamic.data || captured) && id === 16 && Math.min(...size) > 0.09) id = 28;
  if ((data === dynamic.data || captured) && id === 25) id = 29;
  if (id < 0) return r;
  let n = data.length / 9,
    need = n * 3,
    rec = localRecords.get(data);
  if (!rec) {
    rec = { buf: new Float32Array(2 ** Math.ceil(Math.log2(Math.max(need, 1024)))), used: 0 };
    localRecords.set(data, rec);
  }
  if (rec.buf.length < need) {
    let tmp = new Float32Array(2 ** Math.ceil(Math.log2(need)));
    tmp.set(rec.buf);
    rec.buf = tmp;
  }
  let uv = rec.buf,
    j = begin * 3;
  if (shape === 'infectedTorso90' || shape === 'armSleeveContinuous' || shape === 'armEndContinuous' || shape === 'armSkinContinuous') {
    for (const f of facesMeshPrimitives(shape))
      for (const k of faceIndices) {
        const q = f[3]?.[k] || f[3]?.at(-1) || [0.5, 0.5];
        uv[j++] = q[0];
        uv[j++] = q[1];
        uv[j++] = id + 1;
      }
    rec.used = Math.max(rec.used, need);
    return r;
  }
  // Базовий рендерер розгортає кожну грань як 0,1,2,0,2,3.
  // Обидва трикутники мають однакову першу нормаль (також у smooth GLB).
  // Обчислюємо проєкцію для чотирьох вершин, дві повторені копіюємо точно.
  let lastNX, lastNY, lastNZ, au, av, su, sv;
  const cx = center[0], cy = center[1], cz = center[2], material = id + 1;
  for (let i = begin * 9; i < data.length; i += 54) {
    const nx = data[i + 3], ny = data[i + 4], nz = data[i + 5];
    if (nx !== lastNX || ny !== lastNY || nz !== lastNZ || i === begin * 9) {
      let axis = 0, best = -1;
      for (let k = 0; k < 3; k++) {
        const a = A[k], d = Math.abs(nx * a[0] + ny * a[1] + nz * a[2]);
        if (d > best) {
          best = d;
          axis = k;
        }
      }
      const u = axis === 0 ? 2 : 0, v = axis === 1 ? 2 : 1;
      au = A[u];
      av = A[v];
      su = 1 / Math.max(0.001, size[u]);
      sv = 1 / Math.max(0.001, size[v]);
      lastNX = nx;
      lastNY = ny;
      lastNZ = nz;
    }
    const first = j;
    for (let k = 0; k < 6; k++) {
      if (k === 3 || k === 4) {
        const src = first + (k === 3 ? 0 : 6);
        uv[j++] = uv[src]; uv[j++] = uv[src + 1]; uv[j++] = material;
        continue;
      }
      const q = i + k * 9, x = data[q] - cx, y = data[q + 1] - cy, z = data[q + 2] - cz;
      uv[j++] = 0.5 + (x * au[0] + y * au[1] + z * au[2]) * su;
      uv[j++] = 0.5 + (x * av[0] + y * av[1] + z * av[2]) * sv;
      uv[j++] = material;
    }
  }
  rec.used = Math.max(rec.used, need);
  return r;
};

// Початок збору UV-координат для кешованої моделі.
function startMaterialCapture(data) {
  materialCapture.add(data);
  return data;
}
// Завершення збору геометрії та UV-координат.
function finishMaterialCapture(data) {
  materialCapture.delete(data);
  const rec = localRecords.get(data);
  localRecords.delete(data);
  const need = data.length / 3,
    uv = new Float32Array(need);
  if (rec?.used) uv.set(rec.buf.subarray(0, Math.min(need, rec.used)));
  return { vertices: new Float32Array(data), uv };
}
function appendMaterialUV(data, start, uv) {
  if ( cfg.textures === false || !uv?.length) return;
  const offset = start / 3,
    need = offset + uv.length;
  let rec = localRecords.get(data);
  if (!rec) {
    rec = { buf: new Float32Array(2 ** Math.ceil(Math.log2(Math.max(need, 1024)))), used: 0 };
    localRecords.set(data, rec);
  }
  if (rec.buf.length < need) {
    const next = new Float32Array(2 ** Math.ceil(Math.log2(need)));
    next.set(rec.buf);
    rec.buf = next;
  }
  rec.buf.set(uv, offset);
  rec.used = Math.max(rec.used, need);
}
// Копіюємо точні координати матеріалу вже створених вершин персонажа, зокрема нетекстурованих.
function captureMaterialRange(data, start, end, previous = null) {
  const rec = localRecords.get(data), count = (end - start) / 3;
  const uv = previous?.length === count ? previous : new Float32Array(count);
  const available = rec ? Math.max(0, Math.min(count, rec.used - start / 3)) : 0;
  if (available) uv.set(rec.buf.subarray(start / 3, start / 3 + available));
  // Нетекстуровані кінцеві ділянки мають залишатися нульовими при повторному використанні пам'яті.
  if (available < count) uv.fill(0, available);
  return uv;
}
// Передає готові вершини та їхні UV у динамічний буфер; тут не створюються деталі моделі.
function appendMaterialMesh(data, cached) {
  const start = data.length,
    vertices = cached.vertices;
  for (let i = 0; i < vertices.length; i++) data.push(vertices[i]);
  appendMaterialUV(data, start, cached.uv);
}
function fallingSurface(data, begin, x, y, z, tile, faceKeys = null, faceColors = null, lightLow = null, lightHigh = lightLow, blend = 0) {
  if (begin === data.length) return;
  // Позначка матеріалу потрібна для освітлення рельєфу навіть без текстур.
  const need = data.length / 3;
  let rec = localRecords.get(data);
  if (!rec) {
    rec = { buf: new Float32Array(2 ** Math.ceil(Math.log2(Math.max(need, 1024)))), used: 0 };
    localRecords.set(data, rec);
  }
  if (rec && rec.buf.length < need) {
    const tmp = new Float32Array(2 ** Math.ceil(Math.log2(need)));
    tmp.set(rec.buf);
    rec.buf = tmp;
  }
  let j = begin / 3;
  for (let i = begin; i < data.length; i += 54) {
    const nx = data[i + 3], ny = data[i + 4], nz = data[i + 5];
    const f = blockFaceIndex(nx, ny, nz);
    const key = faceKeys ? faceKeys[f] : tile;
    const uv = rec && key >= 32 ? terrainUVTransform(key) : null;
    const color = faceColors?.[f];
    for (let k = i, vertex = 0; k < i + 54; k += 9, vertex++) {
      if (lightLow) {
        const corner = terrainQuadIndices[vertex], at = f * 12 + corner * 3;
        for (let channel = 0; channel < 3; channel++) {
          const start = lightLow[at + channel];
          data[k + 6 + channel] = start + (lightHigh[at + channel] - start) * blend;
        }
      } else if (color) {
        data[k + 6] = color[0]; data[k + 7] = color[1]; data[k + 8] = color[2];
      }
      if (!rec) continue;
      const u = Math.abs(nx) > 0.9 ? data[k + 2] - z : data[k] - x;
      const v = Math.abs(ny) > 0.9 ? data[k + 2] - z : data[k + 1] - y;
      rec.buf[j++] = uv ? uv[0] * u + uv[1] * v + uv[2] : u;
      rec.buf[j++] = uv ? uv[3] * u + uv[4] * v + uv[5] : v;
      // Окремий діапазон для падаючих блоків: шейдер не застосує фактуру рукавиці чи тканини.
      rec.buf[j++] = key % 32 + 33;
    }
  }
  if (rec) rec.used = Math.max(rec.used, need);
}
// Передавання UV-координат динамічної моделі до GPU.
// Кожен звичайний діапазон зберігає власний матеріальний запис. При
// об'єднанні пропуски (нетекстуровані вершини) обов'язково лишаються нульовими.
function clearDynamicUV(data, recycle = false) {
  const rec = localRecords.get(data);
  // Не утримуємо великі матеріальні буфери окремих тимчасових діапазонів.
  if (recycle && rec?.buf.byteLength > 1024 * 1024) {
    localRecords.delete(data);
    return;
  }
  if (rec?.used) {
    rec.buf.fill(0, 0, rec.used);
    rec.used = 0;
  }
}
