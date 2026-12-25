// Завантажує каталоги готової геометрії предметів, блоків і зброї та надає їх іншим модулям. Стабільні
// ідентифікатори відділяють ігрову логіку від шляхів файлів.

'use strict';
// Бібліотека моделей читає геометрію та складені деталі з GLB, не відтворює їх генераторами зброї. Позами керує рендерер.
(function () {
  const stats = {
    state: 'loading',
    loaded: 0,
    models: 0,
    modelFallbacks: 0,
    terrainMesh: false,
    error: '',
    requests: 0,
    equipmentFiles: 0,
    progress: 0, phase: 'catalogs', completed: 0, total: 4, recent: ''
  };
  const models = new Map(),
    cache = new Map(),
    modelKeys = new WeakMap(),
    colors = new Map(),
    blockAssets = new Map();
  const MAX_CACHED_MODELS = 96;
  let records, layouts, dictionaries;
  // Справжні завершені операції: окремо читання каталогів, спорядження і зброї.
  function createAssetLoadingPhase(name, total, from, to) {
    Object.assign(stats, {phase:name, completed:0, total:Math.max(1,total), progress:from, recent:''});
    return path => {
      stats.completed++;
      stats.recent = path;
      stats.progress = from + (to-from)*Math.min(1,stats.completed/stats.total);
    };
  }
  window.modelAssetStatus = () => ({
    ...stats,
    modelCache: cache.size,
    pending: stats.state === 'loading' ? 1 : 0,
    shapeCache: stats.loaded,
    missingShapes: [...missingModelShapes]
  });

  async function loadGLB(url, metadata) {
    let bytes = await fetchModelData(modelResourceURL(url));
    // Ресурс стиснуто явно, незалежно від заголовків стиснення хостингу.
    if (new Uint8Array(bytes, 0, 2)[0] === 31 && new Uint8Array(bytes, 0, 2)[1] === 139) {
      if (typeof DecompressionStream !== 'function')
        throw Error('This browser does not support gzip model assets');
      bytes = await new Response(
        new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      ).arrayBuffer();
    }
    return loadBlenderQuadLibrary(bytes, metadata);
  }
  function install(shapes) {
    for (const [name, mesh] of shapes) {
      if (!mesh.length) throw Error('Empty mesh: ' + name);
      if (name === '__default') {
        defaultFaces.splice(0, defaultFaces.length, ...mesh);
        faces.splice(0, faces.length, ...mesh.map(([n, p]) => [n, p.map((v) => v.map((x) => x + 0.5))]));
        stats.terrainMesh = true;
      } else shapesMeshPrimitives[name] = mesh;
      stats.loaded++;
    }
  }
  // Експортовані чотирикутники зберігають відповідність граней і точне розташування. Десяткову точність відновлюємо лише за незмінних трансформацій і кольору float32 у Blender.
  const vectorsNearlyEqual = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
    a.every((v, i) => Number.isFinite(v) && Number.isFinite(b[i]) && Math.abs(v - b[i]) <= 1e-6 * Math.max(1, Math.abs(v)));
  function authoredTransform(node, matrix) {
    if (matrix && !vectorsNearlyEqual(matrix, nodeMatrix(node))) return null;
    const tr = node.translation || [0, 0, 0], scale = node.scale || [1, 1, 1];
    if (node.matrix || !vectorsNearlyEqual(node.rotation || [0, 0, 0, 1], [0, 0, 0, 1])) return null;
    const old = JSON.parse(node.extras?.kubuOriginalTRS || 'null');
    return old && vectorsNearlyEqual(tr, old[0]) && vectorsNearlyEqual(scale, old[1])?{center: old[0], size: old[1]}: null;
  }
  function authoredColor(mat, fallback) {
    const col = mat?.pbrMetallicRoughness?.baseColorFactor?.slice(0, 3) ||
      (mat?.extras?.kubuOriginalColor?[1, 1, 1]: fallback);
    const old = JSON.parse(mat?.extras?.kubuOriginalColor || 'null');
    return vectorsNearlyEqual(col, old)?old: col;
  }
  function orderedNodes(glb, indices) {
    return indices.slice().sort((a, b) => (glb.nodes[a].extras?.kubuOrder ?? a)-(glb.nodes[b].extras?.kubuOrder ?? b));
  }
  const indexedQuads = new WeakMap();
  function authoredMeshes(buffer, glb) {
    if (!glb.meshes?.length || !glb.meshes.every(m => typeof m.extras?.kubuQuadNormals === 'string')) return null;
    if (!indexedQuads.has(buffer)) {
      // Blender може зберегти старі метадані чотирикутників після зміни триангуляції. Читаємо фактично відредаговану сітку замість підміни початковою.
      try { indexedQuads.set(buffer, loadBlenderQuadLibrary(buffer, null, glb)); }
      catch (_) { indexedQuads.set(buffer, null); }
    }
    return indexedQuads.get(buffer);
  }
  // Звичайні трикутники GLB з Blender є джерелом відредагованих моделей. Це декодер з трансформацією, не генератор геометрії.
  function readTrianglePart(prim, matrix, access, label) {
    if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION === undefined)
      throw Error('Expected model triangles: ' + label);
    const points = access(prim.attributes.POSITION).map(v => transformPointByMatrix(matrix, v));
    const indices = prim.indices === undefined ? points.map((_, i) => i) : access(prim.indices);
    if (!points.length || !indices.length || indices.length % 3 ||
        points.some(v => !v.every(Number.isFinite))) throw Error('Invalid model vertices: ' + label);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const v of points) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]);
    }
    const size = hi.map((v, k) => Math.max(.00001, v - lo[k]));
    const center = lo.map((v, k) => v + size[k] / 2);
    const normalized = points.map(v => v.map((x, k) => (x - center[k]) / size[k]));
    const mirrored = matrix[0]*(matrix[5]*matrix[10]-matrix[9]*matrix[6]) -
      matrix[4]*(matrix[1]*matrix[10]-matrix[9]*matrix[2]) +
      matrix[8]*(matrix[1]*matrix[6]-matrix[5]*matrix[2]) < 0;
    const faces = [];
    for (let i = 0; i < indices.length; i += 3) {
      const pts = [indices[i], indices[i+(mirrored?2:1)], indices[i+(mirrored?1:2)]].map(k => normalized[k]);
      if (pts.some(p => !p)) throw Error('Invalid model index: ' + label);
      const u = pts[1].map((x,k) => x-pts[0][k]), v = pts[2].map((x,k) => x-pts[0][k]);
      const n = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], len = Math.hypot(...n);
      if (len > 1e-9) faces.push([n.map(x => x/len), pts, 1]);
    }
    if (!faces.length) throw Error('Empty model: ' + label);
    return {size, center, faces};
  }
  // GLB кожного блока містить його власні деталі, позиції та матеріали.
  // Після експорту з Blender читаємо і звичайну індексовану трикутну сітку.
  async function loadBlock(kind) {
    const path = kind === 'team' ? 'blocks/team.glb' : 'blocks/supply/' + kind + '.glb';
    const buffer = await fetchModelData(modelResourceURL(path));
    const doc = openGLB(buffer, 'Block ' + path), glb = doc.json;
    const decoded = authoredMeshes(buffer, glb);
    const parts = [];
    const access = modelReadAccessors(doc);
    const matrices = new Map(validatedModelScene(doc).map(node => [node.index, node.matrix]));
    for (const i of orderedNodes(glb, [...matrices.keys()].sort((a,b) => a-b))) {
      const node = glb.nodes[i], matrix = matrices.get(i);
      if (node.mesh === undefined) continue;
      const mesh = glb.meshes[node.mesh];
      for (const [j, prim] of mesh.primitives.entries()) {
        const mat = glb.materials?.[prim.material], col = authoredColor(mat, [.5, .5, .5]);
        const tag = node.name?.split('_')[0] || mat?.name?.split('_')[0];
        const tile = tag === 'Tile', glow = tag === 'Glow';
        const shape = (tile ? 'voxelTile12' : glow ? 'blockGlow544' : 'metalFlat') + '|block/' + kind + '/' + i + '/' + j;
        let size, center, faces;
        const authored = decoded && mesh.primitives.length === 1 && authoredTransform(node, matrix);
        if (authored) {
          faces = decoded.get(mesh.name);
          size = authored.size;
          center = authored.center;
        } else ({size, center, faces} = readTrianglePart(prim, matrix, access, path));
        if (!faces?.length) throw Error('Empty block part ' + kind);
        shapesMeshPrimitives[shape] = faces;
        parts.push({x: center[0] - size[0] / 2, y: center[1] - size[1] / 2, z: center[2] - size[2] / 2,
          w: size[0], h: size[1], d: size[2], c: col, shape, ...(tile?{previewMaterialOverride: 12}: glow?{previewMaterialOverride: -1}: {})});
      }
    }
    if (!parts.length) throw Error('Empty block model ' + kind);
    blockAssets.set(kind, parts);
  }
  // Окремі файли — джерело геометрії спорядження. Каталог потрібен для стабільних ID
  // та відновлення службових міток анімації, якщо Blender не експортував Custom Properties.
  const equipmentPaths = {
    "protection/helmet/hall_tactical/1": "equipment/protection/helmet/hall_tactical/model.glb",
    "protection/helmet/hall_tactical/0": "equipment/protection/helmet/hall_tactical/low.glb",
    "protection/vest/hall_tactical/1": "equipment/protection/vest/hall_tactical/model.glb",
    "protection/vest/hall_tactical/0": "equipment/protection/vest/hall_tactical/low.glb",
    "protection/helmet/winter_tactical/1": "equipment/protection/helmet/winter_tactical/model.glb",
    "protection/helmet/winter_tactical/0": "equipment/protection/helmet/winter_tactical/low.glb",
    "protection/vest/winter_tactical/1": "equipment/protection/vest/winter_tactical/model.glb",
    "protection/vest/winter_tactical/0": "equipment/protection/vest/winter_tactical/low.glb",
    "knife/bx01": "weapons/melee/bx-01-lynx/model.glb",
    "knife/bx03": "weapons/melee/bx-03-thorn/model.glb",
    "knife/bx02": "weapons/melee/bx-02-edge/model.glb",
    "grenade/gx01": "weapons/grenades/gx-01-burst/model.glb",
    "grenade/gx02": "weapons/grenades/gx-02-flare/model.glb",
    "special/qx01": "weapons/special/qx-01-anchor/model.glb",
    "special/lx10": "weapons/special/lx-10-pike/model.glb",
    "knife/bx04": "weapons/melee/bx-04-claw/model.glb",
    "knife/bx08": "weapons/melee/bx-08-sting/model.glb",
    "grenade/gx03": "weapons/grenades/gx-03-ripple/model.glb",
    "special/qx03": "weapons/special/qx-03-halo/model.glb",
    "knife/bx06": "weapons/melee/bx-06-terra/model.glb",
    "knife/bx09": "weapons/melee/bx-09-hook/model.glb",
    "grenade/gx04": "weapons/grenades/gx-04-tremor/model.glb",
    "special/qx02": "weapons/special/qx-02-shatter/model.glb",
    "knife/bx05": "weapons/melee/bx-05-fang/model.glb",
    "knife/bx07": "weapons/melee/bx-07-chopper/model.glb",
    "protection/helmet/standard/1": "equipment/protection/helmet/standard/model.glb",
    "protection/helmet/standard/0": "equipment/protection/helmet/standard/low.glb",
    "protection/helmet/light/1": "equipment/protection/helmet/light/model.glb",
    "protection/helmet/light/0": "equipment/protection/helmet/light/low.glb",
    "protection/helmet/heavy/1": "equipment/protection/helmet/heavy/model.glb",
    "protection/helmet/heavy/0": "equipment/protection/helmet/heavy/low.glb",
    "protection/vest/standard/1": "equipment/protection/vest/standard/model.glb",
    "protection/vest/standard/0": "equipment/protection/vest/standard/low.glb",
    "protection/vest/light/1": "equipment/protection/vest/light/model.glb",
    "protection/vest/light/0": "equipment/protection/vest/light/low.glb",
    "protection/vest/heavy/1": "equipment/protection/vest/heavy/model.glb",
    "protection/vest/heavy/0": "equipment/protection/vest/heavy/low.glb",
    "special/lx60": "weapons/special/lx-60-maelstrom/model.glb",
    "special/lx80": "weapons/special/lx-80-arcfall/model.glb",
    "equip/helmet": "equipment/previews/helmet/model.glb",
    "equip/vest": "equipment/previews/vest/model.glb",
    "equip/grenade": "equipment/previews/grenade/model.glb",
    "preview/helmet": "equipment/previews/helmet/model.glb",
    "preview/vest": "equipment/previews/vest/model.glb",
    "preview/grenade": "equipment/previews/grenade/inventory.glb",
    "gear/1": "equipment/previews/primary/model.glb",
    "gear/4": "weapons/tools/bx-06-terra/model.glb",
    "gear/7": "weapons/tools/bx-06-terra/model.glb",
    "rocket": "weapons/special/lx-10-pike/projectile.glb",
    "launcher": "weapons/special/lx-10-pike/launcher.glb",
    "projectile/lx10": "weapons/special/lx-10-pike/projectile.glb",
    "projectile/lx60": "weapons/special/lx-60-maelstrom/projectile.glb",
    "projectile/lx80": "weapons/special/lx-80-arcfall/projectile.glb"
};
  // Однакова геометрія використовує один GLB на диску. Логічні ключі незалежні, щоб зберегти поведінку метаданих і прапорців анімації.
  const equipmentSourceAliases = Object.freeze({
    'weapons/melee/bx-06-terra/model.glb': 'weapons/tools/bx-06-terra/model.glb',
    'equipment/previews/grenade/model.glb': 'equipment/previews/vest/model.glb'
  });
  const equipmentModelFileCache = new Map(), firearmAssemblies = new Map();
  function catalogPart(index) {
    const record = records[index], fields = layouts[record[0]], part = {};
    fields.forEach((field, n) => {
      const value = record[n + 1];
      part[field] = Object.hasOwn(dictionaries, field) ? dictionaries[field][value] : value;
    });
    return part;
  }
  // Фізичний GLB має один URL, тоді як ігрові ключі можуть мати різні
  // службові мітки та посилатися на той самий ресурс.
  function equipmentResourceURL(path) {
    return modelResourceURL(equipmentSourceAliases[path] || path);
  }
  // Кілька логічних моделей одного фізичного GLB ділять декодовані
  // трансформації та read-only accessor. Слабкі ключі не утримують файл після імпорту.
  const sceneCache = new WeakMap(), accessorCache = new WeakMap();
  function validatedModelScene(doc) {
    if (!sceneCache.has(doc)) sceneCache.set(doc, KUBUMIXModelImporter.scene(doc));
    return sceneCache.get(doc);
  }
  function modelReadAccessors(doc) {
    if (!accessorCache.has(doc)) accessorCache.set(doc, new Map());
    const values = accessorCache.get(doc);
    return index => {
      if (!values.has(index)) values.set(index, modelAccessor(doc.json,doc.view,doc.base,index));
      return values.get(index);
    };
  }
  // Читаємо позиції, індекси та кольори стандартного GLB без сторонніх бібліотек.
  async function loadEquipment(key, path, assembly = false, group = null, sharedBuffer = null) {
    const buffer = sharedBuffer || await fetchModelData(equipmentResourceURL(path));
    const doc = openGLB(buffer, 'Equipment ' + path), glb = doc.json;
    validatedModelScene(doc);
    const decoded = authoredMeshes(buffer, glb);
    const catalogIndices = models.get(key) || [];
    const parts = [];
    const accessor = modelReadAccessors(doc), shapeSignatures = new WeakMap();
    const signature = faces => {
      if(!shapeSignatures.has(faces)) shapeSignatures.set(faces, JSON.stringify(faces));
      return shapeSignatures.get(faces);
    };
    function visit(index, parent) {
      const node = glb.nodes[index], matrix = multiplyTransformMatrices(parent, nodeMatrix(node));
      if (node.mesh !== undefined) {
        const mesh = glb.meshes[node.mesh];
        const name = /^(?:Part|Pin|Drum|Muzzle|Grip)_(\d+)_/.exec(node.name || '');
        const number = name?Number(name[1]): -1;
        const prior = number >= 0 && number < catalogIndices.length?catalogPart(catalogIndices[number]): {};
        // Службові поля зберігають роботу чеки гранати, барабана та точок хвату.
        const flags = {...prior};
        for (const k of ['x', 'y', 'z', 'w', 'h', 'd', 'c', 'shape']) delete flags[k];
        if (typeof node.extras?.kubumixFlags === 'string') Object.assign(flags, JSON.parse(node.extras.kubumixFlags));
        for (const [j, prim] of mesh.primitives.entries()) {
          const material = glb.materials?.[prim.material];
          const baseShape = node.extras?.kubumixShape || prior.shape || '__default';
          let shape = baseShape + '|item/' + key + '/' + index + '/' + j;
          const col = authoredColor(material, prior.c || [.5, .5, .5]);
          let size, center, faces;
          const authored = decoded && mesh.primitives.length === 1 && authoredTransform(node, matrix);
          if (authored) {
            size = authored.size;
            center = authored.center;
            faces = decoded.get(mesh.name);
          } else ({size, center, faces} = readTrianglePart(prim, matrix, accessor, path));
          if (!faces?.length || size.some(v => !(v > 0))) throw Error('Empty equipment part: ' + path);
          // Незмінні збірки використовують однакові авторські примітиви й ідентифікатори матеріалів. Відредагована в Blender деталь має власну сітку.
          const exactAssembly = assembly && authored && prior.shape === baseShape &&
            ['w', 'h', 'd'].every((k, i) => prior[k] === size[i]) &&
            ['x', 'y', 'z'].every((k, i) => prior[k] + size[i] / 2 === center[i]) &&
            signature(faces) === signature(facesMeshPrimitives(baseShape));
          if (exactAssembly) shape = baseShape;
          shapesMeshPrimitives[shape] = faces;
          const part = {...flags, x: center[0] - size[0] / 2, y: center[1] - size[1] / 2, z: center[2] - size[2] / 2,
            w: size[0], h: size[1], d: size[2], c: col, shape};
          if (exactAssembly) for (const k of ['x', 'y', 'z']) part[k] = prior[k];
          if (assembly) Object.defineProperty(part, 'assemblyIndex', {value: number});
          parts.push(part);
        }
      }
      for (const child of orderedNodes(glb, node.children || [])) visit(child, matrix);
    }
    const roots = glb.scenes[glb.scene || 0].nodes || [];
    if (group) {
      const matching = roots.map(i => glb.nodes[i]).filter(n => n.name === group);
      if (matching.length !== 1) throw Error('Missing or duplicate model group: ' + group);
      const node = matching[0];
      // Іменований кореневий вузол пістолетів слугує контейнером розташування моделей у Blender, а не трансформацією зброї.
      for (const index of orderedNodes(glb, node.children || [])) visit(index, matrixIdentity);
    } else for (const index of orderedNodes(glb, roots)) visit(index, matrixIdentity);
    if (!parts.length) throw Error('Empty equipment GLB: ' + path);
    if (!group) {
      equipmentModelFileCache.set(path, parts);
      stats.equipmentFiles++;
    }
    return parts;
  }
  // Компактна броня використовується віддаленими бійцями, снаряди й гільзи — лише в бою.
  const battleEquipmentPath = path => path.endsWith('/low.glb') || /\/(projectile|launcher)\.glb$/.test(path);
  async function loadEquipmentFiles(battle = false, done = null) {
    const entries = Object.entries(equipmentPaths).filter(([k, p], i, a) =>
      battleEquipmentPath(p) === battle && a.findIndex(x => x[1] === p) === i && !equipmentModelFileCache.has(p));
    // Спільний файл читаємо й декодуємо один раз, логічні моделі
    // реєструємо окремо з їх власними ключами й прапорцями.
    const sources = new Map();
    for(const entry of entries){
      const url=equipmentResourceURL(entry[1]);
      if(!sources.has(url))sources.set(url,[]);
      sources.get(url).push(entry);
    }
    await loadAssetBatch([...sources],8,async ([url,variants])=>{
      const buffer=await fetchModelData(url);
      for(const [key,path] of variants){
        await loadEquipment(key,path,false,null,buffer);
        done?.(path);
      }
    });
  }

  // Корпус зброї надходить із власного редагованого GLB; варіанти камуфляжу й оптики зберігають свої деталі та кольори.
  const assemblySignature = p => JSON.stringify(['x', 'y', 'z', 'w', 'h', 'd', 'shape', 'motionPart', 'sightSprintEffect'].map(k => p[k]));
  // Індекс однакових форм створюємо один раз для кожної зброї.
  const geometrySignature = p => assemblySignature({...p, shape: p.shape?.replace(/_[gm]$/, '')});
  function registerFirearmAssembly(key, parts) {
    const prior = models.get(key).map(catalogPart);
    const bySignature = new Map(prior.map((p, i) => [assemblySignature(p), i]));
    const geometryIndex = new Map();
    for (const [i, p] of prior.entries()) {
      const sig = geometrySignature(p);
      geometryIndex.set(sig, geometryIndex.has(sig) ? -1 : i);
    }
    const byIndex = new Map(), added = [];
    for (const part of parts) {
      const i = part.assemblyIndex;
      if (i >= 0 && i < prior.length) {
        if (!byIndex.has(i)) byIndex.set(i, []);
        byIndex.get(i).push(part);
      } else added.push(part);
    }
    const edited = parts.length !== prior.length || prior.some((p, i) => {
      const current = byIndex.get(i);
      return current?.length !== 1 || assemblySignature(current[0]) !== assemblySignature(p) ||
        current[0].c.some((v, j) => p.c[j] !== v);
    });
    firearmAssemblies.set(key.split('/').slice(0, 2).join('/'), {key, prior, parts, bySignature, geometryIndex, byIndex, added, edited});
  }
  // Запечені бойові GLB — лише для незмінної стандартної зброї. Редагування Blender має відображатися й на персонажах від третьої особи.
  window.firearmAssemblyEdited = type => {
    const id = String(type || '');
    const key = /^px/i.test(id)?'side/' + id.toLowerCase(): 'gun/' + id.toUpperCase();
    return firearmAssemblies.get(key)?.edited === true;
  };
  async function loadFirearmAssemblies(done) {
    const entries = Object.entries(modelResourcePaths.weapons).filter(([id]) => !id.startsWith('px'));
    const primaries = loadAssetBatch(entries,6,async ([id,motionPath])=>{
      const type=id.toUpperCase(), key='gun/'+type+'/0';
      if(!models.has(key)){done(key);return;}
      const path=motionPath.replace(/motion\.glb$/, 'model.glb');
      registerFirearmAssembly(key,await loadEquipment(key,path,true));
      done(path);
    });
    // Великий спільний пакет пістолетів завантажуємо паралельно, а не після всіх основних моделей.
    const sidearms = (async()=>{
      const path = 'weapons/pistols/sidearms.glb', buffer = await fetchModelData(modelResourceURL(path));
      for (const [id] of Object.entries(modelResourcePaths.weapons).filter(([id]) => id.startsWith('px'))) {
        const key = 'side/' + id + '/0';
        if (models.has(key)) registerFirearmAssembly(key, await loadEquipment(key, path, true, 'Sidearm_' + id, buffer));
      }
      stats.equipmentFiles++;
      done(path);
    })();
    const results=await Promise.allSettled([primaries,sidearms]);
    const failure=results.find(result=>result.status==='rejected');
    if(failure)throw failure.reason;
  }
  // GLB містить повні декоративні варіанти, включно з кольором,
  // трансформаціями та ігровими мітками. Корені можна редагувати в Blender.
  async function loadSniperSightAssets(done){
    const path='weapons/optics/optics.glb';
    const buffer=await fetchModelData(modelResourceURL(path));
    const glb=openGLB(buffer,'Visual optics').json;
    const expected=new Set(Object.keys(modelResourcePaths.weapons)
      .filter(id=>getWeaponDefinition(id)?.sniperOptic)
      .flatMap(id=>['scope4','scope6'].map(o=>id.toUpperCase()+'/'+o)));
    for(const index of glb.scenes[glb.scene||0].nodes||[]){
      const node=glb.nodes[index], key=node.extras?.kubumixOpticKey;
      if(!expected.delete(key))throw Error('Unexpected visual optic '+key);
      const anchor=JSON.parse(node.extras.kubumixOpticAnchor);
      const parts=await loadEquipment('optic/'+key,path,false,node.name,buffer);
      if(parts.some(p=>p.sightSprintEffect!==key.split('/')[1]||!Number.isFinite(p.lineSprintEffect)))
        throw Error('Missing visual optic flags '+key);
      installSniperSightAsset(key,anchor,parts);
    }
    if(expected.size)throw Error('Missing visual optic assets: '+[...expected].join(', '));
    stats.equipmentFiles++;
    done(path);
  }
  function assembledFirearm(key, source) {
    const a = firearmAssemblies.get(key.split('/').slice(0, 2).join('/'));
    if (!a) return source;
    if (key === a.key) return a.parts;
    const result = [];
    const finish = Number(key.split('/')[2]) || 0;
    const palette = finish ? [...colors].find(([, id]) => id === finish)?.[0]?.split(',').map(Number) : null;
    // Камуфляж може змінити лише суфікс матеріалу воксельної сітки. Зіставляємо й геометрію, щоб відредаговані GLB не поверталися до старої форми.
    const paintUncovered = (p, base, sameColor) => {
      if (!palette || !sameColor || p.sightSprintEffect || p.muzzle243) return p.c;
      const c = p.c, wood = c[0] > c[1] * 1.23 && c[1] > c[2] * 1.18;
      const mag = p.motionPart === 'mag' || p.motionPart === 'cylinder';
      const shell = !!base?.coarse204 && Math.max(p.w, p.h, p.d) > .28 && !p.contactRole204;
      if (!wood && !mag && !shell) return c;
      // Застосовуємо палітру камуфляжу до магазина, цівки, приклада й корпуса без незабарвлених клаптиків.
      const lum = (c[0] + c[1] + c[2])/3;
      const scale = .52 + Math.min(.53, lum * .95);
      return palette.map((v, j) => Math.min(1, Math.max(.02, v * scale + .035 + (c[j] - lum)*.13)));
    };
    for (const part of source) {
      let i = a.bySignature.get(assemblySignature(part));
      if (i === undefined) {
        const match = a.geometryIndex.get(geometrySignature(part));
        if (match >= 0) i = match;
      }
      if (i === undefined) {
        result.push(part);
        continue;
      }
      const base = a.prior[i], authored = a.byIndex.get(i) || [];
      // Зберігаємо кольори альтернативних камуфляжів; зміни матеріалу Blender впливають на стандартний і відповідні незабарвлені компоненти.
      for (const model of authored) {
        const sameColor = part.c.every((v, j) => v === base.c[j]);
        result.push({...part, x: model.x, y: model.y, z: model.z, w: model.w, h: model.h, d: model.d,
          shape: model.shape, c: sameColor?paintUncovered(model, base, true): part.c});
      }
    }
    const optic = key.split('/')[3] || 'iron';
    for (const p of a.added)
      if (!p.sightSprintEffect || p.sightSprintEffect === optic) result.push(p);
    return result;
  }

  // Готує каталоги й перевіряє ресурси перед запуском рендеру.
  async function load() {
    const paths = ['weapons', 'equipment', 'blocks'];
    const metadata = paths.map(() => ({}));
    const catalogDone = createAssetLoadingPhase('catalogs', 4, 0, .22);
    const complete = (promise, name) => promise.then(value => {catalogDone(name); return value;});
    const [primitive, ...catalogs] = await Promise.all([
      complete(window.primitiveModelReady, 'primitives'),
      ...paths.map((path, i) => complete(loadGLB(path + '/runtime-catalog.glb.gz', metadata[i]), path))
    ]);
    const catalog = new Map();
    records = [];
    layouts = metadata[0].layoutKeys;
    dictionaries = metadata[0].dicts;
    for (const [i, data] of metadata.entries()) {
      if (data.version !== 2 || !Array.isArray(data.parts) ||
          !Array.isArray(data.layoutKeys) || !data.dicts ||
          !Array.isArray(data.colors) || !data.models ||
          JSON.stringify(data.layoutKeys) !== JSON.stringify(layouts) ||
          JSON.stringify(data.dicts) !== JSON.stringify(dictionaries) ||
          JSON.stringify(data.colors) !== JSON.stringify(metadata[0].colors))
        throw Error('Invalid model catalog: ' + paths[i]);
      const offset = records.length;
      for (const record of data.parts) records.push(record);
      for (const [key, indices] of Object.entries(data.models)) {
        if (models.has(key) || !Array.isArray(indices) ||
            indices.some(index => !Number.isInteger(index) || !data.parts[index]))
          throw Error('Invalid model: ' + key);
        models.set(key, indices.map(index => index + offset));
      }
      for (const [name, mesh] of catalogs[i]) {
        if (catalog.has(name) || primitive.has(name)) throw Error('Duplicate catalog mesh: ' + name);
        catalog.set(name, mesh);
      }
    }
    for (const shape of dictionaries.shape || [])
      if (shape && !catalog.has(shape) && !primitive.has(shape)) throw Error('Missing catalog mesh ' + shape);
    metadata[0].colors.forEach((c, i) => colors.set(c.join(','), i));
    stats.loaded += primitive.size;
    stats.terrainMesh = true;
    install(catalog);
    const blockKinds = ['team', 'ammo', 'health', 'armor', 'sideammo', 'blocks'];
    const equipmentCount = new Set(Object.values(equipmentPaths).filter(path => !battleEquipmentPath(path))).size;
    const assemblyCount = Object.keys(modelResourcePaths.weapons).filter(id=>!id.startsWith('px')).length + 1;
    const done = createAssetLoadingPhase('equipment and models', equipmentCount + blockKinds.length + assemblyCount + 1, .22, .99);
    // Усі чотири бібліотеки незалежні після перевірки каталогу.
    // Спільна HTTP-черга обмежує кількість активних запитів, а прогрес
    // відповідає завершеним ресурсам незалежно від порядку надходження.
    const equipmentResults = await Promise.allSettled([
      loadFirearmAssemblies(done), loadSniperSightAssets(done),
      loadEquipmentFiles(false, done), ...blockKinds.map(async kind => {
        await loadBlock(kind);
        done('block/' + kind);
      })
    ]);
    const equipmentFailure=equipmentResults.find(result=>result.status==='rejected');
    if(equipmentFailure)throw equipmentFailure.reason;
    // Зберігаємо спільні посилання на прев'ю інвентарю.
    if (typeof equipMeshes !== 'undefined')
      for (const kind of Object.keys(equipMeshes)) {
        if (models.has('preview/' + kind)) equipMeshes[kind] = take('preview/' + kind);
      }
    stats.models = models.size;
    stats.state = 'ready';
    stats.progress = 1;
  }
  // Одне завантаження бойових моделей за сеанс; при тимчасовій відмові можливий повтор входу в бій.
  let battleModels = null, battleModelProgress = 0;
  const battleModelListeners = new Set();
  function emitBattleModelProgress(value) {
    battleModelProgress = Math.max(battleModelProgress, value);
    for (const listener of battleModelListeners) listener(battleModelProgress);
  }
  window.ensureBattleModelAssets = (progress) => {
    if (typeof progress === 'function') {
      battleModelListeners.add(progress);
      progress(battleModelProgress);
    }
    if (!battleModels) {
      battleModels = window.modelRuntimeReady.then(async () => {
        const paths = [...new Set(Object.values(equipmentPaths).filter(battleEquipmentPath))];
        const pickups = ['ammo', 'health', 'casing'];
        const total = paths.length + pickups.length;
        let complete = paths.filter(path => equipmentModelFileCache.has(path)).length;
        const done = () => emitBattleModelProgress(++complete / total);
        emitBattleModelProgress(complete / total);
        // Навіть після одного збою дочекаємося всієї запущеної групи, щоб повтор не дублював запити.
        const results = await Promise.allSettled([
          loadEquipmentFiles(true, done),
          ...pickups.map(async kind => {
            const path = 'equipment/pickups/' + kind + '.glb';
            if (!equipmentModelFileCache.has(path)) await loadEquipment('pickup/' + kind, path);
            installBattleItemModel(kind, equipmentModelFileCache.get(path));
            done();
          })
        ]);
        const rejected = results.find(result => result.status === 'rejected');
        if (rejected) throw rejected.reason;
        emitBattleModelProgress(1);
      }).catch(error => { battleModels = null; battleModelProgress = 0; throw error; });
    }
    return typeof progress === 'function'
      ? battleModels.finally(() => battleModelListeners.delete(progress))
      : battleModels;
  };
  function take(key, fallbackKey = null) {
    if (models.has(key)) {
      stats.requests++;
      if (cache.has(key)) {
        const mesh = cache.get(key);
        cache.delete(key);
        cache.set(key, mesh);
        return mesh;
      }
      const path = equipmentPaths[key];
      let mesh = path?equipmentModelFileCache.get(path): assembledFirearm(key, models.get(key).map(catalogPart));
      const [kind, type, finish, optic] = key.split('/');
      if (kind === 'gun' && mesh && optic && sniperOptic(type)) mesh = sniperSightMesh(type, optic, mesh, Number(finish) || 0);
      else if (mesh && optic && (kind === 'gun' || kind === 'side')) {
        // Стабілізуємо тільки геометрію прицілу один раз для кешованого спорядження. Усі сцени та мініатюри використовують ті самі деталі.
        const sights = mesh.filter(g => g.sightSprintEffect);
        if (sights.length > 1) {
          const stable = stabilizeWeaponMesh(sights);
          if (stable !== sights) {
            let i = 0;
            mesh = mesh.map(g => g.sightSprintEffect ? stable[i++] : g);
          }
        }
      }
      if (!mesh) throw Error('Equipment file not ready: ' + path);
      cache.set(key, mesh);
      modelKeys.set(mesh, key);
      if (typeof stableWeaponMeshes !== 'undefined') stableWeaponMeshes.set(mesh, mesh);
      if (cache.size > MAX_CACHED_MODELS) cache.delete(cache.keys().next().value);
      return mesh;
    }
    stats.modelFallbacks++;
    return fallbackKey && models.has(fallbackKey) ? take(fallbackKey) : [];
  }
  const gunKey = (type, col) => 'gun/' + type + '/' + (colors.get(col?.join(',')) ?? 0);
  const sideKey = (id, finish) =>
    'side/' + id + '/' + (Number.isInteger(finish) && finish >= 0 && finish < 17 ? finish : 0);
  gunModel = function (type, col) {
    if (type === '__gear') return gearModel(inventorySlot);
    return sniperOptic(type) ? primaryMesh(type, col, defaultOptic(type)) : take(gunKey(type, col), 'gun/KX12/0');
  };
  sideModel = function (id = ownedEquipmentState.side, finish = activeFinish(id)) {
    return take(sideKey(id, finish), 'side/px12/0');
  };
  primaryMesh = function (type, col, choice = defaultOptic(type)) {
    return take(gunKey(type, col) + '/' + allowedOptic(type, choice), sniperOptic(type) ? 'gun/' + type + '/0/scope4' : 'gun/KX12/0/iron');
  };
  pistolMesh = function (id, finish, choice = 'iron') {
    return take(sideKey(id, finish) + '/' + allowedOptic('PISTOL', choice), 'side/px12/0/iron');
  };
  opticMesh = function (mesh, type, choice) {
    const key = modelKeys.get(mesh);
    if (key && /^(gun|side)\/[^/]+\/\d+(?:\/[^/]+)?$/.test(key))
      return take(key.split('/').slice(0, 3).join('/') + '/' + allowedOptic(type, choice), key);
    stats.modelFallbacks++;
    return mesh;
  };
  knifeMesh = function (id = 'bx01') {
    return take('knife/' + id, 'knife/bx01');
  };
  grenadeModel = function (id = 'gx01') {
    return id === 'none' ? [] : take('grenade/' + id, 'grenade/gx01');
  };
  specialMesh = function (id = 'qx01') {
    return id === '' || id === 'none' ? take('gear/8') : take('special/' + id, 'gear/8');
  };
  protectionMesh = function (kind, id, detail = true) {
    return take(
      'protection/' + kind + '/' + id + '/' + Number(!!detail),
      'protection/' + kind + '/none/' + Number(!!detail)
    );
  };
  equipModel = function (kind) {
    return take('equip/' + kind, null);
  };
  rocketMesh = function () {
    return take('rocket');
  };
  launcherMesh = function () {
    return take('launcher');
  };
  projectileArt = function (kind) {
    return take('projectile/' + kind, 'projectile/lx10');
  };
  buildBlockModel = function (team = 0) {
    if (!blockAssets.has('team')) throw Error('Team block model not initialized');
    const c = terrainBlockColor(8 + Math.max(0, Math.min(3, team | 0)), TERRAIN_SURFACE_HEIGHT);
    return blockAssets.get('team').map(p => ({...p, c}));
  };
  blockEquipmentMesh = function (kind, team) {
    if (!kind || kind === 'team' || !Object.hasOwn(survivalSupplyColors, kind)) return buildBlockModel(team);
    const mesh = blockAssets.get(kind);
    if (!mesh) throw Error('Missing supply model: ' + kind);
    return mesh;
  };
  gearModel = function (slot) {
    if (slot === 2)
      return sideModel(
        state === 'menu' && page === 'arsenal' && inventorySlot === 2 ? selectedSide : ownedEquipmentState.side
      );
    if (slot === 3) return buildBlockModel(typeof player !== 'undefined' && player ? player.team : 0);
    if (slot === 4) return knifeMesh(knifeChoice);
    if (slot === 6) return grenadeModel(selectedGrenadeKind);
    if (slot === 8) return specialMesh(selectedSpecialKind);
    if (slot === 5) {
      if (state === 'menu' && page === 'arsenal' && inventorySlot === 5)
        return take('preview/' + (equipMeshes[equipmentSharedWeaponMeshes] ? equipmentSharedWeaponMeshes : 'grenade'), null);
      return [];
    }
    return take('gear/' + slot, null);
  };
  window.modelRuntimeReady = load().catch((e) => {
    stats.state = 'error';
    stats.error = String(e.message || e);
    throw e;
  });
  // Запуск очікує цю обіцянку до рендерингу; обробник підключаємо одразу.
  void window.modelRuntimeReady.catch(() => {});
})();
