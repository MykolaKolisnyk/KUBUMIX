// Інтерактивний перегляд і налаштування зброї.

'use strict';

const weaponStudioView = (() => {
  const presets = {
    iso: [-0.48, 0.25],
    left: [0, 0],
    right: [Math.PI, 0],
    top: [0, Math.PI / 2],
    bottom: [0, -Math.PI / 2],
    front: [-Math.PI / 2, 0],
    rear: [Math.PI / 2, 0]
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const camera = () => ({
    yaw: -0.48,
    pitch: 0.25,
    zoom: 1,
    panX: 0,
    panY: 0,
    preset: 'iso',
    mode: 'orbit',
    auto: false
  });
  function mesh(kind, k, look) {
    return kind === 'primary'
      ? primaryMesh(classes[k].gun, skins[look.finish].c, look.optic)
      : pistolMesh(k, look.finish, look.optic);
  }
  function geometry(kind, k, look) {
    return previewGeometry(false, mesh(kind, k, look));
  }
  // Студія використовує нативне полотно; ініціалізація спільна з меню.
  function gpu(c){
    let backend=null,pending=null,failed=false,disposed=false;
    gameWebGPUPreview().then(renderer=>{
      if(disposed)return;
      backend=renderer.attachStudio(c);
      if(pending){const [g,s,W,H,atlas]=pending;pending=null;backend.draw(g,s,W,H,atlas);}
    }).catch(error=>{failed=true;pending=null;console.error("Weapon studio graphics:",error);});
    return {draw(g,s,W,H){
      if(failed||disposed)return;
      const atlas=typeof iconAtlasPixels==="undefined"?null:iconAtlasPixels;
      if(!backend){pending=[g,{...s},W,H,atlas];return;}
      backend.draw(g,s,W,H,atlas);
    },dispose(){disposed=true;pending=null;backend?.dispose();}};
  }
  let active = null,
    surface = null,
    backend = null;
  function close() {
    if (active) {
      active.dispose();
      active = null;
    }
  }
  function attach(stage, kind, k, look, target, zoomLabel, change) {
    close();
    if (!surface) {
      surface = document.createElement('canvas');
      backend = gpu(surface);
    }
    const cv = surface,
      render = backend,
      events = new AbortController(),
      on = (type, fn, opts = {}) => cv.addEventListener(type, fn, { ...opts, signal: events.signal });
    cv.className = 'studioCanvas';
    cv.tabIndex = 0;
    cv.setAttribute(
      'aria-label',
      gameLanguage === 'uk' ? "ІНТЕРАКТИВНИЙ 3D-ОГЛЯД ЗБРОЇ" : "INTERACTIVE 3D WEAPON VIEW"
    );
    stage.prepend(cv);
    const g = geometry(kind, k, look),
      current = { ...target },
      points = new Map();
    let frame = 0,
      lastTime = 0,
      dirty = true,
      disposed = false,
      observer = null;
    function wake() {
      change?.(target);
      dirty = true;
      if (!frame && !disposed) frame = requestAnimationFrame(tick);
    }
    function tick(t) {
      frame = 0;
      if (disposed || cv.isConnected === false || stage.closest?.('[hidden]')) {
        if (cv.isConnected === false) {
          dispose();
        }
        return;
      }
      const dt = Math.min(40, lastTime ? t - lastTime : 16);
      lastTime = t;
      if (target.auto && target.mode === 'orbit') {
        target.yaw += dt * 0.0006;
        target.preset = 'custom';
      }
      const a = 1 - Math.exp(-dt / 65);
      let moved = false;
      for (const key of ['yaw', 'pitch', 'zoom', 'panX', 'panY']) {
        let dest = key === 'yaw' || key === 'pitch' ? near(current[key], target[key]) : target[key],
          d = dest - current[key];
        if (Math.abs(d) > 0.0003) {
          current[key] += d * a;
          moved = true;
        } else current[key] = dest;
      }
      const ratio = Math.min(
              Math.max(gameViewport.dpr, 1.4),
              2,
              3000 / Math.max(1, stage.clientWidth),
              2200 / Math.max(1, stage.clientHeight)
            ),
        W = Math.max(4, Math.round(stage.clientWidth * ratio)),
        H = Math.max(4, Math.round(stage.clientHeight * ratio));
      if (cv.width !== W || cv.height !== H) {
        cv.width = W;
        cv.height = H;
        dirty = true;
      }
      if (dirty || moved) {
        render.draw(g, current, W, H);
        if (zoomLabel) zoomLabel.textContent = Math.round(target.zoom * 100) + '%';
        dirty = false;
      }
      if (moved || target.auto) frame = requestAnimationFrame(tick);
      else lastTime = 0;
    }
    function setView(id) {
      const v = presets[id] || presets.iso;
      target.mode = 'orbit';
      target.auto = false;
      target.preset = id;
      target.yaw = near(current.yaw, v[0]);
      target.pitch = near(current.pitch, v[1]);
      target.panX = target.panY = 0;
      target.zoom = 1;
      stage.classList.remove('studioAim');
      wake();
    }
    function zoom(f) {
      target.zoom = clamp(target.zoom * f, 0.4, 4);
      wake();
    }
    function aim() {
      target.mode = 'aim';
      target.auto = false;
      target.preset = 'aim';
      target.yaw = near(current.yaw, Math.PI / 2);
      target.pitch = near(current.pitch, 0);
      target.panX = 0;
      target.panY = 0.34;
      target.zoom = 3;
      stage.classList.add('studioAim');
      wake();
    }
    function orbit() {
      if (target.mode === 'aim') setView('iso');
    }
    on('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
      e.preventDefault();
      cv.focus({ preventScroll: true });
      cv.setPointerCapture?.(e.pointerId);
      points.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 1 || e.shiftKey });
      cv.classList.add('dragging');
      orbit();
      target.auto = false;
      wake();
    });
    on('pointermove', (e) => {
      const p = points.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      const other = [...points].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(p.x - other.x, p.y - other.y),
          after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (before > 8) zoom(after / before);
      } else if (p.pan) {
        target.panX = clamp(target.panX + (dx * 2) / Math.max(1, stage.clientWidth), -2, 2);
        target.panY = clamp(target.panY + (dy * 2) / Math.max(1, stage.clientHeight), -2, 2);
      } else {
        target.yaw += dx * 0.009;
        target.pitch += dy * 0.009;
        target.preset = 'custom';
      }
      p.x = e.clientX;
      p.y = e.clientY;
      wake();
    });
    const end = (e) => {
      points.delete(e.pointerId);
      if (!points.size) cv.classList.remove('dragging');
    };
    for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture']) on(evt, end);
    on('contextmenu', (e) => e.preventDefault());
    on(
      'wheel',
      (e) => {
        e.preventDefault();
        zoom(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.045 : 0.0014)));
      },
      { passive: false }
    );
    on('keydown', (e) => {
      let handled = true;
      switch (e.key) {
        case 'ArrowLeft':
          target.yaw -= 0.17;
          break;
        case 'ArrowRight':
          target.yaw += 0.17;
          break;
        case 'ArrowUp':
          target.pitch -= 0.17;
          break;
        case 'ArrowDown':
          target.pitch += 0.17;
          break;
        case '+':
        case '=':
          zoom(1.18);
          break;
        case '-':
          zoom(1 / 1.18);
          break;
        case '0':
          setView('iso');
          break;
        default:
          handled = false;
      }
      if (handled) {
        if (e.key.startsWith('Arrow')) {
          orbit();
          target.preset = 'custom';
          target.auto = false;
        }
        e.preventDefault();
        e.stopPropagation();
        wake();
      }
    });
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(wake);
      observer.observe(stage);
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect?.();
      events.abort();
    }
    if (!iconAtlasPixels)
      Promise.all([iconAtlasLoad, materialAtlasLoad])
        .then(() => {
          if (!disposed) wake();
        })
        .catch(() => {});
    if (target.mode === 'aim') stage.classList.add('studioAim');
    active = {
      dispose,
      view: setView,
      zoom,
      aim,
      toggleAuto() {
        orbit();
        target.auto = !target.auto;
        wake();
        return target.auto;
      },
      wake
    };
    wake();
    return active;
  }
  return { camera, mesh, geometry, attach, close, presets };
})();
