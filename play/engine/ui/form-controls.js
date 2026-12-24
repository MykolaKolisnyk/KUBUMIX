// Спільні компоненти форм і полів вводу.

'use strict';

// Справжні сегментовані шкали налаштувань; усю взаємодію обробляє нативний range.
const settingsRangeSegments = new WeakMap();
function gameSettingsRangeTrack(input) {
  const track=document.createElement('div'), bars=document.createElement('div');
  track.className='gameSettingsRangeTrack';
  bars.className='settingsRangeBars';bars.setAttribute('aria-hidden','true');
  const segments=Array.from({length:25},()=>document.createElement('span'));
  bars.append(...segments);
  track.append(bars,input);
  settingsRangeSegments.set(input,segments);
  syncGameRangeFill(input);
  return track;
}
// Сегментований вигляд не змінює нативний range, його крок, клавіші чи події.
function syncGameRangeFill(input) {
  if (!input || input.type !== 'range') return;
  const min = input.min !== '' && Number.isFinite(Number(input.min)) ? Number(input.min) : 0;
  const max = input.max !== '' && Number.isFinite(Number(input.max)) ? Number(input.max) : 100;
  const value = input.valueAsNumber;
  const ratio = max > min && Number.isFinite(value)
    ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const fill = (ratio * 100) + '%';
  if (input.style.getPropertyValue('--range-value') !== fill)
    input.style.setProperty('--range-value', fill);
  const segments=settingsRangeSegments.get(input);
  if(segments)for(let i=0;i<segments.length;i++){
    const percent=Math.max(0,Math.min(1,ratio*segments.length-i))*100+'%';
    if(segments[i].style.getPropertyValue('--segment-fill')!==percent)
      segments[i].style.setProperty('--segment-fill',percent);
  }
}
window.syncGameRangeFill = syncGameRangeFill;
const onGameRange = event => syncGameRangeFill(event.target);
// Оновлення значення негайно змінює шкалу без заміни підписок або елементів керування.
document.addEventListener('input', onGameRange, true);
document.addEventListener('change', onGameRange, true);

// Єдина геометрія прив'язаних до поля випадаючих панелей.
// Усі координати в логічних пікселях; не змішуємо їх з фізичними пікселями DPR.
const gameAnchoredPopup = (() => {
  const clamp = (v, low, high) => Math.min(Math.max(v, low), high);
  const clips = value => /^(auto|scroll|hidden|clip|overlay)$/.test(value);
  function visibleAnchor(anchor, viewport = gameViewport) {
    if (!anchor.isConnected || !anchor.getClientRects().length || getComputedStyle(anchor).visibility !== 'visible') return null;
    const rect = viewport.rect(anchor);
    if (!(rect.width > 0 && rect.height > 0)) return null;
    const visible = {
      left: Math.max(0, rect.left), right: Math.min(viewport.width, rect.right),
      top: Math.max(0, rect.top), bottom: Math.min(viewport.height, rect.bottom)
    };
    for (let parent = anchor.parentElement; parent && parent !== document.documentElement; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.visibility === 'hidden' || style.visibility === 'collapse') return null;
      if (style.display === 'contents' || (!clips(style.overflowX) && !clips(style.overflowY))) continue;
      const box = viewport.rect(parent);
      const scaleX = parent.offsetWidth > 0 ? box.width / parent.offsetWidth : 1;
      const scaleY = parent.offsetHeight > 0 ? box.height / parent.offsetHeight : 1;
      if (clips(style.overflowX)) {
        const left = box.left + parent.clientLeft * scaleX;
        visible.left = Math.max(visible.left, left);
        visible.right = Math.min(visible.right, left + parent.clientWidth * scaleX);
      }
      if (clips(style.overflowY)) {
        const top = box.top + parent.clientTop * scaleY;
        visible.top = Math.max(visible.top, top);
        visible.bottom = Math.min(visible.bottom, top + parent.clientHeight * scaleY);
      }
    }
    return visible.left < visible.right && visible.top < visible.bottom ? { rect, visible } : null;
  }
  function horizontal(bounds, viewportWidth, options) {
    const margin = Math.min(options.margin, Math.max(0, (viewportWidth - 1) / 2));
    const width = Math.max(1, Math.min(Math.max(bounds.rect.width, options.preferredWidth || 0),
      options.maxWidth ?? Infinity, viewportWidth - 2 * margin));
    const anchor = options.align === 'end' ? bounds.rect.right - width : bounds.rect.left;
    return { width, left: clamp(anchor, margin, Math.max(margin, viewportWidth - margin - width)) };
  }
  function vertical(bounds, viewportHeight, contentHeight, options) {
    const margin = Math.min(options.margin, Math.max(0, (viewportHeight - 1) / 2));
    const limit = Math.max(1, Math.min(options.maxHeight ?? Infinity, viewportHeight - 2 * margin));
    const wanted = Math.max(1, Math.min(limit, contentHeight));
    const below = Math.max(0, viewportHeight - margin - bounds.visible.bottom - options.gap);
    const above = Math.max(0, bounds.visible.top - margin - options.gap);
    const opensUp = below < wanted && above > below;
    const space = opensUp ? above : below;
    // Під час прокрутки панель не лишається за межами вікна. Дуже низьке
    // вікно отримує доступну область, а не список висотою в один рядок.
    if (space < Math.min(options.minSpace || 36, wanted)) {
      const height = Math.max(1, wanted);
      return { maxHeight: limit, top: clamp(bounds.visible.bottom + options.gap, margin,
        Math.max(margin, viewportHeight - margin - height)), bottom: 'auto' };
    }
    return { maxHeight: Math.max(1, Math.min(limit, space)),
      top: opensUp ? 'auto' : bounds.visible.bottom + options.gap,
      bottom: opensUp ? viewportHeight - bounds.visible.top + options.gap : 'auto' };
  }
  function position(anchor, popup, options, viewport = gameViewport) {
    const bounds = visibleAnchor(anchor, viewport);
    if (!bounds) return false;
    const h = horizontal(bounds, viewport.width, options);
    Object.assign(popup.style, {left: h.left + 'px', width: h.width + 'px'});
    const edge = Math.min(options.margin, Math.max(0, (viewport.height - 1) / 2));
    popup.style.maxHeight = Math.max(1, Math.min(options.maxHeight ?? Infinity, viewport.height - 2 * edge)) + 'px';
    const contentHeight = Math.max(1, popup.scrollHeight + Math.max(0, popup.offsetHeight - popup.clientHeight));
    const v = vertical(bounds, viewport.height, contentHeight, options);
    Object.assign(popup.style, {maxHeight: v.maxHeight + 'px',
      top: typeof v.top === 'number' ? v.top + 'px' : v.top,
      bottom: typeof v.bottom === 'number' ? v.bottom + 'px' : v.bottom});
    return true;
  }
  return Object.freeze({position});
})();

// Один спостерігач і один цикл синхронізації для всіх типів полів.
// Повторне сканування динамічно доданих елементів безпечне: кожен компонент ідемпотентний.
const gameFormControls = (() => {
  const types = [];
  function register(selector, prepare, refresh) {
    types.push({selector, prepare, refresh});
  }
  function start() {
    const selectors = types.map(type => type.selector).join(',');
    function scan(root) {
      if (root.nodeType !== 1 && root.nodeType !== 9) return;
      const prepare = field => {
        for (const type of types) if (field.matches(type.selector)) type.prepare(field);
      };
      if (root.matches?.(selectors)) prepare(root);
      root.querySelectorAll?.(selectors).forEach(prepare);
    }
    scan(document);
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes)
        if (node.nodeType === 1 && !node.matches('.gameDropdownList,.gameDropdownOption')) scan(node);
    }).observe(document.body, {childList: true, subtree: true});
    setInterval(() => {
      for (const type of types) type.refresh?.();
    }, 250);
  }
  return {register, start};
})();

(() => {
  const entries = new WeakMap(),
    live = new Set();
  let active = null,
    serial = 0;
  const el = (tag, cls) => {
    const n = document.createElement(tag);
    n.className = cls;
    return n;
  };
  const enabled = (option) =>
    option && !option.disabled && !option.hidden && !option.closest('optgroup[disabled]');
  function close() {
    if (!active) return;
    const { button, pop } = active;
    active = null;
    button.setAttribute('aria-expanded', 'false');
    button.removeAttribute('aria-activedescendant');
    if (typeof pop.hidePopover === 'function' && pop.matches(':popover-open')) pop.hidePopover();
    pop.remove();
  }
  function style(select) {
    if (!select || select.multiple || select.size > 1) return select;
    let entry = entries.get(select);
    if (entry) {
      if (select.parentNode !== entry.wrap && select.parentNode) {
        select.before(entry.wrap);
        entry.wrap.prepend(select);
      }
      live.add(entry);
      entry.sync();
      return entry.wrap;
    }
    const wrap = el('div', 'gameDropdown'),
      button = el('button', 'gameDropdownButton'),
      caption = el('span', 'gameDropdownValue'),
      arrow = el('span', 'gameDropdownArrow'),
      pop = el('div', 'gameDropdownList');
    const id = 'gameDropdown-' + ++serial;
    button.type = 'button';
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-controls', id);
    button.setAttribute('aria-expanded', 'false');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.append(window.createGameIcon('chevronRight'));
    pop.id = id;
    pop.setAttribute('role', 'listbox');
    button.append(caption, arrow);
    if (select.parentNode) select.before(wrap);
    wrap.append(select, button);
    select.classList.add('gameDropdownSource');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    if (select.classList.contains('serverBrowserSortSelect')) wrap.classList.add('gameDropdownSort');
    let cursor = -1,
      items = [],
      query = '',
      queryTime = 0,
      optionSnapshot = [],
      openSelectedIndex = -1;
    const sameOptions = () => optionSnapshot.length === select.options.length &&
      optionSnapshot.every((saved, i) => {
        const option = select.options[i];
        return saved.option === option && saved.label === option.label &&
          saved.value === option.value && saved.enabled === !!enabled(option) && saved.hidden === option.hidden;
      });
    function sync() {
      const value = select.selectedOptions[0]?.label || '—';
      if (caption.textContent !== value) caption.textContent = value;
      const lab = select.labels?.[0],
        label =
          select.getAttribute('aria-label') ||
          (lab &&
            [...lab.childNodes]
              .filter((n) => n !== wrap && n !== select)
              .map((n) => n.textContent)
              .join(' ')
              .trim()) ||
          value;
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      button.disabled = select.matches(':disabled');
      // Не залишаємо помилковий стан візуально/для читача після виправлення значення.
      if (select.validity?.valid && button.hasAttribute('aria-invalid')) button.removeAttribute('aria-invalid');
      wrap.hidden = select.hidden;
      if (
        active === entry &&
        (wrap.hidden || button.disabled || !wrap.isConnected || !button.getClientRects().length || !sameOptions() || select.selectedIndex !== openSelectedIndex)
      )
        close();
    }
    function position() {
      if (active !== entry) return;
      const limit = Math.max(180, Math.min(420, Math.round(gameViewport.height * .232)));
      if (!gameAnchoredPopup.position(button, pop, {margin: 4, gap: 4, maxHeight: limit, minSpace: 36})) close();
    }
    // Клавіатурний фокус відрізняється від справжнього наведення миші.
    function highlight(i, mode = 'keyboard') {
      if (!items.length) return;
      cursor = i;
      pop.dataset.navigationMode = mode;
      items.forEach((n, j) => n.classList.toggle('isKeyboardActive', mode === 'keyboard' && j === i));
      const item = items[i];
      if (!item) {
        button.removeAttribute('aria-activedescendant');
        return;
      }
      button.setAttribute('aria-activedescendant', item.id);
      // Наведення не повинно додатково прокручувати список під курсором.
      if (mode !== 'keyboard') return;
      const top = item.offsetTop;
      if (top < pop.scrollTop) pop.scrollTop = top;
      else if (top + item.offsetHeight > pop.scrollTop + pop.clientHeight)
        pop.scrollTop = top + item.offsetHeight - pop.clientHeight;
    }
    function step(dir, mode = 'keyboard') {
      for (let n = 1; n <= items.length; n++) {
        const origin = cursor < 0 && dir < 0 ? 0 : cursor;
        const i = (origin + dir * n + items.length * 2) % items.length;
        if (enabled(select.options[i])) {
          highlight(i, mode);
          break;
        }
      }
    }
    function choose(i) {
      if (!sameOptions()) { close(); return; }
      if (!enabled(select.options[i])) return;
      const changed = select.selectedIndex !== i;
      select.selectedIndex = i;
      sync();
      close();
      button.focus({ preventScroll: true });
      if (changed) {
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    function open(mode = 'pointer') {
      sync();
      if (button.disabled || !button.isConnected) return;
      if (active === entry) {
        close();
        return;
      }
      close();
      active = entry;
      items = [];
      query = '';
      queryTime = 0;
      openSelectedIndex = select.selectedIndex;
      optionSnapshot = [...select.options].map(option => ({option, label: option.label, value: option.value, enabled: !!enabled(option), hidden: option.hidden}));
      pop.replaceChildren();
      for (const [i, option] of [...select.options].entries()) {
        const item = el('div', 'gameDropdownOption');
        item.id = id + '-option-' + i;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(i === select.selectedIndex));
        item.setAttribute('aria-disabled', String(!enabled(option)));
        item.hidden = option.hidden;
        item.textContent = option.label;
        item.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') e.preventDefault(); });
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          choose(i);
        });
        item.addEventListener('pointermove', (e) => {
          if (e.pointerType === 'touch' || !enabled(option)) return;
          if (cursor !== i || pop.dataset.navigationMode !== 'pointer') highlight(i, 'pointer');
        });
        item.addEventListener('pointerleave', () => {
          if (active === entry && pop.dataset.navigationMode === 'pointer' && cursor === i)
            highlight(enabled(select.options[select.selectedIndex]) ? select.selectedIndex : -1, 'pointer');
        });
        pop.append(item);
        items.push(item);
      }
      const host = document.fullscreenElement || document.body;
      host.append(pop);
      if (typeof pop.showPopover === 'function') {
        pop.setAttribute('popover', 'manual');
        pop.showPopover();
      }
      button.setAttribute('aria-expanded', 'true');
      position();
      if (active !== entry) return;
      window.menuUiMotion?.enter(pop, 'panel');
      cursor = Math.max(0, select.selectedIndex);
      if (enabled(select.options[cursor])) highlight(cursor, mode);
      else {
        cursor = -1;
        step(1, mode);
      }
    }
    pop.addEventListener('pointerleave', () => {
      if (active !== entry || pop.dataset.navigationMode !== 'pointer') return;
      // Після виходу з меню другий пункт не залишається підсвіченим.
      highlight(enabled(select.options[select.selectedIndex]) ? select.selectedIndex : -1, 'pointer');
    });
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      open();
    });
    button.addEventListener('keydown', (e) => {
      const k = e.key;
      if (k === 'Tab') {
        close();
        return;
      }
      if (k === 'Escape') {
        if (active === entry) {
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
        }
        return;
      }
      if (
        ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(k) ||
        (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey)
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (active !== entry) {
          open('keyboard');
          if (k === 'Enter' || k === ' ' || k === 'ArrowDown' || k === 'ArrowUp') return;
        }
        if (k === 'ArrowDown') step(1);
        else if (k === 'ArrowUp') step(-1);
        else if (k === 'Home') {
          cursor = -1;
          step(1);
        } else if (k === 'End') {
          cursor = 0;
          step(-1);
        } else if (k === 'Enter' || k === ' ') choose(cursor);
        else {
          const now = Date.now();
          query = now - queryTime < 650 ? query + k.toLowerCase() : k.toLowerCase();
          queryTime = now;
          const i = [...select.options].findIndex(
            (o) => enabled(o) && o.label.toLowerCase().startsWith(query)
          );
          if (i >= 0) highlight(i);
        }
      }
    });
    select.addEventListener('change', sync);
    select.addEventListener('input', sync);
    select.addEventListener('game-dropdown-sync', sync);
    select.addEventListener('invalid', (e) => {
      e.preventDefault();
      button.focus();
      button.setAttribute('aria-invalid', 'true');
    });
    entry = { wrap, button, pop, select, sync, position };
    entries.set(select, entry);
    live.add(entry);
    sync();
    return wrap;
  }
  window.menuStyledSelect = style;
  window.closeGameDropdown = close;
  gameFormControls.register('select,input[type=range]', field => {
    if (field.type === 'range') syncGameRangeFill(field);
    else style(field);
  }, () => {
    for (const e of live) {
      if (!e.wrap.isConnected || e.select.parentNode !== e.wrap) {
        if (active === e) close();
        live.delete(e);
      } else if (!document.hidden && (active === e || !e.wrap.parentElement?.closest('[hidden]'))) e.sync();
    }
  });
  window.addEventListener(
    'keydown',
    (e) => {
      if (active && e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    },
    true
  );
  const closeOutside = (e) => {
    if (active && !active.wrap.contains(e.target) && !active.pop.contains(e.target)) close();
  };
  document.addEventListener('pointerdown', closeOutside, true);
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('scroll', (event) => {
    if (active && !active.pop.contains(event.target)) active.position();
  }, true);
  window.addEventListener('resize', () => active?.position());
  document.addEventListener('fullscreenchange', close);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) close();
  });
})();

(() => {
  const prepared = new WeakSet();
  function enhance(input) {
    if (prepared.has(input) || !input.parentNode) return;
    prepared.add(input);
    const wrap = document.createElement('span'),
      button = document.createElement('button');
    wrap.className = 'passwordField';
    button.className = 'passwordVisibilityToggle';
    button.type = 'button';
    input.before(wrap);
    wrap.append(input, button);
    const update = () => {
      const shown = input.type === 'text',
        uk = document.documentElement.lang === 'uk',
        label = shown
          ? uk
            ? 'Приховати пароль'
            : 'Hide password'
          : uk
            ? 'Показати пароль'
            : 'Show password';
      button.replaceChildren(window.createGameIcon(shown ? 'passwordEyeOff' : 'passwordEye'));
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(shown));
    };
    button.onpointerdown = (e) => e.preventDefault();
    button.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      input.type = input.type === 'password' ? 'text' : 'password';
      update();
      input.focus({ preventScroll: true });
    };
    update();
  }
  gameFormControls.register('input[type=password]', enhance);
})();

(() => {
  const selector = 'input[type=search]',
    entries = new WeakMap(),
    live = new Set();
  function createSearchClearIcon() {
    return window.createGameIcon('close');
  }
  window.createGameSearchClearIcon = createSearchClearIcon;
  function sync(e) {
    const { input, wrap, button } = e,
      uk = document.documentElement.lang === 'uk';
    const label = uk ? 'Очистити пошук' : 'Clear search';
    if (button.title !== label) {
      button.title = label;
      button.setAttribute('aria-label', label);
    }
    button.hidden = !input.value || input.disabled || input.readOnly || input.hidden;
    wrap.hidden = input.hidden;
  }
  function enhance(input) {
    if (!input.parentNode) return;
    const existing = entries.get(input);
    if (existing) {
      if (input.parentNode !== existing.wrap) {
        input.before(existing.wrap);
        existing.wrap.prepend(input);
      }
      live.add(existing);
      sync(existing);
      return;
    }
    const wrap = document.createElement('span'),
      button = document.createElement('button');
    wrap.className = 'gameSearchField';
    button.className = 'gameSearchClear';
    button.type = 'button';
    button.append(createSearchClearIcon());
    input.before(wrap);
    wrap.append(input, button);
    const entry = { input, wrap, button };
    entries.set(input, entry);
    live.add(entry);
    input.addEventListener('input', () => sync(entry));
    input.addEventListener('change', () => sync(entry));
    button.addEventListener('pointerdown', (e) => e.preventDefault());
    button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (input.disabled || input.readOnly || !input.value) return;
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('search', { bubbles: true }));
      sync(entry);
      input.focus({ preventScroll: true });
    });
    sync(entry);
  }
  gameFormControls.register(selector, enhance, () => {
    for (const e of live) {
      if (!e.wrap.isConnected || e.input.parentNode !== e.wrap) {
        live.delete(e);
      } else if (!document.hidden && !e.wrap.parentElement?.closest('[hidden]')) sync(e);
    }
  });
})();

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gameFormControls.start, {once: true});
else gameFormControls.start();
