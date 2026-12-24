// Організовує початковий запуск: перевіряє ресурси та середовище, готує інтерфейс, після чого дозволяє
// перехід у меню.

'use strict';
const legalAcceptanceKey = 'documents_accepted';
let documentsMode = '',
  documentsLanguage = 'en',
  documentsIndex = 0,
  documentsReturn = null,
  documentsAcceptedMemory = false;
function hasAcceptedDocuments() {
  if (documentsAcceptedMemory) return true;
  try {
    if (accountStore.getItem(legalAcceptanceKey) === 'yes') return true;
  } catch {}
  return false;
}
// Привітання відкривається лише після завантаження меню; прийняття зберігається на сервері.
let welcomePending = false, welcomeSaving = false, welcomeResolve = null, welcomeError = false;
function renderWelcome() {
  const tr = (value) => window.translateUiText?.(value) ?? value;
  $('welcomePanel').lang = gameLanguage;
  $('welcomeTitle').textContent = tr('Welcome to KUBUMIX');
  $('welcomeDescription').textContent = tr('Every block. Every battle. Your story.');
  $('welcomeIntro').textContent = tr('Enter a world where every block can change the course of battle. Build your defenses, destroy enemy fortifications, master your weapons, and fight your way to victory.');
  $('welcomeClosing').textContent = tr('The battlefield is yours to shape.');
  $('welcomeDocuments').textContent = tr('Read the game documents');
  $('welcomeAcceptText').textContent = tr('I accept the game documents and rules.');
  $('welcomeContinue').textContent = tr('Continue');
  $('welcomeError').textContent = welcomeError ? tr('Could not complete the request. Please try again.') : '';
  $('welcomeContinue').disabled = !$('welcomeAccept').checked || welcomeSaving;
  $('welcomeAccept').disabled = welcomeSaving;
  $('welcomeDocuments').disabled = welcomeSaving;
}
function showWelcome() {
  welcomePending = true;
  welcomeError = false;
  $('menu').inert = true;
  $('welcomeAccept').checked = false;
  $('welcomePanel').hidden = false;
  renderWelcome();
  $('welcomePanel').focus({ preventScroll: true });
  return new Promise(resolve => { welcomeResolve = resolve; });
}
$('welcomeAccept').onchange = renderWelcome;
$('welcomeDocuments').onclick = async () => {
  if (!welcomePending || welcomeSaving || documentsMode) return;
  welcomeError = false;
  $('welcomeDocuments').disabled = true;
  $('welcomeContinue').disabled = true;
  try {
    await showDocuments('welcome', $('welcomeDocuments'));
  } catch (error) {
    console.error(error);
    documentsMode = '';
    documentsReturn = null;
    $('legalPanel').hidden = true;
    $('welcomePanel').hidden = false;
    welcomeError = true;
    renderWelcome();
  }
};
$('welcomeContinue').onclick = async () => {
  if (!welcomePending || documentsMode || !$('welcomeAccept').checked || welcomeSaving) return;
  welcomeSaving = true;
  welcomeError = false;
  renderWelcome();
  try {
    accountStore.setItem(legalAcceptanceKey, 'yes');
    if (await window.accountService?.flush?.() !== true) throw Error('Acceptance not saved');
    documentsAcceptedMemory = true;
    welcomePending = false;
    $('welcomePanel').hidden = true;
    $('menu').inert = false;
    const resolve = welcomeResolve;
    welcomeResolve = null;
    resolve?.();
  } catch (error) {
    console.error(error);
    welcomeError = true;
  } finally {
    welcomeSaving = false;
    renderWelcome();
  }
};
// Спільний вибір мови для гри та п'яти юридичних документів.
const legalDocumentPacks = new Map();
let legalDocumentCatalog = null;
let legalDocumentDownloadUrl = null;
let isDocumentLanguageLoading = false;
// Перший запуск залежить від документів. Повторюємо лише тимчасові мережеві збої,
// не підміняємо мову і не приймаємо документи без дії гравця.
async function fetchLegalPack(code) {
  if (legalDocumentCatalog && Object.hasOwn(legalDocumentCatalog, code)) return legalDocumentCatalog[code];
  const url = 'game/assets/legal/documents.json?v=' + GAME_BUILD_VERSION;
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let retryable = true;
    try {
      const response = await fetch(url, {
        signal: controller.signal, cache: attempt ? 'reload' : 'default'
      });
      if (!response.ok) {
        retryable = [408, 425, 429].includes(response.status) || response.status >= 500;
        throw Error('HTTP ' + response.status);
      }
      // Один запит для усіх мов; перевіряємо вибрану мовну редакцію.
      const catalog = await response.json();
      if (!catalog || !Object.hasOwn(catalog, code)) {
        retryable = false;
        throw Error('Unknown document language: ' + code);
      }
      legalDocumentCatalog = catalog;
      return catalog[code];
    } catch (e) {
      if (!retryable || e?.name === 'SyntaxError' || attempt === 2)
        throw Error('Document language unavailable: ' + code + ' — ' + (e?.message || e));
    } finally {
      clearTimeout(timer);
    }
    await waitForDelay(300 * (attempt + 1));
  }
}
async function loadLegalPack(code) {
  if (legalDocumentPacks.has(code)) return legalDocumentPacks.get(code);
  const pack = await fetchLegalPack(code);
  const ids = ['terms', 'rules', 'privacy', 'rights', 'safety'];
  if (
    !Array.isArray(pack) ||
    pack.length !== ids.length ||
    pack.some(
      (d, i) =>
        d.id !== ids[i] ||
        !d.title ||
        !d.lead ||
        typeof d.downloadText !== 'string' ||
        !Array.isArray(d.sections) ||
        !d.sections.length ||
        d.sections.some((p) => !p.title || !p.body)
    )
  )
    throw Error('Invalid document language: ' + code);
  legalDocumentPacks.set(code, pack);
  return pack;
}
function getLegalText(en, uk) {
  return documentsLanguage === 'uk' ? uk : (window.translateUiText?.(en) ?? en);
}
function renderDocuments() {
  const docs = legalDocumentPacks.get(documentsLanguage);
  if (!docs) return;
  const d = docs[documentsIndex],
    el = $('legalPanel'),
    tr = getLegalText;
  el.lang = documentsLanguage;
  $('legalNavLabel').textContent = tr('DOCUMENTS', 'ДОКУМЕНТИ');
  $('legalAuthorLabel').textContent = tr('AUTHOR & DEVELOPER', 'АВТОР І РОЗРОБНИК');
  $('legalAuthor').textContent = documentsLanguage === 'uk' ? "МИКОЛА КОЛІСНИК" : "MYKOLA KOLISNYK";
  const languageSelect = $('legalLanguageSelect');
  languageSelect.setAttribute('aria-label', tr("LANGUAGE", "МОВА"));
  languageSelect.value = documentsLanguage;
  languageSelect.dispatchEvent(new Event('game-dropdown-sync'));
  const tabs = $('legalTabs');
  for (const [i, item] of docs.entries()) {
    let b = tabs.children[i];
    if (!b) {
      b = document.createElement('button');
      const n = document.createElement('span'),
        label = uiElement('span', 'ui-startup-renderDocuments-label-span');
      b.type = 'button';
      b.className = 'legalTab';
      n.className = 'legalTabNumber';
      n.textContent = String(i + 1).padStart(2, '0');
      b.append(n, label);
      b.onclick = () => {
        if (i === documentsIndex) return;
        documentsIndex = i;
        renderDocuments();
      };
      tabs.append(b);
    }
    b.children[1].textContent = item.title;
    b.setAttribute('aria-current', i === documentsIndex ? 'page' : 'false');
  }
  $('legalTitle').textContent = d.title;
  $('legalLeadPanel').textContent = d.lead;
  const download = $('legalDownload');
  if (legalDocumentDownloadUrl) URL.revokeObjectURL(legalDocumentDownloadUrl);
  legalDocumentDownloadUrl = URL.createObjectURL(new Blob([d.downloadText], { type: 'text/plain;charset=utf-8' }));
  download.href = legalDocumentDownloadUrl;
  download.download = d.id + '-' + documentsLanguage + '.txt';
  download.textContent = tr("DOWNLOAD TXT", "ЗАВАНТАЖИТИ TXT");
  const root = $('legalSections');
  root.replaceChildren();
  for (const [i, part] of d.sections.entries()) {
    const s = document.createElement('section'),
      h = uiElement('h2', 'ui-startup-renderDocuments-h-h2'),
      n = uiElement('span', 'ui-startup-renderDocuments-n-span'),
      p = uiElement('p', 'ui-startup-renderDocuments-p');
    s.className = 'legalSection';
    n.textContent = String(i + 1).padStart(2, '0');
    h.append(n, document.createTextNode(part.title));
    p.textContent = part.body;
    s.append(h, p);
    root.append(s);
  }
  $('legalAgree').textContent = tr(
    "CURRENT DOCUMENTS ARE ALWAYS AVAILABLE TO READ AGAIN.",
    "АКТУАЛЬНІ ДОКУМЕНТИ ЗАВЖДИ ДОСТУПНІ ДЛЯ ПОВТОРНОГО ПЕРЕГЛЯДУ."
  );
  $('legalContinue').textContent = tr("BACK", "НАЗАД");
  el.querySelector('.legalScroll').scrollTop = 0;
  window.menuUiMotion?.enter($('legalArticle'));
}
async function showDocuments(mode, returnFocus) {
  documentsMode = mode;
  documentsIndex = 0;
  documentsLanguage = gameLanguage;
  documentsReturn = returnFocus || null;
  await loadLegalPack(documentsLanguage);
  const el = $('legalPanel');
  el.classList.remove('legalClose');
  $('menu').inert = true;
  el.hidden = false;
  if (mode === 'welcome') $('welcomePanel').hidden = true;
  el.dataset.mode = mode;
  renderDocuments();
  el.querySelector('.legalScroll').scrollTop = 0;
  $('legalTabs').scrollLeft = 0;
  el.focus({ preventScroll: true });
}
let documentsClosing = false;
function closeDocuments() {
  if (documentsClosing || isDocumentLanguageLoading || !documentsMode) return;
  const returningToWelcome = documentsMode === 'welcome', el = $('legalPanel');
  const finish = () => {
    el.querySelector('.legalScroll').scrollTop = 0;
    $('legalTabs').scrollLeft = 0;
    documentsIndex = 0;
    el.hidden = true;
    el.classList.remove('legalClose');
    $('menu').inert = returningToWelcome;
    documentsMode = '';
    documentsClosing = false;
    $('legalContinue').disabled = false;
    $('legalLanguageSelect').disabled = false;
    $('legalLanguageSelect').dispatchEvent(new Event('game-dropdown-sync'));
    if (returningToWelcome) {
      $('welcomePanel').hidden = false;
      renderWelcome();
    }
    documentsReturn?.focus({ preventScroll: true });
    documentsReturn = null;
  };
  documentsClosing = true;
  $('legalContinue').disabled = true;
  $('legalLanguageSelect').disabled = true;
  $('legalLanguageSelect').dispatchEvent(new Event('game-dropdown-sync'));
  if (reducedMotion()) {
    finish();
    return;
  }
  el.classList.add('legalClose');
  setTimeout(finish, 200);
}
// Каталог документів вже доступний після старту.
window.openDocuments = async (button) => {
  if (!boot.hidden || documentsMode || welcomePending) return;
  try {
    if (boot.hidden && !documentsMode && state === 'menu') await showDocuments('menu', button);
  } catch (error) {
    console.error(error);
    documentsMode = '';
    documentsReturn = null;
    window.gameModules.failure();
  }
};
const legalLanguageSelector = $('legalLanguageSelect');
for (const [code, label] of gameLanguages) {
  const option = document.createElement('option');
  option.value = code;
  option.lang = code;
  option.textContent = label;
  legalLanguageSelector.append(option);
}
legalLanguageSelector.onchange = async () => {
  const code = legalLanguageSelector.value;
  if (documentsClosing || isDocumentLanguageLoading || code === documentsLanguage) return;
  isDocumentLanguageLoading = true;
  legalLanguageSelector.disabled = $('legalContinue').disabled = true;
  try {
    await loadLegalPack(code);
    if (!(await window.selectGameLanguage(code))) throw Error('Language unavailable');
    documentsLanguage = code;
    renderDocuments();
    void window.accountService?.flush?.();
  } catch (error) {
    console.error(error);
    legalLanguageSelector.value = documentsLanguage;
    renderDocuments();
  } finally {
    isDocumentLanguageLoading = false;
    legalLanguageSelector.disabled = $('legalContinue').disabled = false;
    legalLanguageSelector.dispatchEvent(new Event('game-dropdown-sync'));
  }
};
document.addEventListener('game-language-changed', () => {
  if (welcomePending) renderWelcome();
  if (documentsMode && documentsLanguage === gameLanguage && !$('legalPanel').hidden) renderDocuments();
});
$('legalContinue').onclick = () => {
  if (documentsMode) closeDocuments();
};
document.addEventListener(
  'keydown',
  (e) => {
    if ((!documentsMode && !welcomePending) || !$('accountGate').hidden) return;
    const panel = documentsMode && !$('legalPanel').hidden ? $('legalPanel') : $('welcomePanel');
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (documentsMode && !$('legalPanel').hidden) closeDocuments();
      return;
    }
    if (e.key === 'Tab') {
      const focus = [
        ...panel.querySelectorAll(
          'button:not([disabled]),input:not([disabled]),select:not([disabled]):not(.gameDropdownSource),a[href],[tabindex="0"]'
        )
      ].filter((el) => !el.hidden);
      if (e.shiftKey && (document.activeElement === focus[0] || document.activeElement === panel)) {
        e.preventDefault();
        focus.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === focus.at(-1)) {
        e.preventDefault();
        focus[0]?.focus();
      }
    }
    // Не передаємо клавіші відкритого модального екрана до ігрових shortcut-ів.
    if (!documentsMode) e.stopPropagation();
  },
  true
);
// Встановлюємо фазу без проміжного приховування поточного екрана.
function setBootPhase(phase) {
  boot.dataset.phase = phase;
  boot.classList.remove('bootPhaseExit');
}
async function bootPhase(phase) {
  if (window.startupError) return false;
  if (boot.dataset.phase === phase) return true;
  setBootPhase(phase);
  return true;
}
// Критичні етапи завершуються до відкриття меню. Помилка, зареєстрована
// паралельним модулем під час очікування, зупиняє решту запуску.
async function startup() {
  resourceLoadingInProgress = true;
  try {
    if (!(await bootPhase('loading'))) return;
    window.startupStageName = 'ASSETS';
    await startupAssets();
    if (window.startupError) return;
    window.mainMenuAssetsReady = true;
    $('menu').inert = !hasAcceptedDocuments();
    $('menu').classList.remove('menuHiddenDuringStartup');
    await waitForPaint();
    if (window.startupError) return;
    window.startupStageName = 'MAINTENANCE';
    window.loadingStages.setStage('final');
    // Мережевий статус має обмежений бюджет і не блокує запуск без кінця.
    await optionalStartupTask(() => window.gameMaintenance?.refresh(), 2800);
    if (!window.startupError) setLoadingProgress(100);
  } finally {
    resourceLoadingInProgress = false;
  }
  if (window.startupError) return;
  window.startupStageName = 'MENU';
  hideLoadingScreen();
  // Фон і нижня панель лишаються в початковому стані протягом наявного
  // 270-мс fade-out. Прибираємо атрибут лише після приховування заставки.
  if (!boot.hidden) await waitForDelay(270);
  if (window.startupError) return;
  boot.removeAttribute('data-initial-load');
  window.gameMaintenance?.sync();
  if (window.startupError) return;
  if (!hasAcceptedDocuments()) await showWelcome();
  if (window.startupError) return;
  window.startupStageName = '';
  window.dispatchEvent(new Event('kubumix:menu-ready'));
}

// Усі обов’язкові бібліотеки мають передати власну обіцянку готовності.
// Назва етапу потрапляє в консоль, а не в ігровий інтерфейс.
async function requireStartup(name, promise, report = null, status = null) {
  if (!promise || typeof promise.then !== 'function') throw Error(name + ': readiness missing');
  let timer, lastProgress = -1, lastChange = performance.now();
  const started = lastChange;
  const deadline = new Promise((_, reject) => {
    timer = setInterval(() => {
      const now = performance.now(), state = status?.();
      if (Number.isFinite(state?.progress) && state.progress > lastProgress) {
        lastProgress = state.progress;
        lastChange = now;
        report?.(lastProgress);
      }
      // Не приховуємо відсутній ресурс і не переходимо до гри без моделей.
      if (now - lastChange >= (status ? 90000 : 120000) || now - started >= 300000)
        reject(Error('Loading timed out' + (state ? ' (' + state.phase + ', ' + state.completed + '/' + state.total + ', last: ' + state.recent + ')' : '')));
    }, 250);
  });
  try { return await Promise.race([promise,deadline]); }
  catch (e) { throw Object.assign(Error(name + ': ' + (e?.message || e)), {code: e?.code}); }
  finally { clearInterval(timer); }
}
async function launchGame() {
  if (window.startupError) return;
  try {
    window.startupStageName = 'RENDERER';
    attachNativeGameFrame(await requireStartup('NATIVE_RENDERER', nativeRendererReady));
    window.startupStageName = 'MODELS';
    if (typeof netActive !== 'boolean' || typeof frame !== 'function' || typeof startLobbyLoop !== 'function')
      throw Error('Game modules failed to load');
    await window.loadingStages.track([
      ['weapons', report => requireStartup('MODEL_CATALOG', window.modelRuntimeReady, report, window.modelAssetStatus), 6],
      ['gear', () => requireStartup('CLASS_GEAR', window.classGearModelReady)],
      ['animations', () => requireStartup('POSE_LIBRARY', window.modelPoseReady)],
      ['menu', () => requireStartup('MENU_MODULES', window.gameModules.prepareMainMenuModules())],
      ['characters', () => requireStartup('MENU_CHARACTERS', window.ensureLobbyCharacterModels())]
    ], 65, 78, setLoadingProgress);
    if (window.startupError) return;
    window.startupStageName = 'RENDERER';
    await requireStartup('PREVIEW_RENDERER', gameWebGPUPreview());
    last = performance.now();
    startLobbyLoop();
    scheduleGameFrame();
    await startup();
  } catch (e) {
    window.reportStartupFailure((window.startupStageName || 'STARTUP') + ': ' + (e?.message || e), e?.code);
  }
}
launchGame();
