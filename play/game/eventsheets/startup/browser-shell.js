// Взаємодія з браузером і платформою запуску.

function uiElement(tag, role) {
  const node = document.createElement(tag);
  node.className = role;
  return node;
}
const GAME_VERSION = '2.0.713'; // Сумісний реліз клієнта й сервера; формат пакетів 184.
const GAME_PUBLIC_VERSION = '2.0.790';
const GAME_BUILD_VERSION = '2.0.790-site-language-previews'; // Ключ кешу клієнтської збірки, незалежний від мережевого контракту.
function gameCanvasFont(weight, size) {
  return weight + ' ' + size + 'px "Science Gothic", sans-serif';
}
// Підтримувані мови; попередження про тривалість запуску видалено.
const supportedStartupLocales = Object.freeze(['en','uk','pl','de','es','pt-BR','fr','tr','it','id','cs','ro']);
// Окремі словники мов. Ранній екран входу та основний інтерфейс спільно
// використовують кеш запитів; кожен отримує власну копію словника.
const localeDictionaryRequests = new Map();
async function loadLocaleDictionary(code) {
  if (!supportedStartupLocales.includes(code)) throw Error('Unknown locale: ' + code);
  if (!localeDictionaryRequests.has(code)) {
    const request = fetch('game/assets/i18n/' + code.toLowerCase() + '.json?v=20261224-58')
      .then(async response => {
        if (!response.ok) throw Error('Language pack unavailable');
        const dictionary = await response.json();
        if (dictionary.locale !== code || !dictionary.messages || typeof dictionary.messages !== 'object')
          throw Error('Invalid language pack');
        return dictionary;
      }).catch(error => {
        localeDictionaryRequests.delete(code);
        throw error;
      });
    localeDictionaryRequests.set(code, request);
  }
  return structuredClone(await localeDictionaryRequests.get(code));
}

// Локалізуємо екрани акаунта та запуску ще до завантаження рушія.
let earlyLocaleRequest = 0,
  earlyLocaleObserver = null;
const earlyLocaleNodes = new Map(),
  earlyLocaleAttrs = new Map();
window.deactivateStartupTranslations = function () {
  ++earlyLocaleRequest;
  earlyLocaleObserver?.disconnect();
  earlyLocaleObserver = null;
  for (const [node, pair] of earlyLocaleNodes) if (node.nodeValue === pair.out) node.nodeValue = pair.src;
  for (const [node, fields] of earlyLocaleAttrs)
    for (const [key, pair] of fields)
      if (node.getAttribute(key) === pair.out) node.setAttribute(key, pair.src);
  earlyLocaleNodes.clear();
  earlyLocaleAttrs.clear();
};
window.activateStartupTranslations = async function (code) {
  window.deactivateStartupTranslations();
  if (!supportedStartupLocales.includes(code)) code = 'en';
  document.documentElement.lang = code;
  if (code === 'en') return;
  const ticket = earlyLocaleRequest;
  let pack;
  try {
    pack = await loadLocaleDictionary(code);
    if (pack.locale !== code || !pack.messages) return;
  } catch {
    return;
  }
  if (ticket !== earlyLocaleRequest) return;
  function convert(s) {
    const t = s.trim(),
      key = t.toLocaleLowerCase('en'),
      v = pack.messages[key];
    if (!t || typeof v !== 'string') return s;
    return s.replace(t, v);
  }
  const excluded = 'script,style,[data-no-translate],[data-preserve-case],.accAppealMessage,[contenteditable=true]';
  function translate(n) {
    if (n.nodeType === 3) {
      if (!n.parentElement || n.parentElement.closest(excluded)) return;
      const old = earlyLocaleNodes.get(n),
        src = old && n.nodeValue === old.out ? old.src : n.nodeValue,
        out = convert(src);
      earlyLocaleNodes.set(n, { src, out });
      if (out !== n.nodeValue) n.nodeValue = out;
      return;
    }
    if (n.nodeType !== 1 || n.closest(excluded)) return;
    const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) translate(t);
    for (const e of [n, ...n.querySelectorAll('[placeholder],[title],[aria-label],[aria-description]')]) {
      if (e.closest(excluded)) continue;
      const fields = earlyLocaleAttrs.get(e) || new Map();
      for (const k of ['placeholder', 'title', 'aria-label', 'aria-description'])
        if (e.hasAttribute(k)) {
          const cur = e.getAttribute(k),
            old = fields.get(k),
            src = old && cur === old.out ? old.src : cur,
            out = convert(src);
          fields.set(k, { src, out });
          if (cur !== out) e.setAttribute(k, out);
        }
      earlyLocaleAttrs.set(e, fields);
    }
  }
  const roots = ['accountGate', 'bootScreen'].map((id) => document.getElementById(id)).filter(Boolean);
  earlyLocaleObserver = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData' || r.type === 'attributes') translate(r.target);
      else for (const n of r.addedNodes) translate(n);
    }
  });
  for (const root of roots) {
    translate(root);
    earlyLocaleObserver.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label', 'aria-description']
    });
  }
};

// Ключ локальний для браузера, не належить до ігрового профілю.
function setLoadingHeading(match = false, uk = document.documentElement.lang === 'uk') {
  const heading = document.querySelector('#loadingScreenContent .loadHeading');
  if (!heading) return;
  const lang = uk ? 'uk' : document.documentElement.lang || 'en';
  if (heading.dataset.loadingLanguage === lang) return;
  heading.dataset.loadingLanguage = lang;
  const text = uk ? 'ЗАВАНТАЖЕННЯ РЕСУРСІВ' : 'LOADING RESOURCES';
  if (heading.textContent !== text) heading.textContent = text;
}
// Відсоток і смуга прогресу завжди відповідають одному етапу завантаження.
function setLoadingPercent(pct) {
  const panel = document.getElementById('loadingScreenContent');
  if (!panel) return;
  const value = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const text = value + '%';
  const percent = document.getElementById('bootPercent');
  const rail = panel.querySelector('.loadRail');
  if (percent && percent.textContent !== text) percent.textContent = text;
  rail.setAttribute('aria-valuenow', String(value));
  rail.querySelector('i').style.width = text;
  panel.style.setProperty('--load-progress', text);
}
// Фон і дим — одна декоративна сцена, але готовність визначає
// реальне декодування фонового img саме цього екрана.
const wallpaperUrl = 'game/assets/ui/game-background.webp?v=2.0.540-v346';
// Окремий фон блокування не входить до передзавантаження звичайного меню.
const banWallpaperUrl = 'game/assets/ui/ban-background.webp?v=2.0.540-v363';
const wallpaperScenes = new WeakMap();
function decodedWallpaperImage(image) {
  if (!image) return Promise.resolve(false);
  if (typeof image.decode === 'function')
    return Promise.resolve().then(() => image.decode()).then(() => image.naturalWidth > 0, () => false);
  // Старі браузери: лише успішне завершення завантаження зображення.
  if (image.complete) return Promise.resolve(image.naturalWidth > 0);
  return new Promise(resolve => {
    const finish = () => {
      image.removeEventListener('load', finish);
      image.removeEventListener('error', finish);
      resolve(image.naturalWidth > 0);
    };
    image.addEventListener('load', finish);
    image.addEventListener('error', finish);
  });
}
function prepareWallpaperScene(scene) {
  if (!scene) return Promise.resolve(false);
  if (!wallpaperScenes.has(scene)) {
    const image = scene.querySelector('.loadingWallpaperImage');
    // Сцена стає видимою тільки після готовності власного зображення.
    // Відмова не затримує гру: залишаємо статичний фон.
    wallpaperScenes.set(scene, decodedWallpaperImage(image).then(ok => {
      if (ok) {
        // На повторному відкритті браузер може вивільнити декодовані пікселі.
        // Дозволяємо синхронне малювання img разом із рештою сцени.
        image.decoding = 'sync';
        scene.setAttribute('data-wallpaper-ready', '');
      }
      return ok;
    }));
  }
  return wallpaperScenes.get(scene);
}
function prepareLoadingWallpapers() {
  document.querySelectorAll('.loadingWallpaperScene').forEach(prepareWallpaperScene);
}
function createWallpaperScene(kind = 'default') {
  const scene = uiElement('div', 'loadingWallpaperScene');
  scene.setAttribute('aria-hidden', 'true');
  const image = uiElement('img', 'loadingWallpaperImage');
  image.alt = '';
  image.draggable = false;
  image.decoding = 'async';
  if (kind === 'ban') {
    scene.setAttribute('data-wallpaper-kind', 'ban');
    image.fetchPriority = 'high';
  }
  image.src = kind === 'ban' ? banWallpaperUrl : wallpaperUrl;
  scene.append(image);
  void prepareWallpaperScene(scene);
  return scene;
}
// Бан акаунта замінює лише декоративну сцену входу; старий decode не може
// відкрити новий фон завчасно, бо кожна сцена має власний стан готовності.
function showBanWallpaper(holder) {
  const current = holder.querySelector(':scope > .loadingWallpaperScene');
  if (current?.getAttribute('data-wallpaper-kind') === 'ban') return current;
  const scene = createWallpaperScene('ban');
  if (current) current.replaceWith(scene);
  else holder.prepend(scene);
  return scene;
}
// Документи розташовані після раннього startup hook; також обробляємо їх.
document.addEventListener('DOMContentLoaded', prepareLoadingWallpapers, {once: true});

// Один логотип залишається в DOM від чорного екрана до завершення завантаження.
let startupIntroPromise = null;
window.playStartupIntro = function () {
  if (startupIntroPromise) return startupIntroPromise;
  const boot = document.getElementById('bootScreen');
  const image = boot?.querySelector('.loadingLogo');
  if (!boot || !image || window.startupError) return Promise.resolve();
  startupIntroPromise = (async () => {
    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    function ready(img, maxWait) {
      const loaded = typeof img.decode === 'function'
        ? img.decode().then(() => true, () => false)
        : img.complete
          ? Promise.resolve(!!img.naturalWidth)
          : new Promise(resolve => {
              img.addEventListener('load', () => resolve(true), {once: true});
              img.addEventListener('error', () => resolve(false), {once: true});
            });
      return Promise.race([loaded, delay(maxWait).then(() => false)]);
    }
    // Обмежений бюджет тільки для інтро. Повільне зображення може
    // проявитися пізніше, коли декодування завершиться.
    const backgroundReady = Promise.race([
      prepareWallpaperScene(boot.querySelector('.loadingWallpaperScene')),
      delay(6000).then(() => false)
    ]);
    const logoReady = await ready(image, 10000);
    if (window.startupError) return;
    if (!logoReady) {
      window.reportStartupFailure?.('Game logo could not be loaded. Please reload.');
      return;
    }
    // Чорний екран уже видимий; дочекаємося двох кадрів навіть при повільному рендері.
    // Таймер не дає зависнути, якщо вкладка прихована й браузер призупинив кадри.
    await Promise.race([
      new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      delay(250)
    ]);
    if (window.startupError) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const introFinished = reduced ? delay(60) : new Promise(resolve => {
      let timer;
      const finish = () => {
        clearTimeout(timer);
        image.removeEventListener('animationend', onEnd);
        resolve();
      };
      const onEnd = event => {
        if (event.target === image && event.animationName === 'bootLogoGrowAnimation') finish();
      };
      image.addEventListener('animationend', onEnd);
      timer = setTimeout(finish, 2150);
    });
    boot.classList.add('bootIntroPlaying');
    // Не перемикаємо фон посеред анімації навіть за миттєвого кешованого завантаження.
    await Promise.all([introFinished.then(() => delay(reduced ? 0 : 120)), backgroundReady]);
    if (window.startupError) return;
    setLoadingHeading();
    window.loadingStages.setStage('engine');
    // DOM не змінюється: CSS плавно переміщує емблему вгору разом із проявленням фону.
    boot.setAttribute('data-intro-complete', '');
    boot.dataset.phase = 'loading';
    boot.classList.remove('bootIntroPlaying');
  })();
  return startupIntroPromise;
};
// Мова запуску походить лише з налаштування сайту, не з профілю гри.
window.initializeAccountLocale = function () {
  const selected = window.siteSession?.language();
  document.documentElement.lang = supportedStartupLocales.includes(selected) ? selected : 'en';
  window.activateStartupTranslations(document.documentElement.lang);
  setLoadingHeading();
  window.loadingStages.setStage('engine');
};

// Одна тривалість перегляду результатів для клієнта і хоста.
const ROUND_REVIEW_SECONDS = 45;

// Поля вводу та readonly-коди залишають нативне меню копіювання/вставлення.
document.addEventListener('contextmenu', (event) => {
  if (!event.target.closest?.('input,textarea,[contenteditable="true"]')) event.preventDefault();
}, {
  capture: true,
  passive: false
});

window.gameFullscreenActive = () => {
  const d = document;
  if (d.fullscreenElement || d.webkitFullscreenElement) return true;
  try {
    if (window.parent !== window && window.parent.KUBUMIXGameFullscreen) return window.parent.KUBUMIXGameFullscreen.active();
    if (window.parent !== window && window.parent.document.fullscreenElement === window.frameElement)
      return true;
  } catch {}
  return (
    window.parent !== window &&
    Math.abs(gameViewport.width - screen.width) < 4 &&
    Math.abs(gameViewport.height - screen.height) < 4
  );
};
window.toggleGameFullscreen = async () => {
  const d = document,
    e = d.documentElement;
  try {
    if (window.parent !== window && window.parent.KUBUMIXGameFullscreen) {
      await window.parent.KUBUMIXGameFullscreen.toggle();
      return;
    }
    if (window.gameFullscreenActive()) {
      let owner = d;
      try {
        const pd = window.parent.document;
        if (
          !d.fullscreenElement &&
          !d.webkitFullscreenElement &&
          pd.fullscreenElement === window.frameElement
        )
          owner = pd;
      } catch {}
      const exit = owner.exitFullscreen || owner.webkitExitFullscreen;
      if (exit) {
        await exit.call(owner);
        return;
      }
      throw Error('exit unavailable');
    }
    const enter = e.requestFullscreen || e.webkitRequestFullscreen || e.msRequestFullscreen;
    if (!enter) throw Error('fullscreen unavailable');
    await enter.call(e);
  } catch {
    const message =
      d.documentElement.lang === 'uk'
        ? 'Не вдалося змінити повноекранний режим. Скористайтеся налаштуваннями браузера. Для виходу натисніть Esc.'
        : 'Could not change fullscreen mode. Use your browser controls. Press Esc to exit.';
    if (typeof showGameError === 'function')
      showGameError(
        d.documentElement.lang === 'uk' ? 'Повноекранний режим' : 'Fullscreen',
        message,
        window.toggleGameFullscreen,
        closeModal,
        d.documentElement.lang === 'uk' ? 'ЗАКРИТИ' : 'CLOSE'
      );
    else gameNotice(message);
  }
};
window.addEventListener(
  'keydown',
  (e) => {
    if (
      !window.isControlCaptureActive &&
      e.code === (window.getFullscreenBinding?.() || 'F9') &&
      !e.target.closest?.('input,textarea,select,[contenteditable=true]')
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) window.toggleGameFullscreen();
    }
  },
  true
);

(() => {
  function strip(n) {
    if (n.nodeType !== 1) return;
    if (n.hasAttribute('title')) {
      const t = n.getAttribute('title');
      if (
        t &&
        !n.hasAttribute('aria-label') &&
        n.matches('button,input,select,textarea,a,[role=button]') &&
        !n.textContent.trim()
      )
        n.setAttribute('aria-label', t);
      n.removeAttribute('title');
    }
    if (n.localName === 'title' && n.namespaceURI === 'http://www.w3.org/2000/svg') n.remove();
  }
  function scan(n) {
    strip(n);
    n.querySelectorAll?.('[title],svg title').forEach(strip);
  }
  function start() {
    scan(document.documentElement);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'attributes') strip(r.target);
        else for (const node of r.addedNodes) if (node.nodeType === 1) scan(node);
      }
    }).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['title']
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();

document.addEventListener(
  'selectstart',
  (e) => {
    if (!e.target.closest?.('input,textarea,[contenteditable="true"],#fatal pre')) e.preventDefault();
  },
  true
);
document.addEventListener(
  'pointerdown',
  (e) => {
    if (!e.target.closest?.('input,textarea,[contenteditable="true"],#fatal pre')) {
      const s = window.getSelection();
      if (s && !s.isCollapsed) s.removeAllRanges();
    }
  },
  true
);

function gameQuestion(
  message,
  { notice = false, danger = false, title = '', action = '', price = null } = {}
) {
  const uk = document.documentElement.lang === 'uk',
    t = (en, ua) => window.localizeErrorText?.(en) === en && uk ? ua : (window.localizeErrorText?.(en) || en);
  return new Promise((resolve) => {
    if (document.getElementById('gameQuestion')) {
      resolve(false);
      return;
    }
    window.closeGameDropdown?.();
    const previous = document.activeElement,
      overlay = document.createElement('div'),
      panel = document.createElement('section'),
      heading = document.createElement('h2'),
      body = document.createElement('p'),
      buttons = document.createElement('div'),
      cancel = document.createElement('button'),
      ok = document.createElement('button');
    overlay.id = 'gameQuestion';
    overlay.className = 'gameQuestion';
    panel.className = 'gameQuestionPanel';
    panel.setAttribute('role', 'alertdialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'gameQuestionTitle');
    panel.setAttribute('aria-describedby', 'gameQuestionBody');
    heading.id = 'gameQuestionTitle';
    body.id = 'gameQuestionBody';
    heading.textContent =
      title || (notice ? t("NOTICE", "ПОВІДОМЛЕННЯ") : t("CONFIRM ACTION", "ПІДТВЕРДЖЕННЯ ДІЇ"));
    body.textContent = message;
    buttons.className = 'gameQuestionButtons';
    cancel.type = ok.type = 'button';
    cancel.textContent = t("CANCEL", "СКАСУВАТИ");
    ok.textContent = action || (notice ? t("CLOSE", "ЗАКРИТИ") : t("CONFIRM", "ПІДТВЕРДИТИ"));
    ok.className = danger ? 'gameQuestionDanger' : 'gameQuestionConfirm';
    if (Number.isInteger(price) && price > 0) {
      const coin = document.createElement('img');
      coin.src = 'game/assets/ui/kubcoin.webp';
      coin.alt = '';
      coin.className = 'gameQuestionCoin';
      const amount = document.createElement('span');
      amount.textContent = String(price);
      ok.replaceChildren(coin, amount);
      ok.setAttribute(
        'aria-label',
        t("CONFIRM PURCHASE FOR ", "ПІДТВЕРДИТИ ПОКУПКУ ЗА ") + price + ' ' + t("KUBCOINS", "КУБКОЇНІВ")
      );
    }
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', key, true);
      overlay.remove();
      if (previous?.isConnected && previous.getClientRects().length && !previous.closest('[hidden], [inert]'))
        previous.focus({ preventScroll: true });
      resolve(value);
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish(false);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        e.stopImmediatePropagation();
        (document.activeElement === ok && !notice ? cancel : ok).focus();
      } else if (e.key === 'Enter' && document.activeElement !== ok && document.activeElement !== cancel) {
        e.preventDefault();
        e.stopImmediatePropagation();
      } else e.stopPropagation();
    };
    cancel.onclick = () => finish(false);
    ok.onclick = () => finish(true);
    overlay.onclick = (e) => {
      if (e.target === overlay) finish(false);
    };
    if (!notice) buttons.append(cancel);
    buttons.append(ok);
    panel.append(heading, body, buttons);
    overlay.append(panel);
    (document.fullscreenElement || document.body).append(overlay);
    window.menuUiMotion?.enter(panel, 'panel');
    window.addEventListener('keydown', key, true);
    (notice ? ok : cancel).focus();
  });
}
const gameConfirm = (message, options) => gameQuestion(message, options);
const gameNotice = (message, options) => gameQuestion(message, { ...options, notice: true });

// Один блок = одна одиниця воксельної сітки. Форматування не змінює фізичну величину.
const blockUnitForms = Object.freeze({
  en: { one: 'BLOCK', other: 'BLOCKS' },
  uk: { one: 'БЛОК', few: 'БЛОКИ', many: 'БЛОКІВ', other: 'БЛОКА' },
  pl: { one: 'BLOK', few: 'BLOKI', many: 'BLOKÓW', other: 'BLOKU' },
  cs: { one: 'BLOK', few: 'BLOKY', many: 'BLOKU', other: 'BLOKŮ' },
  de: { one: 'BLOCK', other: 'BLÖCKE' },
  fr: { one: 'BLOC', other: 'BLOCS' },
  es: { one: 'BLOQUE', other: 'BLOQUES' },
  it: { one: 'BLOCCO', other: 'BLOCCHI' },
  'pt-BR': { one: 'BLOCO', other: 'BLOCOS' },
  ro: { one: 'BLOC', few: 'BLOCURI', other: 'DE BLOCURI' },
  tr: { other: 'BLOK' },
  id: { other: 'BLOK' }
});
const blockFormatCache = new Map();
function formatBlockDistance(
  value,
  precision = 1,
  locale = typeof gameLanguage === 'string' ? gameLanguage : 'en'
) {
  if (!Number.isFinite(value) || value < 0) return '—';
  const lang = Object.hasOwn(blockUnitForms, locale) ? locale : 'en',
    digits = Math.max(0, Math.min(3, precision | 0)),
    key = lang + '|' + digits;
  let tools = blockFormatCache.get(key);
  if (!tools) {
    const options = { maximumFractionDigits: digits };
    tools = { number: new Intl.NumberFormat(lang, options), plural: new Intl.PluralRules(lang, options) };
    blockFormatCache.set(key, tools);
  }
  const forms = blockUnitForms[lang],
    unit = forms[tools.plural.select(value)] || forms.other;
  return tools.number.format(value) + ' ' + unit;
}

// Розміри карти — довжини ребер, не площа в квадратних метрах.
function formatBlockDimensions(...dimensions) {
  return dimensions
    .slice(0, -1)
    .concat(formatBlockDistance(dimensions.at(-1), 0))
    .join(' × ');
}

function formatKubcoins(value, uk = document.documentElement.lang === 'uk') {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  const n = Number(value),
    abs = Math.abs(n);
  for (const [size, en, ua] of [
    [1e12, 'T', "ТРЛН"],
    [1e9, 'B', "МЛРД"],
    [1e6, 'M', "М"],
    [1e3, 'K', "К"]
  ])
    if (abs >= size) {
      const x = Math.floor((abs / size) * 10 + 1e-9) / 10;
      return (n < 0 ? '-' : '') + String(x) + (uk ? ua : en);
    }
  return n.toLocaleString(uk ? 'uk-UA' : 'en-US');
}

function statusKind(text, kind = 'error') {
  return /недостатньо монет|недостатньо кубкоїнів|не вистачає монет|не вистачає кубкоїнів|not enough coins|not enough kubcoins|insufficient_funds/i.test(
    String(text)
  )
    ? 'funds'
    : kind;
}
