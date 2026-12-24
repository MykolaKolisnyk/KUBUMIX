// Правила зовнішності п’яти класів, включно з касками, жилетами й додатковим спорядженням. Враховує
// фактичний захист актора, а не тільки обраний скін.

'use strict';

const classLooks = Object.fromEntries(Object.entries(classDefinitions).map(([id, c]) => [id, c.look]));
// Визначає роль для зовнішності за класом або основною зброєю. Це важливо для спільних пістолетів та
// інструментів.
function classIdentity(actor, gunType) {
  if (actor?.localClassRole && Object.hasOwn(classLooks, actor.localClassRole)) return actor.localClassRole;
  const key =
    actor && (actor === player || actor.own || (actor.id && actor.id === myId))
      ? equipped
      : actor?.role || actor?.cls;
  if (key && combatClasses[key]) return key;
  for (const [id, def] of Object.entries(combatClasses)) if (def.weapons.includes(key)) return id;
  for (const [id, def] of Object.entries(combatClasses))
    if (def.weapons.some((k) => classes[k]?.gun === gunType)) return id;
  return 'assault';
}
// Спільний GLB містить готові комплекти класів. Положення деталей зберігаються
// у вузлах моделі, а гра лише прив'язує їх до голови, тулуба або поясу.
let classGearLayouts = null;
let classGearVariants = null;
let medicKits = null;

// Чорний костюм Командира зберігає деталі матеріалу, але не кольори команди.
function commanderGearColor(color) {
  const gray = 0.022 + 0.09 * (color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722);
  return [gray, gray, gray];
}

function classGearColor(value, palette) {
  if (Array.isArray(value)) return value;
  if (value.palette) return palette[value.palette];
  if (value.mix) {
    const [a, b, amount] = value.mix;
    return rigMix(classGearColor(a, palette), classGearColor(b, palette), amount);
  }
  const [base, amount] = value.scale;
  return rigColor(classGearColor(base, palette), amount);
}

window.classGearModelReady = (async () => {
  const buffer = await fetchModelData(modelResourceURL('characters/shared/class-gear.glb'));
  const {json:model}=openGLB(buffer,'Class gear');
  const meshes = loadBlenderQuadLibrary(buffer);
  const metadata = model.scenes[model.scene || 0]?.extras;
  const variants = JSON.parse(metadata?.kubuGearVariants || 'null');
  const layoutIndices = JSON.parse(metadata?.kubuGearLayouts || 'null');
  if (!variants || Object.keys(variants).length !== 960 || !Array.isArray(layoutIndices))
    throw Error('Invalid class gear catalog');
  const nodes = model.nodes.slice().sort((a, b) => a.extras?.kubuOrder - b.extras?.kubuOrder);
  const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 1e-6);

  // Одна сітка для деталей з однаковими вершинами. Матеріали та вузли
  // можуть відрізнятися, не вимагаючи повторного зберігання координат.
  const installed = new Map(), signatures = new WeakMap();
  function actualShapeKey(faces) {
    if (!signatures.has(faces)) signatures.set(faces, JSON.stringify(faces));
    return signatures.get(faces);
  }
  const parts = nodes.map((node, index) => {
    if (node.extras?.kubuOrder !== index) throw Error('Invalid class gear part order');
    const extra = JSON.parse(node.extras.kubuGearPart || 'null');
    if (extra?.protection === 'helmet' || extra?.protection === 'vest')
      return { protection: extra.protection };
    const mesh = model.meshes[node.mesh];
    const source = mesh?.extras?.sourceShape;
    const faces = meshes.get(mesh?.name);
    const tr = node.translation || [0, 0, 0], sc = node.scale || [1, 1, 1];
    const authored = JSON.parse(node.extras.kubuOriginalTRS || 'null');
    const translation = authored && near(tr, authored[0])?authored[0]: tr;
    const scale = authored && near(sc, authored[1])?authored[1]: sc;
    if (!['blockChamferedMesh', 'fabricFlat', 'glass177', 'metalFlat'].includes(source) ||
        !faces?.length || !['head', 'torso', 'waist'].includes(extra?.anchor) ||
        translation.length !== 3 || scale.length !== 3 ||
        !translation.every(Number.isFinite) || !scale.every(x => Number.isFinite(x) && x > 0) ||
        !Number.isFinite(extra.restOffset) || !extra.color)
      throw Error('Invalid class gear node');
    // Після редагування Blender стара службова мітка може лишитися тією
    // самою. Об'єднуємо деталі лише якщо збігається їх реальна геометрія.
    const key = source + ':' + mesh.extras.kubuSourceKey + ':' + actualShapeKey(faces);
    if (!installed.has(key)) {
      const alias = source + '|item/classgear/' + installed.size;
      shapesMeshPrimitives[alias] = faces;
      installed.set(key, alias);
    }
    return {
      sourceIndex304: index,
      starterOnly: extra.starterOnly === true,
      medicalEmblem: extra.medicalEmblem === true,
      anchor: extra.anchor,
      center: [translation[0], translation[1] - extra.restOffset, translation[2]],
      size: scale,
      color: extra.color,
      shape: installed.get(key)
    };
  });
  const layouts = layoutIndices.map(indices => indices.map(i => {
    if (!parts[i]) throw Error('Invalid class gear scene');
    return parts[i];
  }));
  for (const id of Object.values(variants))
    if (!Number.isInteger(id) || !layouts[id]) throw Error('Invalid class gear layout');
  // Окремі авторські GLB-набори аптечок для магазинних медиків.
  const kits = JSON.parse(metadata?.kubuMedicKits304 || '{}');
  medicKits = Object.fromEntries(Object.entries(kits).map(([skin, mapping]) =>
    [skin, Object.fromEntries(Object.entries(mapping).map(([index, part]) => {
      if (!parts[part]) throw Error('Invalid medic kit');
      return [index, parts[part]];
    }))]));
  classGearLayouts = layouts;
  classGearVariants = variants;
  window.classGearModelStatus = () => ({
    variants: Object.keys(variants).length, layouts: layouts.length, nodes: parts.length, meshes: installed.size
  });
})();
void window.classGearModelReady.catch(() => {});

// Стандартна форма кожного класу зберігає весь початковий комплект.
// Додаткові скіни снайпера та інженера не мають декоративної сумки на спині.
// Старі вбудовані варіанти (до першого магазинного скіна) також є базовою формою.
// Лише старі запечені бойові моделі потребують спільної GPU/rig моделі для нових аптечок.
function getMedicCustomKit(skin, role) {
  return Object.hasOwn(classDefinitions, role) && classDefinitions[role].customMedicSkins.includes(skin);
}
function classBackPouchVisible(skin, role) {
  return skin < 9 || !Object.hasOwn(classDefinitions, role) || classDefinitions[role].backPouchForExtraSkins;
}

function classGear(id, p, P, emit, detail = true) {
  const key = [
    id, Number(!!P.zombie), Number(P.helmetOn !== false), P.helmetType ? 'asset' : 'legacy',
    Number(P.vestOn !== false), !P.vestType ? 'legacy' : P.vestType === 'none' ? 'none' : 'asset',
    Number(!!detail), Number(!!compactActorGeometry)
  ].join(':');
  const parts = classGearLayouts?.[classGearVariants?.[key]];
  if (!parts) throw Error('Class gear not loaded: ' + key);
  const A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3]));
  const H = p.headAxes89 || rigAxes(
    vsub(p[2], p[1]),
    typeof actorEquipment !== 'undefined' && actorEquipment && anim.has(actorEquipment) && !P.zombie
      ? [Math.cos(anim.get(actorEquipment).yaw), 0, Math.sin(anim.get(actorEquipment).yaw)] : A[0]
  );
  const bodyPart = (anchor, x, y, z, size, color, shape) => {
    if (anchor === 'torso') y = actorGearY(y, p);
    const center = vadd(p[0], vadd(vmul(A[0], x), vadd(vmul(A[1], y), vmul(A[2], z))));
    emit(center, A, size, color, shape);
  };
  const kit = id === "medic" && !P.zombie ? medicKits?.[P.skinVariant] : null;
  for (const original of parts) {
    const medicKitPart = kit?.[original.sourceIndex304];
    const part = medicKitPart || original;
    if (part.starterOnly && !classBackPouchVisible(P.skinVariant || 0, id)) continue;
    // Каска й бронежилет підбираються з окремих GLB магазину, а не
    // відтворюються за спрощеними розмірами в коді.
    if (part.protection) {
      const helmet = part.protection === 'helmet';
      for (const m of protectionMesh(part.protection, helmet ? P.helmetType : P.vestType, detail && !compactActorGeometry)) {
        const center = [m.x + m.w / 2, m.y + m.h / 2, m.z + m.d / 2];
        const color = P.skinStyle494?.blackGear ? commanderGearColor(m.c) : rigMix(m.c, P.team, helmet ? 0.25 : 0.17);
        if (helmet) compactHeadPart(emit, p[2], H, ...center, m.w, m.h, m.d, color, m.shape);
        else bodyPart('torso', ...center, [m.w, m.h, m.d], color, m.shape);
      }
      continue;
    }
    const baseColor = classGearColor(part.color, P);
    const color = P.skinStyle494?.blackGear && !medicKitPart && !part.medicalEmblem
      ? commanderGearColor(baseColor) : baseColor;
    if (part.anchor === 'head')
      compactHeadPart(emit, p[2], H, ...part.center, ...part.size, color, part.shape);
    else bodyPart(part.anchor, ...part.center, part.size, color, part.shape);
  }
}

function drawClassVoxelBody(
  p,
  P,
  emit,
  armed = false,
  preview = false,
  gunType = 'KX12',
  gunColor,
  detail = true
) {
  const actor = preview ? null : actorEquipment;
  if (P.zombie || (!armed && !preview && !P.class167))
    return drawVoxelBodyWithInventory(p, P, emit, armed, preview, gunType, gunColor, detail);
  const id = P.class167 || classIdentity(actor, gunType);
  const palette = {
    ...(P.characterClassPaletteResolved ? P : classPalette(P, id)),
    helmetOn: preview ? (P.helmetOn ?? true) : (actor?.helmet ?? (actor && actor === player ? ownedEquipmentState.helmet : P.helmetOn)),
    vestOn: preview ? (P.vestOn ?? true) : (actor?.vest ?? (actor && actor === player ? ownedEquipmentState.vest : P.vestOn)),
    helmetType: preview ? P.helmetType : (actor?.helmetType ?? (actor && actor === player ? ownedEquipmentState.helmetType : P.helmetType)),
    vestType: preview ? P.vestType : (actor?.vestType ?? (actor && actor === player ? ownedEquipmentState.vestType : P.vestType))
  };
  const result = drawVoxelBodyWithInventory(p, palette, emit, armed, preview, gunType, gunColor, detail);
  classGear(id, p, palette, emit, detail);
  return result;
}

const createClassBody = createBody;
createBody = function (actor) {
  const body = createClassBody(actor),
    source = actor.sourceMeshRuntime || actor;
  const id = classIdentity(source, classes[source.role || source.cls]?.gun);
  const raw = rigPalette(body.outfit ?? rigOutfit(source), source.team, source.zombie);
  body.localActorAppearance = source.zombie
    ? raw
    : {
        ...classPalette(raw, id),
        characterClassPaletteResolved: true,
        helmetOn: !!source.helmet,
        vestOn: !!source.vest,
        helmetType: source.helmetType,
        vestType: source.vestType
      };
  body.localClassRole = id;
  body.equipment92 = {
    localClassRole: id,
    helmet: !!source.helmet,
    vest: !!source.vest,
    helmetType: source.helmetType,
    vestType: source.vestType,
    zombie: !!source.zombie,
    team: source.team
  };
  return body;
};
function bodyRig(b, emit) {
  const prev = actorEquipment,
    p = b.points.map((q) => q.p),
    P = b.localActorAppearance || rigPalette(b.outfit || 0, b.team, b.zombie);
  actorEquipment = { ...b.equipment92, corpseChamferedMesh: true, x: p[0][0], z: p[0][2] };
  try {
    return rigParts(p, P, emit, false, false, 'KX12', undefined, true);
  } finally {
    actorEquipment = prev;
  }
}

// Завантажувач model-assets.js встановлює доступ до моделей перед стартом.
function protectionMesh() {
  return [];
}
