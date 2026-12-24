// Спільні діалогові вікна і помилки.

'use strict';

// Спільний життєвий цикл звичайних діалогів та підсумків бою.
// Не закриваємо їх за Escape самовільно: кожен екран зберігає власну дію виходу.
const gameModalLifecycle = (() => {
  const overlay = $('modal'), panel = overlay.querySelector('.dialog'), body = $('modalBody');
  let open = false, previous = null;
  const visible = element => !!element?.isConnected && element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === 'visible' &&
    !element.closest('[hidden], [inert], [aria-hidden="true"]');
  const higherDialog = () => [...document.querySelectorAll('.gameQuestion:not([hidden]), #fatal:not([hidden]), .accAppealBackdrop:not([hidden])')].some(visible);
  function resetScroll() {
    panel.scrollTop = panel.scrollLeft = body.scrollTop = body.scrollLeft = 0;
  }
  function activate() {
    if (!open) {
      previous = document.activeElement;
      open = true;
      resetScroll();
    }
    if (!higherDialog() && !panel.contains(document.activeElement)) panel.focus({preventScroll: true});
  }
  function deactivate() {
    if (!open) return;
    open = false;
    const focused = document.activeElement;
    if (!higherDialog() && (panel.contains(focused) || focused === document.body) &&
      previous !== document.body && visible(previous)) previous.focus({preventScroll: true});
    previous = null;
  }
  function tabbable() {
    return [...panel.querySelectorAll('button,input,select,textarea,a[href],summary,[contenteditable],[tabindex]')]
      .filter(element => element.tabIndex >= 0 && visible(element) &&
        !element.matches(':disabled, [aria-disabled="true"]'))
      .map((element, order) => ({element, order, rank: element.tabIndex > 0 ? element.tabIndex : Infinity}))
      .sort((a,b) => a.rank - b.rank || a.order - b.order).map(item => item.element);
  }
  window.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || overlay.hidden || !visible(panel) || higherDialog()) return;
    window.closeGameDropdown?.();
    const choices = tabbable(), index = choices.indexOf(document.activeElement);
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!choices.length) { panel.focus({preventScroll: true}); return; }
    const next = index < 0 ? (event.shiftKey ? choices.length - 1 : 0) :
      (index + (event.shiftKey ? -1 : 1) + choices.length) % choices.length;
    choices[next].focus();
  }, true);
  // Підсумки й зміни стану матчу також користуються #modal без виклику modal().
  new MutationObserver(() => {
    if (overlay.hidden) deactivate();
    else if (!open) activate();
  }).observe(overlay, {attributes: true, attributeFilter: ['hidden']});
  // Каталог може оновитися під відкритою покупкою. Новий еквівалентний
  // елемент стає ціллю повернення фокуса, не перехоплюючи фокус діалогу.
  const returnTarget = () => open ? previous : null;
  function replaceReturnTarget(oldTarget, newTarget) {
    if (open && previous === oldTarget && visible(newTarget)) previous = newTarget;
  }
  return Object.freeze({activate, deactivate, resetScroll, returnTarget, replaceReturnTarget});
})();

function modal(title, body, buttons, label = 'KUBUMIX / ARENA') {
  const alreadyVisible = !$('modal').hidden;
  window.closeGameDropdown?.();
  $('modal').classList.remove('errorDialog');
  $('modalLabel').textContent = label;
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = body;
  $('modalButtons').innerHTML = '';
  for (let [text, fn, primary] of buttons) {
    let b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    if (primary) b.className = 'primary';
    b.onclick = fn;
    $('modalButtons').append(b);
  }
  $('modal').hidden = false;
  gameModalLifecycle.resetScroll();
  gameModalLifecycle.activate();
  // Заміна діалогу анімує повну форму, а не лише її текст і поля.
  if (alreadyVisible) window.menuUiMotion?.enter($('modal').querySelector('.dialog'), 'form');
}
function closeModal() {
  window.closeGameDropdown?.();
  $('modal').hidden = true;
  gameModalLifecycle.deactivate();
  $('modal').classList.remove('errorDialog');
}
function showGameError(title, message, retry = null, leave = menu, exitLabel = null) {
  window.gameLoading?.endMatch();
  const loading = document.getElementById('bootScreen');
  // Помилки бою й сервера повертають у лобі; лише початковий запуск лишається на заставці.
  if (state === 'loading' || (loading && !loading.hidden && loading.classList.contains('mapLoad'))) {
    try {
      if (typeof endBattleCover === 'function') endBattleCover(true);
      else loading.hidden = true;
      menu();
    } catch (e) {
      console.error(e);
      if (loading) loading.hidden = true;
      state = 'menu';
      $('menu').hidden = false;
    }
  }
  window.notificationsCenter?.reportError?.(title);
  const t = window.localizeErrorText;
  const action = (fn) => () => {
    closeModal();
    return fn?.();
  };
  modal(
    t(title),
    '',
    [
      ...(retry ? [[t("TRY AGAIN"), action(retry), true]] : []),
      [t(exitLabel || "MAIN MENU"), action(leave), false]
    ],
    ''
  );
  $('modalBody').textContent = t(message);
  $('modal').classList.add('errorDialog');
}
