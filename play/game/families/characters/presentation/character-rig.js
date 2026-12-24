// Попередній скелет JavaScript: обчислює положення суглобів і викликає відтворення деталей персонажа.
// Потрібний для конфігурацій, які ще не перенесені на готові GLB.

'use strict';

let actorBodyAsset;
// Вузли сцени містять авторські трансформації; анімація коригує лише посадку й позу.
function emitActorBodyAsset(group, emit, colors, fit = {}) {
  const asset = actorBodyAsset;
  const dw = fit.width === undefined ? 0 : fit.width - asset.baseWidths[group];
  const dt = fit.top === undefined ? 0 : fit.top - asset.baseTop;
  for (const n of asset.groups[group]) {
    if (fit.skip?.(n)) continue;
    const [x, y, z] = n.position, [w, h, d] = n.size;
    const color = Array.isArray(n.color) ? n.color : colors[n.color];
    const shape = n.paint && fit.paint ? fit.paint(n.shape, n.paint) : n.shape;
    emit(x, y + (n.topScale ? dt / 2 : 0), z,
      w + (n.widthScale || 0) * dw, h + (n.topScale ? dt : 0), d, color, shape);
  }
}
// Blender експортує індексовані трикутники та власні властивості замість початкових метаданих. Іменовані порожні батьківські вузли зберігають суглоб кріплення, дочірні сітки можна редагувати.
function loadEditableBodyLayout(buffer, shapes) {
  const {view:dv, base, json:g} = openGLB(buffer, 'Character body layout');
  const groups = {}, baseWidths = {};
  let baseTop, added = 0;
  const access = i => modelAccessor(g, dv, base, i);
  const vertexKey = p => p.map(x => Math.round(x * 1e5)).join(',');
  const geometryKey = faces => faces.flatMap(([, p]) =>
    Array.from({length: p.length - 2}, (_, i) => [p[0], p[i + 1], p[i + 2]].map(vertexKey).sort().join(';'))
  ).sort().join('|');
  const groupNames = ['core', 'boot', 'vest', 'vestDetail', 'headband', 'helmet', 'visor', 'medic', 'legacyHelmet', 'legacyVest', 'neck', 'collar'];
  function visit(i, parent, group) {
    const node = g.nodes[i], extra = node.extras || {}, matrix = multiplyTransformMatrices(parent, nodeMatrix(node));
    if (extra.kubuBodyGroup) {
      group = extra.kubuBodyGroup;
      if (!groupNames.includes(group) || groups[group]) throw Error('Invalid character body group ' + group);
      groups[group] = [];
      if (Number.isFinite(extra.kubuBaseWidth)) baseWidths[group] = extra.kubuBaseWidth;
      if (Number.isFinite(extra.kubuBaseTop)) baseTop = extra.kubuBaseTop;
    }
    const mesh = g.meshes?.[node.mesh];
    if (mesh) {
      if (!group) throw Error('Parent body detail to a KUBU_BODY group: ' + node.name);
      const meta = typeof extra.kubuBodyPart === 'string'?JSON.parse(extra.kubuBodyPart): {};
      const color = meta.color || [1, 1, 1], source = meta.source;
      const position = matrix.slice(12, 15),
        size = [0, 4, 8].map(j => Math.hypot(...matrix.slice(j, j + 3)));
      if (!position.every(Number.isFinite) || !size.every(x => Number.isFinite(x) && x > 1e-8))
        throw Error('Invalid body part transform ' + node.name);
      const raw = [], posed = [];
      const materialDefined = mesh.primitives.some(p => p.material !== undefined);
      const det = matrix[0]*(matrix[5] * matrix[10] - matrix[9] * matrix[6]) -
        matrix[4]*(matrix[1] * matrix[10] - matrix[9] * matrix[2]) +
        matrix[8]*(matrix[1] * matrix[6] - matrix[5] * matrix[2]);
      for (const prim of mesh.primitives) {
        if ((prim.mode ?? 4) !== 4) throw Error('Body parts require triangle meshes');
        const vertices = access(prim.attributes.POSITION), idx = prim.indices === undefined?vertices.map((_, k) => k): access(prim.indices);
        const uv = prim.attributes.TEXCOORD_0 === undefined?null: access(prim.attributes.TEXCOORD_0);
        const tone = prim.material === undefined?1: (g.materials?.[prim.material]?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1]).slice(0, 3);
        if (idx.length % 3) throw Error('Invalid body part indices');
        for (let j = 0;j < idx.length;j += 3) {
          const ids = [idx[j], idx[j+(det < 0?2: 1)], idx[j+(det < 0?1: 2)]], pts = ids.map(k => vertices[k]);
          if (pts.some(p => !p || !p.every(Number.isFinite))) throw Error('Invalid body part vertex');
          raw.push([null, pts]);
          const q = pts.map(p => transformPointByMatrix(matrix, p).map((x, k) => (x - position[k])/size[k])),
            a = q[1].map((x, k) => x - q[0][k]), b = q[2].map((x, k) => x - q[0][k]),
            n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = Math.hypot(...n);
          if (len > 1e-10) posed.push([n.map(x => x / len), q, tone, uv?ids.map(k => uv[k]): undefined]);
        }
      }
      if (!posed.length) throw Error('Empty body part ' + node.name);
      // Зберігаємо розгортку форми та канали матеріалу, коли об'єкт лише переміщується або масштабується.
      const aligned = [1, 2, 4, 6, 8, 9].every(k => Math.abs(matrix[k]) < 1e-6) && [0, 5, 10].every(k => matrix[k] > 0);
      const unchanged = aligned && !materialDefined && source && shapes.has(source) && geometryKey(raw) === geometryKey(shapes.get(source));
      const part = {position, size, color, widthScale: meta.widthScale, topScale: meta.topScale, order: extra.kubuBodyOrder};
      if (unchanged) {
        part.shape = source === '__default'?undefined: source;
        part.paint = meta.paint;
      } else {
        const alias = (source || 'actorFlat')+'|item/body/' + added++;
        shapesMeshPrimitives[alias] = posed;
        part.shape = alias;
        if (materialDefined) part.color = [1, 1, 1];
      }
      groups[group].push(part);
    }
    for (const child of node.children || []) visit(child, matrix, group);
  }
  for (const i of g.scenes[g.scene || 0].nodes || []) visit(i, matrixIdentity, null);
  for (const name of groupNames) {
    if (!groups[name]?.length) throw Error('Missing body group ' + name);
    groups[name].sort((a, b) => (a.order ?? 0)-(b.order ?? 0));
    for (const p of groups[name]) delete p.order;
  }
  if (!Number.isFinite(baseTop) || !['core', 'boot', 'vest'].every(k => Number.isFinite(baseWidths[k])))
    throw Error('Missing character body fit properties');
  actorBodyAsset = {groups, baseWidths, baseTop};
}



const rigI = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1]
];
const rigMid = (a, b) => vmul(vadd(a, b), 0.5);
const rigColor = (c, k) => c.map((v) => clamp(v * k, 0, 1));
const rigMix = (a, b, k) => a.map((v, i) => v * (1 - k) + b[i] * k);
function rigPalette(n, team, zombie) {
  let o = outfits[n % outfits.length] || outfits[0],
    t = team == null ? [0.18, 0.42, 0.85] : teams[team]?.col || teams[0].col;
  return {
    n,
    skinVariant: !zombie && n >= 9 && n < outfits.length ? n : 0,
    cloth: zombie ? [0.33, 0.43, 0.24] : rigMix(o.c, t, 0.55),
    team: zombie ? [0.3, 0.5, 0.23] : t,
    helmet: o.helmet,
    vest: rigColor(o.c, 0.57),
    dark: [0.105, 0.13, 0.16],
    skin: zombie ? [0.52, 0.67, 0.34] : [0.86, 0.66, 0.45],
    hair: [0.055, 0.052, 0.052],
    zombie
  };
}
function rigPose(phase = 0, move = 0, preview = false, zombie = false) {
  let stride = Math.sin(phase) * 0.29 * move,
    bob = Math.abs(Math.sin(phase)) * 0.025 * move,
    p = [
      [0, 0.73 + bob, 0],
      [0, 1.22 + bob, 0],
      [0, 1.55 + bob, 0],
      [-0.365, 1.22 + bob, 0],
      [-0.39, 1.0 + bob, -0.13],
      [-0.16, 1.065 + bob, -0.34],
      [0.365, 1.22 + bob, 0],
      [0.38, 0.99 + bob, -0.14],
      [0.12, 1.08 + bob, -0.6],
      [-0.15, 0.72 + bob, 0],
      [-0.15, 0.4 + bob, stride * 0.53],
      [-0.15, 0.125 + Math.max(0, -stride) * 0.31, stride],
      [0.15, 0.72 + bob, 0],
      [0.15, 0.4 + bob, -stride * 0.53],
      [0.15, 0.125 + Math.max(0, stride) * 0.31, -stride]
    ];
  if (preview) {
    p[4] = [-0.43, 0.96, -0.07];
    p[5] = [-0.2, 1.02, -0.35];
    p[7] = [0.43, 0.99, -0.06];
    p[8] = [0.25, 1.04, -0.38];
  }
  if (zombie) {
    p[4] = [-0.38, 1.09, -0.29];
    p[5] = [-0.37, 1.05, -0.54];
    p[7] = [0.38, 1.09, -0.29];
    p[8] = [0.37, 1.05, -0.54];
  }
  return p;
}
function rigAxes(up, right) {
  let y = vnorm(up);
  if (Math.hypot(...y) < 0.5) y = [0, 1, 0];
  let x = vsub(right, vmul(y, vdot(right, y)));
  if (Math.hypot(...x) < 0.025) {
    const ref =
      Math.abs(y[0]) <= Math.abs(y[1]) && Math.abs(y[0]) <= Math.abs(y[2])
        ? [1, 0, 0]
        : Math.abs(y[1]) <= Math.abs(y[2])
          ? [0, 1, 0]
          : [0, 0, 1];
    x = vsub(ref, vmul(y, vdot(ref, y)));
  }
  x = vnorm(x);
  return [x, y, vnorm(vcross(x, y))];
}

function compactHeadPart(emit, center, H, x, y, z, w, h, d, col, shape) {
  const sx = 0.89,
    sy = 0.94,
    sz = 0.94,
    baseY = -0.245;
  emit(
    vadd(center, vadd(vmul(H[0], x * sx), vadd(vmul(H[1], baseY + (y - baseY) * sy), vmul(H[2], z * sz)))),
    H,
    [w * sx, h * sy, d * sz],
    col,
    shape
  );
}

// Розміри рук з нейтральної пози персонажа в меню: плечова і променева ділянки.
const actorArmUpper = 0.270, actorArmLower = 0.265;
const actorArmReach = actorArmUpper + actorArmLower - 0.008;
function actorBodyWidth(role) {
  return role === 'support' ? 0.65 : role === 'recon' || role === 'medic' ? 0.57 : 0.605;
}
function actorLegWidth(role) {
  return role === 'support' ? 0.292 : role === 'recon' || role === 'medic' ? 0.265 : 0.28;
}
// Перерізи рукава й рукавички третьої особи; моделі першої особи мають власну посадку.
function actorArmWidth(role, zombie = false) {
  return zombie ? 0.25 : role === 'support' ? 0.252 : role === 'recon' || role === 'medic' ? 0.23 : 0.242;
}
function actorGearY(y, p) {
  const t = clamp((y - 0.075) / 0.14, 0, 1),
    height = Math.hypot(...vsub(p.headSeat89 ? vadd(p.headSeat89, [0, 0.245, 0]) : p[2], p[0])),
    extra = p.rigBodyExtraLength ?? clamp((height - 0.65) * 0.8, 0, 0.148);
  return y + extra * t * t * (3 - 2 * t);
}

function actorHeadSeat(p, A, H, emit, cloth, halfHead) {
  if (p.headSeat89) {
    const top = p.rigBodyTopHeight ?? clamp(vdot(vsub(p.headSeat89, p[0]), A[1]) + 0.04, 0.36, 0.72);

    const neck = p.headNeck89 || p.headSeat89,
      center = rigMid(p.headSeat89, neck);
    emitActorBodyAsset('neck', (...args) => rigEmitOffset(center, A, emit, ...args), { cloth });
    return top;
  }
  const jaw = vsub(p[2], vmul(H[1], halfHead));
  const top = clamp(vdot(vsub(jaw, p[0]), A[1]) + 0.025, 0.36, 0.72);
  emitActorBodyAsset('collar', (...args) => rigEmitOffset(jaw, H, emit, ...args), { cloth });
  return top;
}

// Відображення готового тіла персонажа, кінцівок і черевиків.
function voxelRigidSegment(a, b, ref, w, d, col, emit, overlap = 0.035, variant = 0, part = null, resolvedShape = null) {
  const vec = vsub(a, b),
    length = Math.hypot(...vec);
  if (length < 0.01) return;
  emit(
    rigMid(a, b),
    rigAxes(vec, ref),
    [w, length + overlap, d],
    col,
    resolvedShape ?? (part
      ? paintedSkinShape('fabricFlat', part, variant)
      : compactActorGeometry
        ? 'fabricFlat'
        : clothPaintShape('fabricFlat'))
  );
}
// Руки третьої особи використовують ті самі жорсткі сегменти, що й ноги.
function worldVoxelArm(
  a,
  b,
  c,
  ref,
  w,
  col,
  hand,
  emit,
  skin,
  gripFrame = null,
  shoulderSide = 0,
  torso = null,
  variant = 0
) {
  const upper = vnorm(vsub(b, a)),
    lower = vnorm(vsub(c, b)),
    ul = Math.hypot(...vsub(b, a)),
    fl = Math.hypot(...vsub(c, b));
  if (ul < 0.015 || fl < 0.015) return;
  // Зберігаємо позицію руки й хвату, скорочуємо лише переріз рукава.
  const width = w * 0.88,
    fore = width * 0.97,
    glove = fore * 0.97;
  const root = vsub(a, vmul(upper, Math.min(0.077, ul * 0.22)));
  const wrist = vsub(c, vmul(lower, Math.min(0.095, fl * 0.64))),
    tip = vadd(c, vmul(lower, gripFrame?.mineCarry ? 0.05 : 0.092));
  const L = rigAxes(lower, ref);
  const stretch = (from, to, A, size, color, shape) => {
    const length = Math.hypot(...vsub(to, from));
    if (length > 0.01) emit(rigMid(from, to), A, [size, length, size], color, shape);
  };
  // Та сама побудова жорстких сегментів, що й для колін, зі збереженням оригінальної руки.
  voxelRigidSegment(root, b, ref, width, width * 0.98, col, emit, 0.05, variant, skin ? null : 'sleeve');
  // З'єднання ліктя лишається перекритим на 0.0275; біля манжети
  // лише 2 мм нахльосту під рукавичкою, не ширші виступи тканини на долоні.
  const sleeveStart = vsub(b, vmul(lower, 0.0275)),
    sleeveEnd = vsub(wrist, vmul(lower, 0.008));
  if (Math.hypot(...vsub(wrist, b)) >= 0.01)
    voxelRigidSegment(sleeveStart, sleeveEnd, ref, fore, fore * 0.98, col, emit, 0, variant, skin ? null : 'sleeve');
  stretch(
    vsub(wrist, vmul(lower, 0.01)),
    tip,
    L,
    glove,
    hand,
    skin
      ? 'worldSkinHandJoined'
      : paintedSkinShape('worldGloveJoined', 'glove', variant)
  );
}
// Посадка штанини в авторську верхню частину черевика. Спільна точка
// кріплення для всіх поз; сам GLB, положення стопи й довжини кісток незмінні.
const bootUpperParts = new WeakMap();
function bootCuffAttachment(base, axes) {
  const parts = actorBodyAsset.groups.boot;
  let upper = bootUpperParts.get(parts);
  if (!upper) {
    upper = parts.reduce((best, part) =>
      part.position[1] + part.size[1] * .5 > best.position[1] + best.size[1] * .5 ? part : best);
    bootUpperParts.set(parts, upper);
  }
  const top = upper.position[1] + upper.size[1] * .5;
  // Кінець гомілки всередині черевика, а не над його скошеним краєм.
  const depth = Math.min(.065, upper.size[1] * .48);
  const rear = upper.position[2] * .35;
  return vadd(base, vadd(vmul(axes[1], top - depth),
    vadd(vmul(axes[0], upper.position[0] * .35), vmul(axes[2], rear))));
}
// Межі беруться з готової GLB-сітки. Кеш на самій сітці не переживає
// заміну ресурсу, а перевірка не створює жодної вершини.
const legSurfaceBounds = new WeakMap();
function legShapeBounds(shape) {
  const faces = facesMeshPrimitives(shape);
  if (!legSurfaceBounds.has(faces)) {
    const low=[Infinity,Infinity,Infinity], high=[-Infinity,-Infinity,-Infinity], unique=new Map();
    for (const [,points] of faces) for (const q of points) {
      unique.set(q.join(','),q);
      for (let i=0;i<3;i++) {
        low[i]=Math.min(low[i],q[i]); high[i]=Math.max(high[i],q[i]);
      }
    }
    legSurfaceBounds.set(faces,{low,high,points:[...unique.values()]});
  }
  return legSurfaceBounds.get(faces);
}
function legSegmentFloor(a,b,ref,w,d,overlap,bounds,target) {
  const direction=vsub(a,b), length=Math.hypot(...direction);
  if (length<.01) return Infinity;
  const A=rigAxes(direction,ref), center=(a[1]+b[1])*.5;
  const x=A[0][1]*w,y=A[1][1]*(length+overlap),z=A[2][1]*d;
  const low=bounds.low,high=bounds.high;
  const envelope=center+Math.min(x*low[0],x*high[0])+Math.min(y*low[1],y*high[1])+Math.min(z*low[2],z*high[2]);
  // Більшість поз проходить дешевий тест меж. Торкання скошеного
  // краю перевіряємо за справжніми вершинами, а не за уявним кубом.
  if(envelope>=target)return envelope;
  let min=Infinity;
  for(const q of bounds.points)min=Math.min(min,center+x*q[0]+y*q[1]+z*q[2]);
  return min;
}
function legShinStart(knee,cuff) {
  const shin=vsub(cuff,knee), length=Math.hypot(...shin);
  return length<.01?knee:vsub(knee,vmul(shin,Math.min(.0375,length*.25)/length));
}
function legFloorHeight(a,b,c,ref,w,bounds,target) {
  return Math.min(legSegmentFloor(a,b,ref,w,w*.98,.07,bounds,target),
    legSegmentFloor(legShinStart(b,c),c,ref,w*.96,w*.95,0,bounds,target));
}
// У двійковому пошуку потрібна лише відповідь «вище підлоги?».
// Спочатку перевіряємо гомілку, яка найчастіше торкається підлоги;
// при невдачі не обчислюємо межі стегна. Точний мінімум лишається
// для початкового тесту та резервного вибору, щоб не змінювати пози.
function legFloorFits(a,b,c,ref,w,bounds,target) {
  return legSegmentFloor(legShinStart(b,c),c,ref,w*.96,w*.95,0,bounds,target)>=target &&
    legSegmentFloor(a,b,ref,w,w*.98,.07,bounds,target)>=target;
}
// При низькому присіданні широкий рукав штанини міг зайти під підлогу,
// хоча підошва була правильною. Коригуємо лише візуальне коліно: таз,
// стопа, колізія, авторські сітки й ключові кадри лишаються без змін.
function groundedLegKnee(a,b,c,ref,w,shape,floorY) {
  if (!Number.isFinite(floorY)) return b;
  const bounds=legShapeBounds(shape), target=floorY+.001;
  const initial=legFloorHeight(a,b,c,ref,w,bounds,target);
  if(initial>=target)return b;
  let best=b,bestFloor=initial,bestDistance=Infinity,valid=false;
  const top=Math.max(b[1],a[1]-.025);
  for (const toward of [0,.25,.5,.75,1]) {
    const candidate=[b[0]+(c[0]-b[0])*toward,top,b[2]+(c[2]-b[2])*toward];
    const height=legFloorHeight(a,candidate,c,ref,w,bounds,target);
    if(height>=target){
      // Знаходимо найменше переміщення уздовж обраного напряму.
      let lo=0,hi=1;
      const delta=vsub(candidate,b);
      const along=t=>[b[0]+delta[0]*t,b[1]+delta[1]*t,b[2]+delta[2]*t];
      for(let i=0;i<9;i++){
        const mid=(lo+hi)*.5, q=along(mid);
        if(legFloorFits(a,q,c,ref,w,bounds,target))hi=mid;else lo=mid;
      }
      const q=along(hi),dist=Math.hypot(...vsub(q,b));
      if(!valid||dist<bestDistance){valid=true;best=q;bestDistance=dist;}
    }else if(!valid&&height>bestFloor){bestFloor=height;best=candidate;}
  }
  return best;
}
function worldVoxelLeg(a, b, c, ref, w, col, emit, variant = 0, human = true, floorY = null) {
  const shape=human?paintedSkinShape('fabricFlat','leg',variant):
    compactActorGeometry?'fabricFlat':clothPaintShape('fabricFlat');
  const knee=groundedLegKnee(a,b,c,ref,w,shape,floorY);
  // Спільна точка з'єднання коліна для двох готових деталей.
  voxelRigidSegment(a,knee,ref,w,w*.98,col,emit,.07,variant,human?'leg':null,shape);
  if(Math.hypot(...vsub(c,knee))<.01)return;
  voxelRigidSegment(legShinStart(knee,c),c,ref,w*.96,w*.95,col,emit,0,variant,human?'leg':null,shape);
}
// Нахиляємо весь чобіт навколо щиколотки, зберігаючи всі деталі.
function worldFootAxes(p, k, A) {
  const t = p.footPitch?.[k] || 0;
  if (!t) return A;
  const c = Math.cos(t),
    s = Math.sin(t);
  return [A[0], vadd(vmul(A[1], c), vmul(A[2], s)), vadd(vmul(A[2], c), vmul(A[1], -s))];
}
// Авторська сцена чобота анімується як одне ціле навколо щиколотки.
function worldVoxelBoot(base, A, width, P, emit, detail = true) {
  const at = (...args) => rigEmitOffset(base, A, emit, ...args);
  const dark = P.boot || P.dark, sole = P.bootSole || rigMix(dark, [0.13, 0.15, 0.17], 0.6);
  emitActorBodyAsset('boot', at, {dark, sole}, {
    width, paint: shape => P.zombie ? shape : paintedSkinShape(shape, 'boot', P.skinVariant || 0)
  });
}
function voxelHandColor(P) {
  return P.glove || rigMix([0.075, 0.085, 0.1], P.vest, 0.2);
}
function drawVoxelBody(
  p,
  P,
  emit,
  armed = false,
  preview = false,
  gunType = 'KX12',
  gunColor = [0.25, 0.28, 0.3],
  detail = true
) {
  let grip = armed && !P.zombie ? armsArmRig(p, gunType) : null,
    A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3])),
    H =
      p.headAxes89 ||
      rigAxes(
        vsub(p[2], p[1]),
        typeof actorEquipment !== 'undefined' && actorEquipment && anim.has(actorEquipment) && !P.zombie
          ? [Math.cos(anim.get(actorEquipment).yaw), 0, Math.sin(anim.get(actorEquipment).yaw)]
          : A[0]
      ),
    c = P.cloth,
    d = P.dark,
    t = P.skinStyle494?.blackGear ? P.cloth : P.team,
    s = P.skin,
    v = P.vest;
  const at = (base, ax, x, y, z, w, h, dep, col, shape) =>
      emit(
        vadd(base, vadd(vmul(ax[0], x), vadd(vmul(ax[1], y), vmul(ax[2], z)))),
        ax,
        [w, h, dep],
        col,
        shape
      ),
    Traw = (...a) => at(p[0], A, ...a),
    T = (x, y, ...a) => Traw(x, actorGearY(y, p), ...a),
    F = (...a) => compactHeadPart(emit, p[2], H, ...a);
  const role = P.class167 || 'assault',
    heavy = role === 'support',
    slim = role === 'recon' || role === 'medic',
    bodyWidth = actorBodyWidth(role);
  const trim = rigColor(c, 1.13),
    ink = P.skinStyle494?.blackGear ? d : rigMix(d, [0.035, 0.045, 0.055], 0.35);

  const top = actorHeadSeat(p, A, H, emit, c, 0.245),
    shoulderTorso = { origin: p[0], axes: A, width: bodyWidth, top, depth: 0.415 };
  const bodyColors = {
    cloth: c, ink, vest: v, vestLight: rigColor(v, 1.22), vestDark: rigColor(v, 0.72),
    vestBright: rigColor(v, 1.25), trim, team: t, helmet: P.helmet, dark: d
  };
  emitActorBodyAsset('core', Traw, bodyColors, {
    width: bodyWidth, top,
    skip: P.zombie ? n => n.paint === 'belt' : undefined,
    paint: (shape, part) => part === 'torso' && P.zombie
      ? P.zombieWounds ? 'infectedTorso90' : shape
      : paintedSkinShape(shape, part, part === 'belt' && !(P.skinVariant >= 32 && P.skinVariant <= 36) ? 0 : P.skinVariant || 0)
  });
  if (P.vestOn !== false && !P.vestType) {
    emitActorBodyAsset('vest', T, bodyColors, {width: slim ? 0.45 : heavy ? 0.57 : 0.51});
    if (detail && !P.zombie) emitActorBodyAsset('vestDetail', T, bodyColors);
  }

  const faceID = { assault: 0, recon: 1, medic: 2, engineer: 3, support: 4 }[role] ?? 0;
  paintHead(F, P, faceID, detail);
  if (!P.zombie && !P.class167 && P.helmetOn !== false) {
    if (P.n === 0) emitActorBodyAsset('headband', F, bodyColors);
    else {
      emitActorBodyAsset('helmet', F, bodyColors);
      if ([1, 2, 6].includes(P.n)) emitActorBodyAsset('visor', F, bodyColors);
      if (P.n === 4) emitActorBodyAsset('medic', F, bodyColors);
    }
  }

  for (let [i, j, k] of [
    [3, 4, 5],
    [6, 7, 8]
  ]) {
    // Живі заражені та солдати мають спільну жорстку геометрію плеча, ліктя й зап'ястка. Заражені зберігають власні пози, тканину й відкриті зелені руки.
    const width = actorArmWidth(P.class167);
    const shoulder = p[i];
    worldVoxelArm(
      shoulder,
      p[j],
      p[k],
      A[0],
      width,
      c,
      P.zombie ? s : voxelHandColor(P),
      emit,
      P.zombie,
      p.firearmGrip87?.[k],
      i === 3 ? -1 : 1,
      shoulderTorso,
      P.skinVariant
    );
  }
  const legAxes = rigAxes(
    actorEquipment?.corpseChamferedMesh ? vsub(p[1], p[0]) : [0, 1, 0],
    vsub(p[12], p[9])
  );
  for (let [i, j, k] of [
    [9, 10, 11],
    [12, 13, 14]
  ]) {
    const legW = actorLegWidth(P.class167),
      foot = actorEquipment?.corpseChamferedMesh
        ? rigAxes(vsub(p[j], p[k]), legAxes[0])
        : worldFootAxes(p, k, legAxes);
    worldVoxelLeg(
      p[i],
      p[j],
      bootCuffAttachment(p[k], foot),
      legAxes[0],
      legW,
      c,
      emit,
      P.skinVariant || 0,
      !P.zombie,
      p.renderFloorY
    );
    worldVoxelBoot(p[k], foot, legW, P, emit, detail);
  }
  if (grip)
    for (let g of gunModel(gunType, gunColor))
      at(
        grip.origin,
        grip.G,
        (g.x + g.w / 2) * grip.scale,
        (g.y + g.h / 2) * grip.scale,
        (g.z + g.d / 2) * grip.scale,
        g.w * grip.scale,
        g.h * grip.scale,
        g.d * grip.scale,
        g.c,
        g.shape
      );
  if (!P.zombie && !P.class167 && typeof actorEquipment !== 'undefined' && actorEquipment) {
    let eq = actorEquipment;
    if (eq.helmet) emitActorBodyAsset('legacyHelmet', F, bodyColors);
    if (eq.vest) emitActorBodyAsset('legacyVest', T, bodyColors);
  }
}

function rigOutfit(b) {
  if (b === player) return Number.isInteger(b.localCharacterOutfit) ? b.localCharacterOutfit : outfit;
  return Number.isInteger(b.outfit)
    ? b.outfit
    : ({
      assault: 0,
      scout: 1,
      heavy: 2,
      engineer: 3,
      medic: 4,
      kx24: 5,
      mx13: 6,
      vx24: 7,
      ex16: 3,
      hx44: 8
    }[
        b.role || b.cls
      ] ?? 0);
}
const motionCharacterRig = new WeakMap();
soldier = function (b) {
  let now = performance.now(),
    m = motionCharacterRig.get(b);
  if (!m) m = { x: b.x, z: b.z, t: now, phase: b.phase || 0, blend: 0 };
  let dt = clamp((now - m.t) / 1000, 0, 0.1),
    speed = dt > 0 ? hypot(b.x - m.x, b.z - m.z) / dt : 0,
    walking = b.moving || speed > 0.3;
  m.blend += (Number(walking) - m.blend) * Math.min(1, dt * 12);
  m.phase += dt * (7 + Math.min(6, speed));
  m.x = b.x;
  m.z = b.z;
  m.t = now;
  motionCharacterRig.set(b, m);
  let points = rigPose(b.phase ?? m.phase, m.blend, false, b.zombie).map((v) => actorLocal(b, ...v));
  rigParts(
    points,
    rigPalette(rigOutfit(b), b.team, b.zombie),
    orientedBox,
    true,
    false,
    classes[b.role || b.cls]?.gun || 'KX12'
  );
};
const bodyBefore = createBody;
createBody = function (b) {
  let body = bodyBefore(b),
    m = motionCharacterRig.get(b),
    p = m ? actorPose(b, m) : rigPose(b.phase || 0, 0, false, b.zombie, b.crouchAmount || 0);
  body.outfit = b === player || b.own ? outfit : rigOutfit(b);
  for (let i = 0; i < p.length; i++) {
    let q = body.points[i],
      velocity = vsub(q.p, q.old);
    q.p = actorLocal(b, ...p[i]);
    q.old = vsub(q.p, velocity);
    q.r = i === 2 ? 0.245 : i === 1 ? 0.19 : i === 0 ? 0.17 : i === 11 || i === 14 ? 0.12 : 0.105;
  }
  body.links = body.links.map(([i, j]) => [i, j, Math.hypot(...vsub(body.points[i].p, body.points[j].p))]);
  return body;
};

function renderRig(canvas,yaw,pitch,selected=null){
  return renderNativeRig(canvas,yaw,pitch,selected);
}

const arsenalCharacterRig = renderArsenal;
renderArsenal = function () {
  arsenalCharacterRig();
  let character = inventorySlot === 6;
  let left = $('weaponList').previousElementSibling,
    right = $('skinList').previousElementSibling;
  if (left) left.textContent = character ? 'OPERATORS' : 'WEAPONS';
  if (right) right.textContent = character ? "SELECT OPERATOR" : "WEAPON SKINS";
  if (character) {
    for (let [i, b] of [...$('weaponList').children].entries()) {
      let sw = b.querySelector('.outfitSwatch');
      if (!sw) continue;
      let c = document.createElement('canvas');
      c.className = 'rigThumb';
      sw.replaceWith(c);
      renderRig(c, -0.34, 0.06, i);
    }
  }
};
