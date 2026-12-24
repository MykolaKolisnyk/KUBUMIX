// Працює з моделями рук від першої особи: завантажує GLB, застосовує пози та передає геометрію у буфер
// камери.

'use strict';
// Джерела всіх вершин: arm-template.glb, arm-paint.glb, infected-arm.glb.
// JavaScript лише читає готові грані, обирає матеріали та трансформує їх під час анімації.
// Якщо GLB недоступний, рука не малюється: запасної процедурної геометрії немає.
(function () {
  let template = null,
    paint = null,
    infected = null;
  // Робочі буфери лише для поз моделі; фізика та матеріали GLB не змінюються.
  const armFacesWork = new WeakMap();
  function armEdge(q) {
    for (let j = 1; j < q.length; j++) {
      const d = Math.hypot(q[j][0] - q[0][0], q[j][2] - q[0][2]);
      if (d > 1e-6) return d;
    }
    return 0;
  }
  // Одяг усіх скінів запечено у GLB відповідно до моделей третьої особи.
  const stats = {
    state: 'loading',
    assetArms: 0,
    fallbackArms: 0,
    paintedSleeves: 0,
    paintedGloves: 0,
    infectedArms: 0,
    infectedViewArms: 0,
    infectedShoulderArms: 0
  };
  window.firstPersonModelStatus = () => ({ ...stats });
  function read(buffer) {
    const {view:d,base:bin,json:g}=openGLB(buffer, 'First person model');
    const meta = JSON.parse(g.scenes[g.scene || 0]?.extras?.kubuArmMetadata || 'null');
    if (!meta) throw Error('Missing Blender arm metadata');
    const parts = {}, bindings = {};
    const access = i => modelAccessor(g, d, bin, i);
    // Blender може переставляти вершини або розділяти їх на швах UV і нормалей. Власний атрибут кута зберігає чотирикутники й прив'язки кілець.
    for (const mesh of g.meshes) {
      const tones = JSON.parse(mesh.extras?.kubuArmTones || 'null');
      if (!Array.isArray(tones) || !tones.length) throw Error('Missing arm face materials');
      const corners = new Array(tones.length * 4), triangles = new Set();
      for (const prim of mesh.primitives) {
        const a = prim.attributes;
        if ((prim.mode ?? 4) !== 4 || prim.indices === undefined ||
           [a.POSITION, a._KUBU_CORNER, a._KUBU_NORMAL, a._KUBU_UV].some(v => v === undefined))
          throw Error('Invalid indexed arm model');
        const xyz = access(a.POSITION), norm = access(a._KUBU_NORMAL), uv = access(a._KUBU_UV), ids = access(a._KUBU_CORNER), ix = access(prim.indices);
        if (xyz.length !== ids.length || norm.length !== ids.length || uv.length !== ids.length || ix.length % 3)
          throw Error('Invalid arm corner lengths');
        for (let i = 0;i < ids.length;i++) {
          const k = ids[i], entry = [xyz[i], norm[i], uv[i].slice(0, 2)];
          if (!Number.isInteger(k) || k < 0 || k >= corners.length || entry.some(p => !p.every(Number.isFinite)))
            throw Error('Invalid arm corner');
          if (corners[k] && JSON.stringify(corners[k]) !== JSON.stringify(entry)) throw Error('Conflicting arm corner');
          corners[k] = entry;
        }
        for (let i = 0;i < ix.length;i += 3) {
          const q = ix.slice(i, i + 3).map(k => ids[k]);
          if (q.some(k => k === undefined) || new Set(q).size !== 3 || !q.every(k => Math.floor(k / 4) === Math.floor(q[0] / 4)))
            throw Error('Invalid arm triangle');
          triangles.add(q.sort((a, b) => a - b).join(','));
        }
      }
      if (mesh.extras.kubuArmBindings) bindings[mesh.name] = JSON.parse(mesh.extras.kubuArmBindings);
      let expectedTriangles = 0;
      parts[mesh.name] = tones.map((tone, i) => {
        const a = i * 4, c = corners.slice(a, a + 4);
        const first = triangles.has([a, a + 1, a + 2].join(','));
        const second = triangles.has([a, a + 2, a + 3].join(','));
        if (!first || [0, 1, 2].some(j => !c[j]) || (second && !c[3]))
          throw Error('Incomplete arm face');
        // Трикутні торці дублюють останній кут у рендерері чотирикутників.
        if (!second) c[3] = c[2];
        expectedTriangles += second?2: 1;
        return [c[0][1], c.map(v => v[0]), tone, c.map(v => v[2])];
      });
      if (triangles.size !== expectedTriangles) throw Error('Unexpected arm triangle count');
    }
    return {
      c: meta.canonical, parts, rigs: meta.rigs, bindings,
      contactProfile: meta.contactProfile,
      skinVariants: meta.skinVariants
    };
  }
  async function load(file) {
    return read(await fetchModelData(modelResourceURL('characters/first-person/' + file)));
  }
  window.firstPersonModelReady = Promise.all([
    load('arm-template.glb'),
    load('arm-paint.glb'),
    load('infected-arm.glb')
  ])
    .then(([base, colors, zombie]) => {
      // Перевіряємо повний набір кольорових моделей, щоб не підміняти скін звичайним рукавом.
      const variants = [0, ...Array.from({length: 28}, (_, i) => i + 9)];
      if (!base.parts.armSleeveContinuous || !base.parts.armEndContinuous ||
          !Array.isArray(colors.skinVariants) ||
          colors.skinVariants.length !== variants.length ||
          variants.some(v => !colors.skinVariants.includes(v) ||
            !colors.parts['sleeve' + v]?.length || !colors.parts['glove' + v]?.length))
        throw Error('Incomplete first-person skin models');
      const profile = base.contactProfile;
      if (!Array.isArray(profile) || profile.length !== 8 ||
          profile.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)))
        throw Error('Invalid arm contact profile');
      // Профіль хвату завантажуємо з моделлю, зберігаючи порядок і точні значення.
      voxelArmProfile = profile;
      template = base;
      paint = colors;
      infected = prepareInfected(zombie);
      stats.state = 'ready';
    })
    .catch((e) => {
      stats.state = 'error';
      throw e;
    });
  void window.firstPersonModelReady.catch(() => {});
  // Читаємо профілі прив'язки з реальних вершин GLB та базових кадрів суглобів. Кожне кільце — авторський суглоб; анімація оновлює лише трансформацію.
  function prepareInfected(asset) {
    const result = {};
    for (const name of ['straight', 'shoulder']) {
      const bind = asset.rigs[name],
        profiles = bind.rings.map(() => Array(8)),
        sleeve = asset.parts[name + 'Sleeve'],
        skin = asset.parts[name + 'Skin'],
        sleeveBindings = asset.bindings[name + 'Sleeve'],
        skinBindings = asset.bindings[name + 'Skin'];
      for (const [mesh, bindings] of [
        [sleeve, sleeveBindings],
        [skin, skinBindings]
      ])
        for (let f = 0; f < mesh.length; f++)
          for (let j = 0; j < 4; j++) {
            const [r, k] = bindings[f][j],
              p = mesh[f][1][j],
              ring = bind.rings[r];
            if (!profiles[r][k]) {
              const world = bind.frame.reduce(
                  (q, a, i) => vadd(q, vmul(a, p[i] * bind.size[i])),
                  bind.center
                ),
                offset = vsub(world, ring.center);
              profiles[r][k] = [vdot(offset, ring.x) / ring.halfW, vdot(offset, ring.z) / ring.halfD];
            }
          }
      if (profiles.some((p) => Array.from(p).some((q) => !q || !q.every(Number.isFinite))))
        throw Error('Incomplete infected bind geometry');
      // Довжину переходу від тулуба до прямої частини рукава беремо з
      // еталонного скелета GLB. Відношення до ширини не залежить від масштабу моделі.
      let shoulderReach = 0;
      for (let i = 1; i <= bind.shoulderPanels; i++)
        shoulderReach += Math.hypot(...vsub(bind.rings[i].center, bind.rings[i - 1].center));
      const reachRatio = shoulderReach / (2 * bind.rings[bind.shoulderPanels].halfW);
      result[name] = { profiles, sleeve, skin, sleeveBindings, skinBindings, panels: bind.shoulderPanels, reachRatio };
    }
    return result;
  }
  function poseInfected(rear, palm, ref, width, cloth, handColor, emit, fit) {
    const length = Math.hypot(...vsub(palm, rear)),
      corr = fit.viewCorrection || 1,
      back = Math.min((fit.back ?? 0.095) * corr, length * 0.68),
      tip = (fit.tip ?? 0.092) * corr;
    if (![length, back, tip, width].every((x) => Number.isFinite(x) && x > 0) || length < 0.01) return null;
    const axis = vnorm(vsub(palm, rear)),
      frame = rigAxes(axis, ref),
      seam = vsub(palm, vmul(axis, back)),
      end = vadd(palm, vmul(axis, tip)),
      size = [width, Math.max(0.1, Math.hypot(...vsub(end, rear))), width];
    const w = fit.width ?? width * 0.89,
      d = fit.depth ?? width * 0.84,
      torso = fit.shoulder?.torso,
      // Плавне плече має займати помітну ділянку рукава, але не заходити
      // на кисть навіть під час коротких поз атаки або руху.
      distance = Math.min(w * infected.shoulder.reachRatio, (length - back) * 0.60),
      shoulder = !!torso && distance > 0.005;
    const mesh = infected[shoulder ? 'shoulder' : 'straight'],
      N = mesh.profiles[0].length,
      points = [],
      avg = (p) => p.reduce((q, x) => vadd(q, vmul(x, 1 / p.length)), [0, 0, 0]);
    const bone = (i, origin, dir, sw, sd) => {
      const basis = rigAxes(dir, ref);
      return mesh.profiles[i].map(([x, z]) =>
        vadd(origin, vadd(vmul(basis[0], x * sw * 0.5), vmul(basis[2], z * sd * 0.5)))
      );
    };
    if (shoulder) {
      const side = fit.shoulder.side || Math.sign(vdot(vsub(rear, torso.origin), torso.axes[0])) || 1;
      const rootDir = vnorm(vadd(axis, vmul(torso.axes[0], side * 0.85))),
        finish = vadd(rear, vmul(axis, distance));
      const offsets = bone(0, [0, 0, 0], rootDir, w * 0.72, d * 0.72);
      const bounds = [
          [-torso.width * 0.4, torso.width * 0.4],
          [0.035, torso.top - 0.052],
          [-torso.depth * 0.38, torso.depth * 0.38]
        ],
        localRear = vsub(rear, torso.origin);
      const root = torso.axes.reduce((q, a, i) => {
        const extent = Math.max(...offsets.map((x) => Math.abs(vdot(x, a)))),
          lo = bounds[i][0] + extent,
          hi = bounds[i][1] - extent;
        return vadd(q, vmul(a, lo <= hi ? clamp(vdot(localRear, a), lo, hi) : (lo + hi) * 0.5));
      }, torso.origin.slice());
      points.push(bone(0, root, rootDir, w * 0.72, d * 0.72));
      const span = Math.hypot(...vsub(finish, root)),
        a = vadd(root, vmul(rootDir, span * 0.3)),
        b = vsub(finish, vmul(axis, span * 0.3));
      for (let i = 1; i <= mesh.panels; i++) {
        const t = i / mesh.panels,
          u = 1 - t,
          origin = vadd(
            vadd(vmul(root, u * u * u), vmul(a, 3 * u * u * t)),
            vadd(vmul(b, 3 * u * t * t), vmul(finish, t * t * t))
          );
        const tangent = vnorm(
          vadd(vadd(vmul(vsub(a, root), u * u), vmul(vsub(b, a), 2 * u * t)), vmul(vsub(finish, b), t * t))
        );
        const fullness = 0.72 + 0.28 * t * t * (3 - 2 * t) - 0.035 * Math.sin(Math.PI * t);
        points.push(bone(i, origin, tangent, w * fullness, d * fullness));
      }
    } else points.push(bone(0, rear, axis, w, d));
    points.push(bone(points.length, seam, axis, w, d));
    points.push(bone(points.length, end, axis, w, d));
    const local = (q) => frame.map((a, i) => vdot(vsub(q, palm), a) / size[i]),
      distances = [0],
      seamIndex = points.length - 2;
    for (let i = 1; i < points.length; i++)
      distances.push(distances[i - 1] + Math.hypot(...vsub(avg(points[i]), avg(points[i - 1]))));
    const sleeveLength = Math.max(0.001, distances[seamIndex]);
    const edgeDist = shoulder
      ? Array.from({ length: N }, (_, j) => {
          const out = [0];
          for (let i = 1; i <= seamIndex; i++)
            out.push(out[i - 1] + Math.hypot(...vsub(points[i][j], points[i - 1][j])));
          return out.map((x) => x / Math.max(0.001, out.at(-1)));
        })
      : null;
    function deform(faces, bindings, isSleeve) {
      return faces.map((f, i) => {
        const link = bindings[i],
          p = link.map(([r, k]) => points[r][k]),
          tri = link[2][0] === link[3][0] && link[2][1] === link[3][1];
        let normal = vcross(vsub(p[1], p[0]), vsub(p[2], p[0]));
        if (isSleeve && !tri) normal = vadd(normal, vcross(vsub(p[2], p[0]), vsub(p[3], p[0])));
        normal = vnorm(frame.map((a, j) => vdot(a, normal) * size[j]));
        let uv = f[3];
        if (shoulder && isSleeve && i < seamIndex * N) {
          const j = i % N,
            k = (j + 1) % N,
            bevel = j % 2 === 1;
          uv = link.map(([r, s]) => {
            const u = bevel
              ? clamp(Math.hypot(...vsub(points[r][j], points[r][k])) / Math.max(0.001, width), 0.12, 1)
              : 1;
            return [
              0.5 + (s === j ? -0.5 : 0.5) * u,
              (distances[r] / sleeveLength) * 0.42 + edgeDist[s][r] * 0.58
            ];
          });
        }
        return [normal, p.map(local), f[2], uv];
      });
    }
    const fabric = deform(mesh.sleeve, mesh.sleeveBindings, true),
      glove = deform(mesh.skin, mesh.skinBindings, false);
    if (shoulder) {
      const last = Math.min(mesh.panels + 1, seamIndex - 1),
        get = (r, j) => (r >= 0 && r < seamIndex ? fabric[r * N + ((j + N) % N)]?.[0] : null);
      for (let i = 0; i <= last; i++)
        for (let j = 0; j < N; j++) {
          const f = fabric[i * N + j],
            n = f[0],
            weight = i < mesh.panels ? 1 : i === mesh.panels ? 0.72 : 0.28;
          const blend = (other, side) => {
            const a = get(other, j) || n,
              b = get(i, j + side) || n,
              c = get(other, j + side) || b,
              along = vnorm(vadd(n, a)),
              across = vnorm(vadd(b, c)),
              sm = vnorm(vadd(vmul(along, 0.65), vmul(across, 0.35)));
            return vnorm(vadd(vmul(n, 1 - weight), vmul(sm, weight)));
          };
          f[4] = [blend(i + 1, -1), blend(i + 1, 1), blend(i - 1, 1), blend(i - 1, -1)];
        }
    }
    fabric.infectedArm306 = true;
    shapesMeshPrimitives.armSleeveContinuous = fabric;
    emit(palm, frame, size, cloth, 'armSleeveContinuous');
    shapesMeshPrimitives.armSkinContinuous = glove;
    emit(palm, frame, size, handColor, 'armSkinContinuous');
    stats.infectedArms++;
    if (fit.infectedView) stats.infectedViewArms++;
    if (shoulder) stats.infectedShoulderArms++;
    stats.assetArms++;
    return { palm, wrist: seam, forward: axis, axes: frame };
  }
  continuousVoxelArm = function (
    rear,
    elbow,
    palm,
    ref,
    width,
    cloth,
    handColor,
    emit,
    skin = false,
    fit = null,
    variant = 0
  ) {
    const fallback = () => {
      stats.fallbackArms++;
      return null;
    };
    // Рукав зараженого має власну модель і відкриту кисть. Цей шлях
    // використовують камера гравця, спостереження та інші живі заражені.
    if (infected && !elbow && skin && fit?.uniform && (fit.infectedView || fit.worldPose || fit.shoulder?.torso))
      return poseInfected(rear, palm, ref, width, cloth, handColor, emit, fit);
    if (
      !template ||
      elbow ||
      !fit?.uniform ||
      fit.worldPose ||
      fit.shoulder?.torso ||
      (fit.viewCorrection || 1) !== 1
    )
      return fallback();
    const length = Math.hypot(...vsub(palm, rear)),
      back = Math.min(fit.back ?? 0.095, length * 0.68),
      tip = fit.tip ?? 0.092,
      sw = fit.width ?? width * 0.89,
      sd = fit.depth ?? width * 0.84,
      textureScale = fit.textureScale || 1;
    if (
      ![length, back, tip, sw, sd, width, textureScale].every((x) => Number.isFinite(x) && x > 0) ||
      length - back < 0.0001
    )
      return fallback();
    const axis = vnorm(vsub(palm, rear)),
      frame = rigAxes(axis, ref),
      seam = vsub(palm, vmul(axis, back)),
      end = vadd(palm, vmul(axis, tip)),
      overall = Math.max(0.1, Math.hypot(...vsub(end, rear))),
      size = [width, overall, width],
      { c, parts } = template;
    const sx = sw / width,
      sz = sd / width / (c.depth / c.width);
    function place(faces, sleeve) {
      const a = sleeve ? -c.length / c.overall : -c.back / c.overall,
        b = sleeve ? -c.back / c.overall : c.tip / c.overall;
      const A = sleeve ? -length / overall : -back / overall,
        B = sleeve ? -back / overall : tip / overall,
        sy = (B - A) / (b - a),
        offset = A - a * sy;
      // GLB незмінний: кешуємо його нормалі та робочі масиви. Кожен виклик
      // передає готові вершини рендереру синхронно, до наступної пози руки.
      let work = armFacesWork.get(faces);
      if (!work) {
        const normals = [], groups = new Map(), slots = [], edges = [];
        // Незмінні вершини GLB часто належать кільком граням. Спільна
        // координата оновлюється лише один раз на позу, UV залишаються окремими.
        const sourcePoints = [], livePoints = [], pointIds = new Map(), pointSlots = [];
        const pointKey = p => p.map(x => Object.is(x, -0) ? '-0' : String(x)).join(',');
        const pointId = p => {
          const key = pointKey(p);
          let id = pointIds.get(key);
          if (id === undefined) {
            id = sourcePoints.length;
            pointIds.set(key, id);
            sourcePoints.push(p);
            livePoints.push([0, 0, 0]);
          }
          return id;
        };
        const output = faces.map(([n, v, tone, uv]) => {
          const key = n.join(',');
          if (!groups.has(key)) {
            groups.set(key, normals.length);
            normals.push(n);
          }
          slots.push(groups.get(key));
          edges.push(sleeve && Math.abs(n[1]) < 0.5 ? armEdge(v) : 0);
          const ids = v.map(pointId);
          pointSlots.push(ids);
          return [null, ids.map(id => livePoints[id]), tone, uv.map(p => p.slice())];
        });
        work = { normals, slots, edges, output, sourcePoints, livePoints, liveNormals: normals.map(() => [0, 0, 0]) };
        // Лише поточна поза: групи посилаються на живі нормалі, а не на
        // заморожені координати; рендерер оновлює їх для кожної руки.
        output.meshPoseNormals = work.liveNormals;
        output.meshPoseNormalSlots = slots;
        output.meshRenderNormals = new Float64Array(normals.length * 3);
        output.meshPosePoints = livePoints;
        output.meshPoseSlots = pointSlots;
        output.meshRenderPoints = new Float64Array(livePoints.length * 3);
        armFacesWork.set(faces, work);
      }
      const { normals, slots, edges, output, liveNormals, sourcePoints, livePoints } = work;
      for (let i = 0; i < normals.length; i++) {
        const n = normals[i], live = liveNormals[i];
        const x = n[0] / sx, y = n[1] / sy, z = n[2] / sz;
        const inv = 1 / (Math.hypot(x, y, z) || 1);
        live[0] = x * inv; live[1] = y * inv; live[2] = z * inv;
      }
      for (let i = 0; i < sourcePoints.length; i++) {
        const p = sourcePoints[i], q = livePoints[i];
        q[0] = p[0] * sx; q[1] = p[1] * sy + offset; q[2] = p[2] * sz;
      }
      const vf = (length - back) / ((c.length - c.back) * textureScale);
      for (let i = 0; i < faces.length; i++) {
        const [n, v, , u] = faces[i], f = output[i], points = f[1], uv = f[3];
        f[0] = liveNormals[slots[i]];
        if (sleeve && Math.abs(n[1]) < 0.5) {
          const ef = (armEdge(points) * width) / (edges[i] * c.width * textureScale);
          for (let j = 0; j < u.length; j++) {
            uv[j][0] = 0.5 + (u[j][0] - 0.5) * ef;
            uv[j][1] = -1 + (u[j][1] + 1) * vf;
          }
        }
      }
      return output;
    }
    // Візерунок уже є частиною GLB. Масштаб UV змінює лише дрібну
    // фактуру тканини, а не розташування кольорових смуг при піднятті зброї.
    const v = paint.skinVariants.includes(variant) ? variant : 0;
    const fabric = place(skin ? parts.armSleeveContinuous : paint.parts['sleeve' + v], true);
    const glove = place(skin ? parts.armEndContinuous : paint.parts['glove' + v], false);
    if (!skin) {
      stats.paintedSleeves++;
      stats.paintedGloves++;
    }
    fabric.isWorldHumanMaterial = false;
    glove.isWorldHumanMaterial = false;
    shapesMeshPrimitives.armSleeveContinuous = fabric;
    emit(palm, frame, size, cloth, 'armSleeveContinuous');
    const surface = skin ? 'armSkinContinuous' : 'armEndContinuous';
    shapesMeshPrimitives[surface] = glove;
    emit(palm, frame, size, handColor, surface);
    stats.assetArms++;
    return { palm, wrist: seam, forward: axis, axes: frame };
  };
})();
