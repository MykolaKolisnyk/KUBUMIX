// Критичні етапи запуску. Кожен виконується синхронно у відповідному місці HTML.
(() => {
  const stage = document.currentScript?.dataset.stage;
  // Визначає наявність збереженого входу до показу заставки.
  if (stage === 'session') {
    try {
      if (window.siteSession?.guest === true || window.siteSession?.read())
        document.documentElement.setAttribute('data-session-start', '');
    } catch {}
    return;
  }
  // Запускає заставку одразу після появи її DOM.
  if (stage === 'intro') {
    // Заставка та форма входу вже в DOM: можна зняти захист першого кадру.
    window.prepareLoadingWallpapers?.();
    window.activateStartupTranslations?.(window.siteSession?.language() || 'en');
    document.documentElement.removeAttribute('data-first-paint');
    if (document.documentElement.hasAttribute('data-session-start')) window.playStartupIntro?.();
    return;
  }
  // Відновлює завантаження компонентів входу після помилки.
  if (stage === 'recovery') {
    (() => {
      const info = document.getElementById('accountInfo'),
        login = document.getElementById('accountLogin');
      if (typeof login?.onclick === 'function' && window.accountService) return;
      // Вхід і відновлення компонентів не визначають мову браузера.
      const say = (en, ua) => (document.documentElement.lang === 'uk' ? ua : en);
      let busy = false;
      async function recover() {
        if (busy) return;
        document.documentElement.removeAttribute('data-session-start');
        busy = true;
        login.disabled = true;
        info.dataset.kind = 'loading';
        info.textContent = say("LOADING SIGN-IN COMPONENTS…", "ЗАВАНТАЖЕННЯ КОМПОНЕНТІВ ВХОДУ…");
        login.dataset.authLoading = 'true';
        login.setAttribute('aria-busy', 'true');
        if (window.gameLoading?.icon)
          login.replaceChildren(window.gameLoading.icon(true), document.createTextNode(info.textContent));
        else login.textContent = info.textContent;
        try {
          if (!window.activateStartupTranslations) await load('game/eventsheets/startup/browser-shell.js');
          if (!window.loadingStages) await load('game/eventsheets/loading/loading-progress.js');
          if (!window.siteSession) throw Error('Site session unavailable');
          if (!window.accountBanUI) await load('game/eventsheets/authorization/account-ban.js');
          if (!window.accountService || typeof login.onclick !== 'function')
            await load('game/eventsheets/authorization/account.js');
          if (!window.accountService || typeof login.onclick !== 'function') throw Error('account');
          // Модуль авторизації сам керує доступністю кнопки.
        } catch (e) {
          delete login.dataset.authLoading;
          login.removeAttribute('aria-busy');
          info.dataset.kind = 'error';
          info.textContent = say(
            "SIGN-IN FILES COULD NOT BE LOADED. CHECK YOUR CONNECTION AND RETRY.",
            "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ ФАЙЛИ ВХОДУ. ПЕРЕВІРТЕ ІНТЕРНЕТ І ПОВТОРІТЬ."
          );
          login.disabled = false;
          login.textContent = say("RETRY LOADING", "ПОВТОРИТИ ЗАВАНТАЖЕННЯ");
          login.onclick = recover;
          window.reportStartupFailure?.('Sign-in components could not be loaded');
        } finally {
          busy = false;
        }
      }
      function load(path) {
        return new Promise((resolve, reject) => {
          const n = document.createElement('script'),
            t = setTimeout(() => {
              n.remove();
              reject(Error(path));
            }, 15000);
          n.src = path + '?v=2.0.540-157c055d1e0b&retry=' + Date.now();
          n.onload = () => {
            clearTimeout(t);
            resolve();
          };
          n.onerror = () => {
            clearTimeout(t);
            n.remove();
            reject(Error(path));
          };
          document.head.append(n);
        });
      }
      recover();
    })();
    return;
  }
})();
