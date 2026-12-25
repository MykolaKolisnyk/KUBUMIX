// Меню гравця.

'use strict';
(() => {
  const menuEl = $('menu'),
    top = menuEl.querySelector('.topbar'),
    version = top.querySelector('.release-version');
  version.textContent = GAME_PUBLIC_VERSION;
  top.querySelector('.topright').hidden = true;
  const edit = uiElement('button', 'ui-playerMenu-edit-button');
  edit.type = 'button';
  edit.id = 'nameEdit';
  edit.title = "EDIT NICKNAME";
  edit.setAttribute('aria-label', "EDIT NICKNAME");
  const name = uiElement('span', 'ui-playerMenu-name-span');
  name.id = 'nameText';
  edit.append(name);
  if(!window.accountService?.isGuest)edit.append(window.createGameIcon('edit'));else{edit.disabled=true;edit.removeAttribute('title');edit.removeAttribute('aria-label')}
  top.prepend(edit);
  const field = $('nickname');
  const update = () => {
    name.textContent = field.value.trim() || '—';
  };
  field.addEventListener('input', update);
  const refresh = refreshProfile;
  refreshProfile = function () {
    const r = refresh();
    update();
    return r;
  };
  update();
  edit.onclick = () => {
    if(window.accountService?.isGuest)return;
    const tr = (en, uk) => gameText(en, uk);
    modal(
      tr("EDIT NICKNAME", "ЗМІНИТИ НІКНЕЙМ"),
      '<div class="nicknameEditForm"><div class="nicknameLabelRow"><label for="nameInput">' +
        tr("NICKNAME", "НІКНЕЙМ") +
        '</label><small id="nameCount" class="nicknameCounter"></small></div><input id="nameInput" maxlength="24" autocomplete="off" spellcheck="false" aria-describedby="nameCount nicknameFreeStatus nameError"><p id="nicknameFreeStatus" class="nicknameFreeStatus" role="status"></p><div class="nicknameFeedback"><p id="nameError" role="status" aria-live="polite"></p></div></div>',
      [
        [tr("CANCEL", "СКАСУВАТИ"), closeModal, false],
        [tr("SAVE", "ЗБЕРЕГТИ"), save, true]
      ]
    );
    const input = $('nameInput'),
      counter = $('nameCount'),
      error = $('nameError'),
      buttons = [...$('modalButtons').children],
      submit = buttons[1];
    let busy = false,
      checked = '',
      sequence = 0,
      timer,
      quotedCost = 0;
    const free = $('nicknameFreeStatus');
    const status = (kind, text) => {
      error.dataset.state = kind;
      error.textContent = kind === 'checking' ? '' : text;
      error.hidden = kind === 'checking' || !text;
      submit.disabled = kind !== 'available' || busy;
      submit.classList.toggle('nicknamePending', kind === 'checking');
      submit.replaceChildren();
      submit.removeAttribute('aria-label');
      if (kind === 'checking') {
        submit.setAttribute('aria-label', tr("CHECKING", "ПЕРЕВІРКА"));
        submit.append(window.gameLoading.icon(true));
      } else if (quotedCost) {
        const coin = document.createElement('img');
        coin.className = 'nicknameCoin';
        coin.src = 'game/assets/ui/kubcoin.webp';
        coin.alt = '';
        const amount = document.createElement('span');
        amount.className = 'nicknamePrice';
        amount.append(coin, document.createTextNode(String(quotedCost)));
        submit.append(amount);
        submit.setAttribute(
          'aria-label',
          tr("SAVE FOR ", "ЗБЕРЕГТИ ЗА ") + quotedCost + tr(" KUBCOINS", " КУБКОЇНІВ")
        );
      } else {
        submit.textContent = tr("SAVE", "ЗБЕРЕГТИ");
        submit.removeAttribute('aria-label');
      }
    };
    function showQuota(withPrice = true) {
      const left = window.accountService.signedIn ? window.accountService.renameFree : null;
      free.textContent = Number.isInteger(left)
        ? left > 0
          ? tr("FREE NICKNAME CHANGES REMAINING: ", "БЕЗКОШТОВНИХ ЗМІН ЗАЛИШИЛОСЬ: ") + left + '/2'
          : withPrice && quotedCost
            ? tr("FREE CHANGES USED. NEXT CHANGE: ", "БЕЗКОШТОВНІ ЗМІНИ ВИЧЕРПАНО. НАСТУПНА ЗМІНА: ")
            : tr("FREE CHANGES USED.", "БЕЗКОШТОВНІ ЗМІНИ ВИЧЕРПАНО.")
        : '';
      if (left === 0 && withPrice && quotedCost) {
        const coin = document.createElement('img');
        coin.className = 'nicknameInlineCoin';
        coin.src = 'game/assets/ui/kubcoin.webp';
        coin.alt = tr("KUBCOINS", "КУБКОЇНИ");
        const amount = document.createElement('span');
        amount.className = 'nicknamePrice';
        amount.append(coin, document.createTextNode(String(quotedCost)));
        free.append(amount);
      }
      free.hidden = !free.textContent && !free.children.length;
    }
    function validate() {
      free.hidden = false;
      clearTimeout(timer);
      checked = '';
      quotedCost = 0;
      const v = input.value.trim(),
        id = ++sequence;
      counter.textContent = Array.from(v).length + '/12';
      counter.title = tr("3–12 CHARACTERS", "3–12 СИМВОЛІВ");
      counter.setAttribute('aria-label', counter.textContent + ', ' + counter.title);
      counter.classList.toggle('overLimit', Array.from(v).length > 12);
      // Не позначаємо наявний нік як доступний і не вмикаємо його збереження. Тихо запитуємо ліміт безкоштовних змін, щоб показати інформацію про оплату.
      if (v === field.value.trim()) {
        status('idle', '');
        if (window.accountService.signedIn && Array.from(v).length >= 3 && Array.from(v).length <= 12 &&
            !/[\u0000-\u001f\u007f]/.test(v)) {
          timer = setTimeout(async () => {
            try {
              await window.accountService.checkNickname(v);
              if (id === sequence && $('nameInput') === input) showQuota(false);
            } catch {
              // Незмінний нік не потребує попередження про доступність.
            }
          }, 300);
        }
        return;
      }
      if (
        /^player_?[0-9]+$/i.test(v) &&
        (!window.accountService.signedIn ||
          v.toLowerCase() !== 'player_' + String(window.accountService.profile?.playerId))
      ) {
        status('invalid', tr("THIS NICKNAME IS NOT AVAILABLE", "ЦЕЙ НІКНЕЙМ НЕДОСТУПНИЙ"));
        return;
      }
      if (Array.from(v).length < 3) {
        status('invalid', tr("AT LEAST 3 CHARACTERS REQUIRED", "ПОТРІБНО ЩОНАЙМЕНШЕ 3 СИМВОЛИ"));
        return;
      }
      if (Array.from(v).length > 12 || /[\u0000-\u001f\u007f]/.test(v)) {
        status('invalid', tr("ENTER 3–12 VALID CHARACTERS", "ВВЕДІТЬ 3–12 КОРЕКТНИХ СИМВОЛІВ"));
        return;
      }
      status('checking', tr("CHECKING NICKNAME", "ПЕРЕВІРКА НІКНЕЙМА"));
      timer = setTimeout(async () => {
        try {
          const available = await window.accountService.checkNickname(v);
          if (id !== sequence || $('nameInput') !== input) return;
          quotedCost = window.accountService.renameCost || 0;
          showQuota();
          if (available) {
            checked = v;
            status(
              'available',
              window.accountService.signedIn
                ? tr("THIS NICKNAME IS AVAILABLE", "ЦЕЙ НІКНЕЙМ ВІЛЬНИЙ")
                : tr("NICKNAME WILL BE SAVED IN THIS BROWSER", "НІКНЕЙМ БУДЕ ЗБЕРЕЖЕНО В ЦЬОМУ БРАУЗЕРІ")
            );
          } else
            status(
              'invalid',
              tr("THIS NICKNAME IS TAKEN BY ANOTHER PLAYER", "ЦЕЙ НІКНЕЙМ ЗАЙНЯТИЙ ІНШИМ ГРАВЦЕМ")
            );
        } catch {
          if (id === sequence && $('nameInput') === input)
            status(
              'invalid',
              tr("COULD NOT CHECK NICKNAME. TRY AGAIN", "НЕ ВДАЛОСЯ ПЕРЕВІРИТИ НІКНЕЙМ. СПРОБУЙТЕ ЩЕ РАЗ")
            );
        }
      }, 300);
    }
    input.value = field.value.trim() || '—';
    input.addEventListener('input', validate);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        save();
      }
    });
    input.focus();
    input.select();
    validate();
    async function save() {
      const v = input.value.trim();
      if (busy || !checked || checked !== v || v === field.value.trim() || submit.disabled) return;
      if (
        quotedCost &&
        Number.isSafeInteger(shopEconomy.balance) &&
        shopEconomy.balance < quotedCost &&
        v !== field.value.trim()
      ) {
        error.dataset.state = 'funds';
        error.textContent = tr("NOT ENOUGH KUBCOINS", "НЕДОСТАТНЬО КУБКОЇНІВ");
        error.hidden = false;
        return;
      }
      busy = true;
      input.disabled = true;
      buttons.forEach((b) => (b.disabled = true));
      status('checking', tr("SAVING NICKNAME", "ЗБЕРЕЖЕННЯ НІКНЕЙМУ"));
      try {
        const result = await window.accountService.rename(v, quotedCost);
        field.value = result;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        if ($('nameInput') === input) {
          checked = '';
          status('success', tr("NICKNAME SAVED", "НІКНЕЙМ ЗБЕРЕЖЕНО"));
          free.hidden = true;
          buttons[0].textContent = tr("CLOSE", "ЗАКРИТИ");
          submit.textContent = tr("SAVED", "ЗБЕРЕЖЕНО");
          submit.removeAttribute('aria-label');
          setTimeout(() => {
            if ($('nameInput') === input && error.dataset.state === 'success') {
              error.textContent = '';
              error.hidden = true;
              submit.textContent = tr("SAVE", "ЗБЕРЕГТИ");
            }
          }, 2500);
        }
      } catch (e) {
        if ($('nameInput') === input) {
          checked = '';
          status(
            'invalid',
            e.message === 'price_changed'
              ? tr("PRICE CHANGED. RECHECK NICKNAME", "ВАРТІСТЬ ЗМІНИЛАСЯ. ПЕРЕВІРТЕ НІКНЕЙМ ЩЕ РАЗ")
              : e.message === 'cancelled'
                ? ''
                : e.message === 'insufficient_funds'
                  ? tr("NOT ENOUGH KUBCOINS", "НЕДОСТАТНЬО КУБКОЇНІВ")
                  : e.message === 'nickname_taken'
                    ? tr("THIS NICKNAME IS TAKEN BY ANOTHER PLAYER", "ЦЕЙ НІКНЕЙМ ЗАЙНЯТИЙ ІНШИМ ГРАВЦЕМ")
                    : tr(
                        "COULD NOT SAVE NICKNAME. PLEASE TRY AGAIN",
                        "НЕ ВДАЛОСЯ ЗБЕРЕГТИ НІКНЕЙМ. СПРОБУЙТЕ ЩЕ РАЗ"
                      )
          );
          if (e.message === 'insufficient_funds') error.dataset.state = 'funds';
        }
      } finally {
        busy = false;
        input.disabled = false;
        buttons[0].disabled = false;
        submit.disabled = !checked;
      }
    }
  };
  const legend = document.querySelector('.legacyServerBrowserLegend');
  if (legend)
    legend.textContent =
      "INTERNET SERVERS REQUIRE A WORKING NETWORK CONNECTION.";
  switchMode(true);
})();
