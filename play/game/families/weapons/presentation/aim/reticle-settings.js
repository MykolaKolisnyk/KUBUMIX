// Налаштування прицілу.

'use strict';

function reticleNode(tag, cls, text) {
  const n = document.createElement(tag);
  n.className = cls || 'reticleSettings' + tag[0].toUpperCase() + tag.slice(1);
  if (text != null) n.textContent = text;
  return n;
}
function reticleMark(shape) {
  const holder = reticleNode('span', 'reticleMarkHolder'),
    mark = reticleNode('span', 'reticlePreview');
  mark.dataset.shape = shape;
  holder.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 4; i++) mark.append(reticleNode('i', 'ui-reticleSettings-reticleMark-mark-i'));
  mark.append(reticleNode('b', 'ui-reticleSettings-reticleMark-mark-b'));
  holder.append(mark);
  return holder;
}
function reticleButton(cls, text) {
  const b = reticleNode('button', cls, text);
  b.type = 'button';
  return b;
}
function reticleDropdown(tr, title, kind) {
  const root = reticleNode('div', 'reticlePicker'),
    button = reticleButton('reticleTrigger'),
    label = reticleNode('span', 'reticleCurrent'),
    arrow = reticleNode('span', 'reticleArrow'),
    panel = reticleNode('div', 'reticlePopup ' + kind);
  arrow.append(window.createGameIcon('chevronRight'));
  button.append(label, arrow);
  button.setAttribute('aria-label', title);
  button.setAttribute('aria-expanded', 'false');
  panel.hidden = true;
  panel.append(reticleNode('div', 'reticleHeader', title));
  root.append(button, panel);
  const topLayer = typeof panel.showPopover === 'function';
  if (topLayer) panel.setAttribute('popover', 'manual');
  function position() {
    const shape = kind === 'reticleShapePopup';
    if (!root.isConnected || !gameAnchoredPopup.position(button, panel, {
      margin: 8, gap: 5, align: 'end', preferredWidth: shape ? 480 : 260,
      maxWidth: shape ? 480 : 380, minSpace: 80
    })) close();
  }
  function close(focus = false) {
    watch.disconnect();
    if (topLayer && panel.matches(':popover-open')) panel.hidePopover();
    panel.hidden = true;
    if (!topLayer && panel.parentNode !== root) root.append(panel);
    button.setAttribute('aria-expanded', 'false');
    if (focus && button.isConnected) button.focus({ preventScroll: true });
    if (openReticlePicker?.root === root) openReticlePicker = null;
  }
  const watch = new MutationObserver(() => {
    if (!root.isConnected || !button.getClientRects().length) close();
  });
  button.onclick = () => {
    if (!panel.hidden) {
      close();
      return;
    }
    openReticlePicker?.close();
    panel.hidden = false;
    if (topLayer) panel.showPopover();
    else (document.fullscreenElement || document.body).append(panel);
    button.setAttribute('aria-expanded', 'true');
    openReticlePicker = { root, panel, close, position };
    watch.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden']
    });
    position();
  };
  return { root, button, label, panel, close };
}
let openReticlePicker = null;
document.addEventListener(
  'pointerdown',
  (e) => {
    if (
      openReticlePicker &&
      !openReticlePicker.root.contains(e.target) &&
      !openReticlePicker.panel.contains(e.target)
    )
      openReticlePicker.close();
  },
  true
);
document.addEventListener(
  'keydown',
  (e) => {
    if (openReticlePicker && !openReticlePicker.root.isConnected) openReticlePicker.close();
    if (e.key === 'Escape' && openReticlePicker) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openReticlePicker.close(true);
    }
  },
  true
);
window.addEventListener('resize', () => openReticlePicker?.position());
document.addEventListener(
  'scroll',
  (e) => {
    if (openReticlePicker && !openReticlePicker.panel.contains(e.target)) openReticlePicker.position();
  },
  true
);
document.addEventListener('fullscreenchange', () => openReticlePicker?.close());
function reticleStylePicker(tr, onChange) {
  const d = reticleDropdown(tr, tr("CROSSHAIR STYLE", "ВИГЛЯД ПРИЦІЛУ"), 'reticleShapePopup'),
    grid = reticleNode('div', 'reticleShapeGrid'),
    buttons = [];
  const selected = () => crosshairStyles.find((v) => v[0] === cfg.crosshairStyle) || crosshairStyles[0];
  function refresh() {
    const [id, en, uk] = selected();
    d.label.replaceChildren(
      reticleMark(id),
      reticleNode('span', 'ui-reticleSettings-refresh-span', tr(en, uk))
    );
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.shape === id));
  }
  for (const [id, en, uk] of crosshairStyles) {
    const name = tr(en, uk),
      b = reticleButton('reticleShapeOption');
    b.dataset.shape = id;
    b.title = name;
    b.setAttribute('aria-label', name);
    b.append(reticleMark(id), reticleNode('span', 'reticleShapeName', name));
    b.onclick = () => {
      setReticleOption('crosshairStyle', id);
      refresh();
      onChange?.();
      d.close(true);
    };
    buttons.push(b);
    grid.append(b);
  }
  d.panel.append(grid);
  refresh();
  return d.root;
}
const reticlePalette = [
  '#ffffff',
  '#b8c6d5',
  '#323940',
  '#111111',
  '#ff4646',
  '#ff8532',
  '#ffcc34',
  '#f7ff66',
  '#7dff54',
  '#21e692',
  '#29edee',
  '#45a8ff',
  '#435bff',
  '#a878ff',
  '#fa64d3',
  '#ff94aa'
];
function reticleRGB(value) {
  return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
}
function reticleHex(rgb) {
  return (
    '#' +
    rgb
      .map((v) =>
        Math.round(Math.max(0, Math.min(255, v)))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}
function reticleHSV(rgb) {
  const [r, g, b] = rgb.map((v) => v / 255),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min;
  let h = 0;
  if (d) h = (max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return [(h + 360) % 360, max ? d / max : 0, max];
}
function reticleFromHSV(h, s, v) {
  const c = v * s,
    x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
    m = v - c;
  const p =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return reticleHex(p.map((n) => (n + m) * 255));
}
function reticleColorPicker(tr) {
  const d = reticleDropdown(tr, tr("CROSSHAIR COLOR", "КОЛІР ПРИЦІЛУ"), 'reticleColorPopup'),
    grid = reticleNode('div', 'reticleColorGrid'),
    fields = reticleNode('div', 'reticleColorChannels'),
    hexRow = reticleNode('div', 'reticleColorHex'),
    hex = reticleNode('input', 'reticleHexInput'),
    swatches = [],
    ranges = [],
    values = [];
  const plane = reticleNode('div', 'reticleSaturation'),
    cursor = reticleNode('span', 'reticleColorCursor'),
    hue = reticleNode('input', 'reticleHue'),
    picker = reticleNode('div', 'reticleColorPlane');
  let hsv = reticleHSV(reticleRGB(reticleColor()));
  plane.tabIndex = 0;
  plane.setAttribute('role', 'group');
  plane.setAttribute('aria-label', tr("SATURATION AND BRIGHTNESS", "НАСИЧЕНІСТЬ І ЯСКРАВІСТЬ"));
  plane.append(cursor);
  hue.type = 'range';
  hue.min = 0;
  hue.max = 359;
  hue.step = 1;
  hue.setAttribute('aria-label', tr("HUE", "ВІДТІНОК"));
  picker.append(plane, hue);
  const sample = reticleNode('span', 'reticleColorChip'),
    code = reticleNode('span', 'reticleColorCode'),
    preview = reticleNode('div', 'reticleColorPreview');
  preview.append(
    reticleMark(crosshairStyles.some((v) => v[0] === cfg.crosshairStyle) ? cfg.crosshairStyle : 'cross'),
    reticleNode(
      'span',
      'ui-reticleSettings-reticleColorPicker-preview-span',
      tr("PREVIEW", "ПОПЕРЕДНІЙ ПЕРЕГЛЯД")
    )
  );
  d.label.append(sample, code);
  d.button.addEventListener('click', () => {
    if (!d.panel.hidden) {
      preview.firstElementChild.replaceWith(
        reticleMark(crosshairStyles.some((v) => v[0] === cfg.crosshairStyle) ? cfg.crosshairStyle : 'cross')
      );
      refresh(reticleColor(), false);
    }
  });
  function refresh(value, commit = true, keepInput = false, keepHSV = false) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) return;
    value = value.toLowerCase();
    if (commit) setReticleColor(value);
    sample.style.backgroundColor = value;
    code.textContent = value.toUpperCase();
    preview.style.setProperty('--crossBattleStatistics', value);
    if (!keepInput) hex.value = value.toUpperCase();
    hex.setAttribute('aria-invalid', 'false');
    const rgb = reticleRGB(value);
    if (!keepHSV) {
      const next = reticleHSV(rgb);
      if (next[1] > 0) hsv[0] = next[0];
      hsv[1] = next[1];
      hsv[2] = next[2];
    }
    plane.style.setProperty('--reticleHue', 'hsl(' + hsv[0] + ',100%,50%)');
    cursor.style.left = 100 * hsv[1] + '%';
    cursor.style.top = 100 * (1 - hsv[2]) + '%';
    hue.value = Math.round(hsv[0]) % 360;
    syncGameRangeFill(hue);
    ranges.forEach((r, i) => {
      r.value = rgb[i];
      syncGameRangeFill(r);
      values[i].textContent = String(rgb[i]);
      const low = rgb.slice(),
        high = rgb.slice();
      low[i] = 0;
      high[i] = 255;
      r.style.setProperty(
        '--range-spectrum',
        'linear-gradient(90deg,' + reticleHex(low) + ',' + reticleHex(high) + ')'
      );
    });
    swatches.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === value)));
  }
  for (const value of reticlePalette) {
    const b = reticleButton('reticleColorSwatch');
    b.dataset.color = value;
    b.style.setProperty('background', value, 'important');
    b.title = value.toUpperCase();
    b.setAttribute('aria-label', value.toUpperCase());
    b.onclick = () => refresh(value);
    swatches.push(b);
    grid.append(b);
  }
  for (const [i, name] of ['R', 'G', 'B'].entries()) {
    const row = reticleNode('label', 'reticleChannel'),
      r = reticleNode('input', 'reticleChannelRange'),
      v = reticleNode('span', 'reticleChannelValue');
    r.type = 'range';
    r.min = '0';
    r.max = '255';
    r.step = '1';
    r.setAttribute('aria-label', name);
    r.oninput = () => refresh(reticleHex(ranges.map((x) => Number(x.value))));
    ranges.push(r);
    values.push(v);
    row.append(reticleNode('span', 'ui-reticleSettings-reticleColorPicker-row-span', name), r, v);
    fields.append(row);
  }
  hex.type = 'text';
  hex.maxLength = 7;
  hex.spellcheck = false;
  hex.setAttribute('aria-label', 'HEX');
  hex.oninput = () => {
    let v = hex.value.trim();
    if (!v.startsWith('#')) v = '#' + v;
    if (/^#[0-9a-f]{6}$/i.test(v)) refresh(v, true, true);
    else hex.setAttribute('aria-invalid', 'true');
  };
  hex.onblur = () => refresh(reticleColor(), false);
  hex.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      hex.blur();
    }
  };
  const done = reticleButton('reticleColorDone', tr("DONE", "ГОТОВО"));
  done.onclick = () => d.close(true);
  hexRow.append(reticleNode('span', 'ui-reticleSettings-reticleColorPicker-hexRow-span', 'HEX'), hex, done);
  function updateHSV() {
    refresh(reticleFromHSV(...hsv), true, false, true);
  }
  function fromPointer(e) {
    const r = plane.getBoundingClientRect();
    if (!r.width || !r.height) return;
    hsv[1] = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    hsv[2] = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    updateHSV();
  }
  plane.onpointerdown = (e) => {
    e.preventDefault();
    plane.setPointerCapture(e.pointerId);
    fromPointer(e);
  };
  plane.onpointermove = (e) => {
    if (plane.hasPointerCapture(e.pointerId)) fromPointer(e);
  };
  plane.onkeydown = (e) => {
    const delta = {
      ArrowLeft: [-0.025, 0],
      ArrowRight: [0.025, 0],
      ArrowUp: [0, 0.025],
      ArrowDown: [0, -0.025]
    }[e.key];
    if (!delta) return;
    e.preventDefault();
    hsv[1] = Math.max(0, Math.min(1, hsv[1] + delta[0]));
    hsv[2] = Math.max(0, Math.min(1, hsv[2] + delta[1]));
    updateHSV();
  };
  hue.oninput = () => {
    hsv[0] = Number(hue.value);
    updateHSV();
  };
  d.panel.append(preview, picker, grid, fields, hexRow);
  refresh(reticleColor(), false);
  return d.root;
}
