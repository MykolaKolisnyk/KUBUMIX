// Портрети класів, зброя в руках, геометрія моделей, камера, обертання, прев’ю спорядження.

'use strict';

const deploymentText = (en, uk) => gameText(en, uk);
const teamNames = [
  ["BLUE", "СИНІ"],
  ["RED", "ЧЕРВОНІ"],
  ["GREEN", "ЗЕЛЕНІ"],
  ["YELLOW", "ЖОВТІ"]
];
const roleNames = {
  assault: ["ASSAULT", "ШТУРМОВИК"],
  recon: ["SNIPER", "СНАЙПЕР"],
  medic: ["MEDIC", "МЕДИК"],
  engineer: ["ENGINEER", "ІНЖЕНЕР"],
  support: ["SUPPORT", "ПІДТРИМКА"]
};
const roleOutfits = { assault: 0, recon: 1, medic: 4, engineer: 3, support: 2 };

const portraitCache = new Map();
function previewInfo(d, category) {
  const gun = classes[d.k].gun;
  if (category === 'blocks')
    return { mesh: blockEquipmentMesh(d.blockKind, d.team), type: 'BLOCKS', kind: 'gear', scale: 0.43 };
  if (category === 'side') return combatFirearm('PISTOL', d.side, d.sideFinish, d.sideOptic116);
  if (category === 'knife') {
    const key = d.knife;
    return {
      mesh: key === 'bx06' ? gearModel(7) : knifeMesh(key),
      type: key === 'bx06' ? 'SHOVEL' : 'KNIFE',
      kind: 'gear',
      variant: key,
      scale: key === 'bx06' ? toolMotion.shovelWorldScale : 0.3
    };
  }
  if (category === 'grenade' && d.grenadeKind !== 'none')
    return {
      mesh: grenadeModel(d.grenadeKind),
      type: 'GEAR',
      kind: 'gear',
      variant: d.grenadeKind,
      scale: 0.3
    };
  if (category === 'special' && d.specialKind !== 'none')
    return {
      mesh: specialMesh(d.specialKind),
      type: 'SPECIAL',
      kind: 'gear',
      variant: d.specialKind,
      scale: isLauncher(d.specialKind) ? (d.specialKind === 'lx80' ? 0.56 : 0.6) : MINE_MODEL_SCALE
    };
  return combatFirearm(gun, d.side, d.finish, d.optic116);
}

function previewPose() {
  const p = rigPose(0, 0, true, false, 0, { breathTime87: 0 });
  for (const i of [0, 1, 2]) p[i] = [0, p[i][1], 0];
  p[3] = [-0.353, p[1][1], 0];
  p[6] = [0.353, p[1][1], 0];
  p.headAxes89 = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ];
  return p;
}
function previewGrip(p, info) {
  const pistol = info.kind === 'side',
    primary = info.kind === 'primary',
    launcher = info.type === 'SPECIAL' && isLauncher(info.variant);
  if (!primary && !pistol && (!launcher || info.variant === 'lx80')) return solveGrip(p, info, -0.15);
  const forward = vnorm(pistol ? [-0.66, -0.1, -0.75] : [-0.91, -0.12, -0.4]);
  const side = vnorm(vcross(forward, [0, 1, 0])),
    up = vnorm(vcross(side, forward)),
    G = [forward, up, side],
    scale = info.scale;
  const q = gripPoints(info.type, info.mesh, info.kind);
  const left = pistol ? [q.right[0] + 0.025, q.right[1] - 0.045, q.right[2] - 0.18] : q.left;
  const local = (point) => point.reduce((v, x, i) => vadd(v, vmul(G[i], x * scale)), [0, 0, 0]);
  const arms = [
    [3, 4, 5, left, -1],
    [6, 7, 8, q.right, 1]
  ];
  const offsets = arms.map(([i, j, k, point, sign]) =>
    vadd(local(point), vadd(vmul(side, sign < 0 ? -0.075 : 0.052), vmul(up, sign < 0 ? -0.064 : -0.024)))
  );
  let origin = vsub(
    [pistol ? 0.085 : 0.21, p[1][1] - (pistol ? 0.09 : launcher ? 0.17 : 0.085), pistol ? -0.46 : -0.41],
    offsets[1]
  );

  origin = fitThirdPersonGripOrigin(origin, arms.map(a => p[a[0]]), offsets);
  p.firearmGrip87 = {};
  p.handFrame = {};
  for (let n = 0; n < 2; n++) {
    const [i, j, k, point, sign] = arms[n],
      support = sign < 0;
    freeArm(p, i, j, k, vadd(origin, offsets[n]), [sign * 0.42, -1.4, -0.15]);
    p.firearmGrip87[k] = { axes: support ? rigAxes(vmul(forward, -1), side) : rigAxes(up, side), support };
    p.handFrame[k] = rigAxes(vsub(p[j], p[k]), side);
  }
  return { origin, G, scale, contactsInfectedActors: [left, q.right] };
}
function portraitGeometry(team, d, category, breath = null) {
  const deploymentPreviewOutfit =
    d.outfit ??
    ((typeof characterOutfit === 'function' ? characterOutfit(d.role) : 0) || roleOutfits[d.role]);
  const key = JSON.stringify([
    team,
    d.role,
    d.k,
    d.side,
    d.finish,
    d.sideFinish,
    d.optic116,
    d.sideOptic116,
    d.knife,
    d.blockKind,
    d.grenadeKind,
    d.specialKind,
    d.helmet98,
    d.vest98,
    d.helmetType,
    d.vestType,
    category,
    deploymentPreviewOutfit,
    // Повністю готові скіни не залежать від завантаження інших персонажів.
    category === 'skin' ? 0 : window.modelCharacterStatus?.().packs || 0,
    d.zombie,
    d.infectedAppearance,
    d.infectedTeam,
    breath
  ]);
  let g = breath === null ? portraitCache.get(key) : null;
  if (!g) {
    const poly = [],
      p =
        breath !== null
          ? rigPose(0, 0, false, !!d.zombie, 0, { breathTime87: breath })
          : d.zombie
            ? rigPose(0, 0, true, true)
            : previewPose(),
      P = {
        ...rigPalette(deploymentPreviewOutfit, team, !!d.zombie),
        class167: d.role,
        helmetOn: !!d.helmet98,
        vestOn: !!d.vest98,
        helmetType: d.helmetType,
        vestType: d.vestType
      },
      info = category === 'skin' ? null : previewInfo(d, category);
    const emit = previewMeshEmitter(poly);
    if (category === 'skin') {
      for (const [i, j, k, sign] of [
        [3, 4, 5, -1],
        [6, 7, 8, 1]
      ]) {
        p[j] = [sign * 0.405, p[i][1] - 0.262, 0.035];
        p[k] = [sign * 0.438, p[i][1] - 0.49, -0.09];
      }
      // Зберігаємо оригінальні IK колін, позиції щиколоток і кути стоп з previewPoseState.
    }
    if (d.zombie) zombieRig(p, P, emit, { ...d, team, cls: d.k }, classes[d.k].gun, true);
    else {
      const grip = info ? (breath === null ? previewGrip(p, info) : solveGrip(p, info, -0.16)) : null;
      // Магазин, інвентар і висадка використовують спільний повноцінний риг та геометрію матеріалів.
      const previousCompact = compactActorGeometry;
      compactActorGeometry = false;
      try {
        rigParts(p, P, emit, false, true, classes[d.k].gun, skins[d.finish]?.c || skins[0].c, true);
        if (info) meshEquipmentRuntime(info, grip, emit, false);
      } finally {
        compactActorGeometry = previousCompact;
      }
    }
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (const f of poly)
      for (const q of f.pts)
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i], q[i]);
          max[i] = Math.max(max[i], q[i]);
        }
    g = {
      poly,
      mid: min.map((x, i) => (x + max[i]) / 2),
      span: max.map((x, i) => x - min[i]),
      chestCut: category === 'skin' ? p[1][1] - 0.185 : null
    };
    if (breath === null) {
      if (portraitCache.size >= 16) portraitCache.delete(portraitCache.keys().next().value);
      portraitCache.set(key, g);
    }
  }
  return g;
}

const roleEmblems = {
  assault: 'classAssault',
  recon: 'classSniper',
  medic: 'classMedic',
  engineer: 'classEngineer',
  support: 'classSupport'
};
function deploymentCounts(count) {
  return Array.from(
    { length: count },
    (_, i) => [player, ...bots].filter((b) => b && b.team === i && !b.awaitingDeployment).length
  );
}
function bestTeam(count) {
  const n = deploymentCounts(count);
  return n.indexOf(Math.min(...n));
}
function isDeploymentTeamFull(i, counts) {
  return netActive && !(player?.team === i && !player?.awaitingDeployment) &&
    serverRules.teamFull(i, counts, Number(netServer?.capacity));
}

const deploymentCameras = new WeakMap(),
  deploymentOrbitActive = new Map();
function deploymentCamera(d, kind) {
  let all = deploymentCameras.get(d);
  if (!all) {
    all = {};
    deploymentCameras.set(d, all);
  }
  return (
    all[kind] ||
    (all[kind] = kind === 'operator' ? { yaw: Math.PI + 0.24, pitch: -0.025 } : { yaw: -0.26, pitch: 0.16 })
  );
}
function stepDeploymentOrbit(current, target, dt) {
  const a = 1 - Math.exp(-Math.max(0, Math.min(40, dt)) / 65);
  let moving = false,
    changed = false;
  for (const key of ['yaw', 'pitch']) {
    const delta = target[key] - current[key];
    if (Math.abs(delta) > 0.0003) {
      current[key] += delta * a;
      moving = true;
      changed = true;
    } else if (delta !== 0) {
      current[key] = target[key];
      changed = true;
    }
  }
  return { moving, changed };
}
const deployOrbitFrames = new WeakMap(),
  deployOrbitPending = new WeakMap();
// Анфасні портрети по груди мають явне горизонтальне обрізання над ліктями.
function fitSkinThumbnail(g, rot, W, H, bottom = false) {
  const cut = rot([
    0,
    (g.chestCut ?? g.mid[1] + g.span[1] * 0.08) - g.mid[1],
    0
  ])[1];
  let minX = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const include = ([x, y]) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const f of g.poly) {
    const pts = f.pts.map((p) => rot(vsub(p, g.mid)));
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length];
      if (a[1] >= cut) include(a);
      if (a[1] >= cut !== b[1] >= cut) {
        const t = (cut - a[1]) / (b[1] - a[1]);
        include([a[0] + (b[0] - a[0]) * t, cut]);
      }
    }
  }
  if (!Number.isFinite(minX + maxX + maxY) || maxY <= cut) return { scale: 1, x: 0, y: 0, clip: H };
  // Обидва плеча в кадрі з однаковим анатомічним обрізанням при будь-яких пропорціях.
  const scale = Math.min(
    (W * 0.88) / Math.max(0.001, maxX - minX),
    (H * 0.9) / (maxY - cut)
  );
  const y = bottom ? cut + H / (2 * scale) : (maxY + cut) * 0.5;
  return {
    scale,
    x: (minX + maxX) * 0.5,
    y,
    clip: Math.max(0, Math.min(H, Math.round(H / 2 - (cut - y) * scale)))
  };
}
// Єдине кадрування бойових карток: від маківки до колін, зі запасом для зброї.
// Масштаб обмежується реальним силуетом, а не шириною голови або назвою зброї.
function fitCombatPortrait(g, rot, W, H, fixedWatch = false) {
  if (fixedWatch) {
    // Стабільне анатомічне кадрування карток смерті й спостерігача. Центр сітки змінюється зі зброєю або шоломом; компенсуємо це для фіксованої камери.
    const [x, y] = rot(vsub([0, 1.06, -0.045], g.mid));
    return { scale: Math.min(W / 1.65, H / 1.70), x, y, clip: H };
  }
  let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity;
  for (const f of g.poly) {
    for (const p of f.pts) {
      const [x, y] = rot(vsub(p, g.mid));
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.max(top, y);
      bottom = Math.min(bottom, y);
    }
  }
  if (!Number.isFinite(left + right + top + bottom)) return { scale: 1, x: 0, y: 0, clip: H };
  const height = Math.max(0.001, top - bottom);
  const cut = bottom + height * 0.23;
  const scale = Math.min(W * 0.9 / Math.max(0.001, right - left), H * 0.92 / (top - cut));
  // Тримаємо голову біля верхнього краю, а нижню частину тіла залишаємо під підписом.
  return { scale, x: (left + right) / 2, y: top - H * 0.43 / scale, clip: H };
}
function combatCardPlayerIdentity(name, level) {
  const nick = String(name ?? '').trim() || '—';
  return nick + (Number.isFinite(level) && level >= 1 ? ' [' + Math.floor(level) + ']' : '');
}
function mountCombatCard(cv, team, d, category, view) {
  const rev = (cv.previewRenderRevision = (cv.previewRenderRevision || 0) + 1);
  let last = -Infinity,
    pending = false,
    size = '';
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function tick(now) {
    if (!cv.isConnected || cv.previewRenderRevision !== rev || (view === 'watch' && deadPanel.hidden)) return;
    if (document.hidden || !cv.getClientRects().length || (view === 'collection' && state !== 'menu')) {
      requestAnimationFrame(tick);
      return;
    }
    const nextSize = previewResourceKey() + ':' + cv.clientWidth + ':' + cv.clientHeight;
    if (!pending && now - last >= 66 && (!reduced || cv.dataset.rendered !== '1' || size !== nextSize)) {
      size = nextSize;
      last = now;
      pending = true;
      Promise.resolve()
        .then(() =>
          paintDeploymentOrbit(
            cv,
            portraitGeometry(team, d, category, reduced ? 0 : now * 0.0022),
            Math.PI + (d.zombie ? 0.12 : 0.78),
            -0.025,
            1,
            view,
            true
          )
        )
        .catch(console.error)
        .finally(() => {
          pending = false;
        });
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
async function paintDeploymentOrbit(cv, g, yaw, pitch, zoom, view = 'deployment', animated = false, previewWarmupSize = null) {
  const revision = cv.previewRenderRevision, ssaa = previewScale();
  const combatCardDetail = view === 'watch' || view === 'collection';
  if (
    (cv.dataset.skinFullDetail === '1' || view === 'skinPortrait' || combatCardDetail) &&
    !iconAtlasPixels
  )
    await (materialAtlasLoad);
  const atlas = iconAtlasPixels;
  const w = previewWarmupSize?.width ?? cv.clientWidth,
    h = previewWarmupSize?.height ?? cv.clientHeight;
  if (w < 4 || h < 4) return false;
  const skinPreview = cv.dataset.skinFullDetail === '1' || view === 'skinPortrait' || combatCardDetail;
  const d = animated
    ? Math.min(Math.max(gameViewport.dpr, 1.5), 2)
    // Плитка має менший бюджет пікселів, детальна модель зберігає повну якість.
    : view === 'skinPortrait'
      ? Math.min(Math.max(gameViewport.dpr, 1.5), 2)
    : skinPreview
      ? Math.min(Math.max(gameViewport.dpr, combatCardDetail ? 2.5 : 2), 2.5)
      : Math.min(Math.max(gameViewport.dpr, 1.65), 2);
  const W = Math.max(4, Math.min(skinPreview ? 1100 : 900, Math.round(w * d))),
    H = Math.max(4, Math.min(skinPreview ? 1100 : 600, Math.round(h * d)));
  const key = [
    ssaa,
    W,
    H,
    Math.round(yaw * 100),
    Math.round(pitch * 100),
    zoom,
    previewAtlasKey(atlas),
    cv.dataset.orbitPitchLimit,
    view,
    cv.dataset.skinCoverBottom
  ].join(':');
  let frames = deployOrbitFrames.get(g);
  if (!frames) {
    frames = new Map();
    deployOrbitFrames.set(g, frames);
  }
  // Готові кадри використовують спільний бюджет прев’ю; незавершені запити окремі.
  let image = frames.get(key);
  if (image) touchPreviewFrame(frames, key, image);
  else {
    let inflight = deployOrbitPending.get(g);
    if (!inflight) {
      inflight = new Map();
      deployOrbitPending.set(g, inflight);
    }
    let pending = inflight.get(key);
    if (!pending) {
      const co = Math.cos(yaw),
        si = Math.sin(yaw),
        cp = Math.cos(pitch),
        sp = Math.sin(pitch);
      const rot = ([x, y, z]) => {
        const X = x * co + z * si,
          Z = -x * si + z * co;
        return [X, y * cp - Z * sp, y * sp + Z * cp];
      };
      const skinPortrait = view === 'skinPortrait',
        cardPortrait = view === 'watch' || view === 'collection';
      const fit =
        cardPortrait
          ? fitCombatPortrait(g, rot, W, H, view === 'watch')
          : skinPortrait
            ? fitSkinThumbnail(g, rot, W, H, cv.dataset.skinCoverBottom === '1')
            : null;
      const scale = fit
        ? fit.scale
        : cv.dataset.orbitPitchLimit
          ? orbitFit(g.span, W, H, zoom, cv.dataset.orbitPitchLimit)
          : Math.min(
              (W * 0.84) / Math.hypot(g.span[0], g.span[2]),
              (H * 0.81) / (g.span[1] + Math.hypot(g.span[0], g.span[2]) * Math.abs(sp))
            ) * clamp(zoom, 0.7, 1.15);
      const params=previewParams(g,yaw,pitch,zoom,W,H,{
        fit:scale,profile:cardPortrait?2:1,
        panX:-2*(fit?.x||0)*scale/W,panY:2*(fit?.y||0)*scale/H,
        clip:fit?.clip??H,atlas:!!atlas
      });
      pending = checkedIconPixels(() => nativePreviewPixels(g,params,W,H,ssaa,atlas),W,H)
        .then((pixels) => {
          if (!pixels) throw new Error('Empty model preview');
          const im = new ImageData(pixels, W, H);
          if (frames.size >= 8) forgetPreviewFrame(frames.get(frames.keys().next().value));
          if (!animated) rememberPreviewFrame(frames, key, im);
          return im;
        })
        .finally(() => {
          if (inflight.get(key) === pending) inflight.delete(key);
        });
      inflight.set(key, pending);
    }
    image = await pending;
  }
  // Перевіряємо відповідний екран, щоб не перемальовувати вже закриті прев’ю.
  if (ssaa !== previewScale() || atlas !== iconAtlasPixels) return false;
  if (!previewWarmupSize && (
    cv.previewRenderRevision !== revision ||
    (view === 'skinPortrait' && (cv.clientWidth !== w || cv.clientHeight !== h)) ||
    !cv.isConnected ||
    (view === 'collection' || view === 'inventory' || view === 'skinPortrait'
      ? state !== 'menu' || !cv.getClientRects().length
      : view === 'watch'
        ? deadPanel.hidden
        : teamUI.hidden || state !== 'teamselect')
  ))
    return false;
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  cv.getContext('2d').putImageData(image, 0, 0);
  cv.dataset.rendered = '1';
  meshPreviewStats.frames++;
  return true;
}
function mountDeploymentOrbit(cv, d, kind, getGeometry, view = 'deployment', prepareGeometry = null) {
  const activeKey = view === 'inventory' ? 'inventory:' + kind : kind;
  cv.previewOrbitGeometryProvider = getGeometry;
  if (prepareGeometry && !window.mainMenuAssetsReady) { cv.dataset.modelLoading = '1'; cv.setAttribute('aria-busy', 'true'); }
  cv.tabIndex = 0;
  cv.classList.add('deploymentOrbitPreview');
  cv.dataset.orbitPitchLimit = kind === 'operator' || kind === 'skin' ? '.23' : '.25';
  cv.setAttribute('aria-label', deploymentText("3D MODEL", "3D-МОДЕЛЬ"));

  requestAnimationFrame(() => {
    if (!cv.isConnected) return;
    deploymentOrbitActive.get(activeKey)?.dispose();
    const target = deploymentCamera(d, kind),
      current = { ...target },
      events = new AbortController(),
      on = (type, fn, opts = {}) => cv.addEventListener(type, fn, { ...opts, signal: events.signal });
    let frame = 0,
      lastTime = null,
      dirty = true,
      pointer = null,
      observer = null,
      disposed = false,
      geometry = null,
      busy = false, retryTimer = 0, retryCount = 0;
    const pitchLimit = Number(cv.dataset.orbitPitchLimit);
    const wake = () => {
      dirty = true;
      if (!frame && !disposed && !busy) frame = requestAnimationFrame(tick);
    };
    function retryPreview() {
      if (disposed || retryTimer || retryCount >= 2) return;
      retryTimer = setTimeout(() => { retryTimer = 0; wake(); }, 180 * ++retryCount);
    }
    async function tick(t) {
      frame = 0;
      if (disposed) return;
      if (!cv.isConnected) {
        dispose();
        return;
      }
      if (cv.closest('[hidden]') || cv.clientWidth < 4 || cv.clientHeight < 4) {
        lastTime = null;
        return;
      }
      const dt = lastTime === null ? 16 : t - lastTime;
      lastTime = t;
      const step = stepDeploymentOrbit(current, target, dt);
      if (dirty || step.changed) {
        dirty = false;
        busy = true;
        try {
          if (!geometry && prepareGeometry) await prepareGeometry();
          if (disposed || !cv.isConnected) return;
          geometry ||= cv.previewOrbitGeometryProvider();
          const painted = await paintDeploymentOrbit(
            cv,
            geometry,
            current.yaw,
            current.pitch,
            kind === 'operator' || kind === 'skin' ? 1.11 : 1.1,
            view
          );
          if (painted) {
            retryCount = 0;
            clearTimeout(retryTimer); retryTimer = 0;
          } else retryPreview();
          if (painted && prepareGeometry) {
            delete cv.dataset.modelLoading;
            if (cv.dataset.modelError) cv.removeAttribute('title');
            delete cv.dataset.modelError;
            cv.removeAttribute('aria-busy');
          }
        } catch (e) {
          if (prepareGeometry && !disposed) {
            delete cv.dataset.modelLoading;
            cv.dataset.modelError = '1';
            cv.removeAttribute('aria-busy');
            cv.title = deploymentText("COULD NOT LOAD MODEL", "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ МОДЕЛЬ");
          }
          retryPreview();
          meshPreviewStats.errors++;
          meshPreviewStats.lastError = String(e);
        } finally {
          busy = false;
        }
        if (disposed || !cv.isConnected) return;
      }
      if (step.moving || dirty) frame = requestAnimationFrame(tick);
      else {
        lastTime = null;
        const turns = Math.round(current.yaw / (Math.PI * 2)) * Math.PI * 2;
        current.yaw -= turns;
        target.yaw -= turns;
      }
    }
    on('pointerdown', (e) => {
      if (pointer || e.button !== 0) return;
      e.preventDefault();
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      cv.focus({ preventScroll: true });
      cv.setPointerCapture?.(e.pointerId);
      cv.classList.add('dragging');
      wake();
    });
    on('pointermove', (e) => {
      if (pointer?.id !== e.pointerId) return;
      target.yaw += (e.clientX - pointer.x) * 0.009;
      target.pitch = clamp(target.pitch + (e.clientY - pointer.y) * 0.009, -pitchLimit, pitchLimit);
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      wake();
    });
    for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'])
      on(evt, (e) => {
        if (pointer?.id !== e.pointerId) return;
        pointer = null;
        cv.classList.remove('dragging');
      });
    on('keydown', (e) => {
      switch (e.key) {
        case 'ArrowLeft':
          target.yaw -= 0.17;
          break;
        case 'ArrowRight':
          target.yaw += 0.17;
          break;
        case 'ArrowUp':
          target.pitch = clamp(target.pitch - 0.17, -pitchLimit, pitchLimit);
          break;
        case 'ArrowDown':
          target.pitch = clamp(target.pitch + 0.17, -pitchLimit, pitchLimit);
          break;
        default:
          return;
      }
      e.preventDefault();
      e.stopPropagation();
      wake();
    });
    function dispose() {
      if (disposed) return;
      disposed = true;
      cv.previewRenderRevision = (cv.previewRenderRevision || 0) + 1;
      if (frame) cancelAnimationFrame(frame);
      clearTimeout(retryTimer);
      events.abort();
      observer?.disconnect();
      if (deploymentOrbitActive.get(activeKey)?.canvas === cv) deploymentOrbitActive.delete(activeKey);
    }
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(wake);
      observer.observe(cv);
    }
    deploymentOrbitActive.set(activeKey, {
      canvas: cv,
      dispose,
      refresh() {
        geometry = null;
        retryCount = 0;
        cv.previewRenderRevision = (cv.previewRenderRevision || 0) + 1;
        wake();
      }
    });
    wake();
  });
}
function previewPanel(d, count) {
  const wrap = nodeEquipmentCatalog('div', undefined, 'deploymentOperatorPreview'),
    cv = document.createElement('canvas');
  const team = d.team < 0 ? bestTeam(count) : d.team,
    category = categoryDeploymentMenu,
    snapshot = { ...d };
  wrap.append(cv);
  cv.dataset.previewRenderKey = JSON.stringify([
    previewResourceKey(),
    team,
    category,
    d.role,
    typeof characterOutfit === 'function' ? characterOutfit(d.role) : 0,
    d.k,
    d.side,
    d.knife,
    d.blockKind,
    d.grenadeKind,
    d.specialKind,
    d.finish,
    d.sideFinish,
    d.optic116,
    d.sideOptic116,
    d.helmetType,
    d.vestType
  ]);
  mountDeploymentOrbit(cv, d, 'operator', () => portraitGeometry(team, snapshot, category));
  return wrap;
}
function weaponHero(d, id, k, meshFor) {
  if (k === 'none') return nodeEquipmentCatalog('div', undefined, 'weaponHero deploymentPreviewEmpty');
  const cv = document.createElement('canvas');
  cv.className = 'weaponHero';
  const look = ['primary', 'side'].includes(id) ? deploymentWeaponLook(d, id, k) : null;
  cv.dataset.previewRenderKey = JSON.stringify([previewResourceKey(), id, k, look, id === 'blocks' ? d.team : null]);
  mountDeploymentOrbit(cv, d, 'item', () => previewGeometry(false, meshFor(id, k, look)));
  return cv;
}
