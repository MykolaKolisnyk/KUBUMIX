// Читає список модулів із index.html та запускає їх у визначеному порядку. Імена глобальних функцій
// спільні, тому переставляти скрипти без перевірки залежностей не можна.

'use strict';
// Дві фази готовності: усі модулі меню на старті, бойові — при вході в бій.
window.gameModules = (() => {
  const pending = new Map(); // Спільні запити для одночасних відкриттів сторінки.
  const ready = new Set(); // Групи, усі ресурси яких уже доступні.
  const resources = new Map(); // Спільне завантаження одного ресурсу різними групами.
  const loaded = new Set(); // Окремі файли, які не потрібно виконувати повторно.
  const groupProgress = new Map();
  const progressListeners = new Map();
  const broken = new Map(); // Помилки виконання: повторний запуск частково виконаного JS небезпечний.
  const lang = (en, uk) => (document.documentElement.lang === 'uk' ? uk : en);

  function entries(group) {
    return [
      ...document.querySelectorAll('[data-load-group][data-game-module],[data-load-group][data-game-style]')
    ].filter((marker) => marker.dataset.loadGroup === group);
  }

  function resource(marker) {
    const style = !!marker.dataset.gameStyle;
    const url = marker.dataset.gameStyle || marker.dataset.gameModule;
    if (loaded.has(url)) return Promise.resolve();
    if (broken.has(url)) return Promise.reject(broken.get(url));
    if (resources.has(url)) return resources.get(url);

    const originalURL = new URL(url, document.baseURI);
    const sameOrigin = originalURL.origin === location.origin;
    const download = attempt => new Promise((resolve, reject) => {
      const node = document.createElement(style ? 'link' : 'script');
      const attemptURL = new URL(originalURL.href);
      // Нова адреса лише після невдалої передачі: не повторюємо невдалий preload
      // із кешу й не змінюємо ідентифікатор модуля в реєстрі завантаження.
      if (attempt) attemptURL.searchParams.set('kubuModuleRetry', attempt + '-' + Date.now().toString(36));
      const src = attempt ? attemptURL.href : url;
      let runtimeError = null,
        settled = false;

      // Помилка виконання JS відрізняється від помилки мережі.
      const onError = (event) => {
        if (!style && event.filename) {
          try {
            const filename = new URL(event.filename, document.baseURI);
            if (filename.origin === attemptURL.origin && filename.pathname === attemptURL.pathname)
              runtimeError = Error(event.message || url);
          } catch {}
        }
      };

      function finish(error) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener('error', onError, true);
        node.onload = node.onerror = null;

        if (runtimeError) {
          // Частково виконаний скрипт не можна запускати повторно.
          broken.set(url, runtimeError);
          reject(runtimeError);
        } else if (error) {
          node.remove();
          reject(error);
        } else {
          loaded.add(url);
          resolve();
        }
      }

      // Мережевий збій стилів можна повторити; JS після тайм-ауту міг виконатися частково.
      const timer = setTimeout(() => {
        const error = Error('Module download timed out: ' + url);
        if (!style) broken.set(url, error);
        finish(error);
      }, 25000);
      node.onload = () => finish(null);
      node.onerror = () => finish(Object.assign(Error('Unable to load ' + url), {moduleRetryable: sameOrigin}));

      if (style) {
        // Вставляємо CSS у вихідне місце маніфесту, щоб не змінити каскад.
        node.rel = 'stylesheet';
        node.href = src;
        marker.before(node);
      } else {
        node.async = false;
        node.dataset.managedGameModule = 'true';
        node.src = src;
        window.addEventListener('error', onError, true);
        document.body.append(node);
      }
    });
    const request = (async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try { await download(attempt); return; }
        catch (error) {
          // Лише мережевий onerror до початку виконання. Тайм-аут та виняток
          // JavaScript не повторюємо, щоб не отримати подвійні глобальні стани.
          if (!error.moduleRetryable || broken.has(url) || attempt === 2) throw error;
          await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
    })().finally(() => resources.delete(url));
    resources.set(url, request);
    return request;
  }

  // Promise.all сам по собі повертає помилку до завершення сусідніх
  // запитів. Для підготовки сцени дочікуємося всієї групи.
  async function settleModuleAssets(tasks){
    const results=await Promise.allSettled(tasks);
    const failure=results.find(result=>result.status==='rejected');
    if(failure)throw failure.reason;
    return results.map(result=>result.value);
  }
  function load(group, onProgress) {
    if (ready.has(group)) { onProgress?.(1); return Promise.resolve(); }
    const subscribe = task => {
      if (typeof onProgress !== 'function') return task;
      let listeners = progressListeners.get(group);
      if (!listeners) progressListeners.set(group, listeners = new Set());
      listeners.add(onProgress);
      onProgress(groupProgress.get(group) || 0);
      return task.finally(() => {
        listeners.delete(onProgress);
        if (!listeners.size && progressListeners.get(group) === listeners) progressListeners.delete(group);
      });
    };
    if (pending.has(group)) return subscribe(pending.get(group));
    const items = entries(group);
    if (!items.length) return Promise.reject(Error('Unknown module group: ' + group));

    // Файли групи отримуємо паралельно; порядок виконання JS незмінний.
    const task = (async () => {
      const hints = [];
      // У групі battle окремо відображаємо ресурси, а не лише завершення всього пакета.
      const weights = {files: group === 'battle' ? .25 : 1, models: .55, characters: .08, firstPerson: .12};
      let filesReady = 0, modelsReady = 0, charactersReady = 0, firstPersonReady = 0, active = true;
      const update = () => {
        if (!active) return;
        const value = Math.min(1, weights.files * filesReady / items.length +
          (group === 'battle' ? weights.models * modelsReady + weights.characters * charactersReady + weights.firstPerson * firstPersonReady : 0));
        groupProgress.set(group, Math.max(groupProgress.get(group) || 0, value));
        for (const listener of progressListeners.get(group) || []) listener(groupProgress.get(group));
      };
      const done = () => { filesReady++; update(); };
      let styles=null,battleAssets=null;
      try {
        for (const item of items) {
          const url = item.dataset.gameModule;
          if (!url || loaded.has(url) || resources.has(url)) continue;
          const hint = document.createElement('link');
          hint.rel = 'preload';
          hint.as = 'script';
          hint.href = url;
          document.head.append(hint);
          hints.push(hint);
        }
        styles = settleModuleAssets(items.filter(item => item.dataset.gameStyle).map(item => resource(item).then(done)));
        styles.catch(() => {});
        // Бойові моделі не належать до меню. Спільні персонажі вже готові після старту.
        battleAssets = group === 'battle'
          ? settleModuleAssets([
              Promise.resolve(window.ensureLobbyCharacterModels?.()).then(() => { charactersReady = 1; update(); }),
              Promise.resolve(window.ensureBattleModelAssets?.(fraction => { modelsReady = fraction; update(); }))
                .then(() => { modelsReady = 1; update(); })
            ]) : null;
        battleAssets?.catch(() => {});
        if (group === 'battle') await load('settings');
        for (const item of items) if (item.dataset.gameModule) { await resource(item); done(); }
        await styles;
        if (group === 'settings') window.ensureMainMenuSettings();
        if (group === 'battle') await settleModuleAssets([battleAssets, Promise.resolve(window.firstPersonModelReady).then(() => { firstPersonReady = 1; update(); })]);
        ready.add(group);
      } catch(error) {
        // Якщо JS не завантажився, дочікуємося вже запущених стилів і
        // ресурсів бою. Наступна спроба не перетинається зі старою групою.
        await Promise.allSettled([styles,battleAssets].filter(Boolean));
        throw error;
      } finally {
        active = false;
        for (const hint of hints) hint.remove();
      }
    })().finally(() => { pending.delete(group); groupProgress.delete(group); });
    pending.set(group, task);
    return subscribe(task);
  }

  // Готуємо все меню до першого показу; переходи більше не запускають завантаження JS/CSS.
  const menuGroups = ['profile', 'settings', 'leaderboard', 'clans', 'shop', 'weaponStudio'];
  let menuTask = null;
  function prepareMainMenuModules() {
    if (!menuTask) {
      menuTask = Promise.all(menuGroups.map(load)).catch(error => {
        menuTask = null;
        throw error;
      });
    }
    return menuTask;
  }
  function failure() {
    return gameNotice(window.localizeErrorText('Could not load this section. Try reopening it or reloading the game.'),
      { title: window.localizeErrorText('Loading error'), action: window.localizeErrorText('Close') });
  }
  return Object.freeze({ load, prepareMainMenuModules, ready: (group) => ready.has(group), failure });
})();

// Звичайне підтвердження дії гравця в редакторі карт.
window.gameConfirm231 = async (message) => {
  return gameConfirm(String(message));
};
