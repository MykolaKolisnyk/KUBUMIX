// Відображення облікового запису, статистики, історії боїв та інвентарю.

'use strict';

function createMenuProfileView(mainMenuContext) {
  // Верхня картка: аватар, поточний рівень і фактичне членство в клані.
  // Власний клан беремо зі спільного кешу, навіть якщо розділ «Клани» ще не відкривали.
  let headerAccount = null;
  let avatarActionBusy = false;
  // Спільний рендер клану в шапці та профілі: невідомий стан не підміняємо відсутністю клану.
  function paintClanIdentity(row, core, account) {
    const { el } = mainMenuContext;
    const clan = account && core?.valid(core.own?.clan) ? core.own.clan : null;
    const known = !!account && core?.ownState === 'ready';
    const localized = (en, uk) => gameLanguage === 'uk' ? uk : (window.translateUiText?.(en) || en);
    const label = window.accountService?.isGuest ? localized("NOT IN A CLAN", "НЕ В КЛАНІ") : clan ? clan.name + ' [' + clan.level + ']' : known ? localized("NOT IN A CLAN", "НЕ В КЛАНІ") :
      core?.ownState === 'loading' ? localized("CHECKING CLAN…", "ПЕРЕВІРКА КЛАНУ…") :
        localized("CLAN UNAVAILABLE", "КЛАН: НЕМАЄ ДАНИХ");
    if (!row) return label;
    const key = JSON.stringify([account, gameLanguage, clan?.id, clan?.emblem, clan?.level, label]);
    if (row.dataset.clanKey !== key) {
      row.dataset.clanKey = key;
      row.classList.toggle('hasClan', !!clan);
      const name = el('span', 'topClanName', label);
      if (clan) {
        name.dataset.noTranslate = '';
        row.replaceChildren(core.emblem(clan, 'topClanEmblem'), name);
      } else row.replaceChildren(name);
      row.title = label;
    }
    return label;
  }
  function paintHeaderProfile(rank) {
    const { el, tr } = mainMenuContext;
    const api = window.accountService, core = window.clanCore;
    const nick = $('nickname').value.trim() || '—';
    const level = progression.info(xp).level;
    const avatar = api?.avatarURL() || '';
    const account = core?.identityChanged() || '';
    if (headerAccount !== account) {
      headerAccount = account;
      if (account) void core.refreshOwn();
    }
    const topName = rank.querySelector('.topNickname');
    if (topName.textContent !== nick) topName.textContent = nick;
    const rankKey = JSON.stringify([nick, avatar, level, gameLanguage]);
    if (rank.dataset.rankKey !== rankKey) {
      rank.dataset.rankKey = rankKey;
      rank.querySelector('.topAvatar').replaceChildren(window.makePlayerAvatar(nick, true, false));
      rank.querySelector('.topLevel').textContent = '[' + level + ']';
    }
    const label = paintClanIdentity(rank.querySelector('.topClanRow'), core, account);
    // Профіль оновлюється тим самим кешем, без дублювання серверних запитів.
    paintClanIdentity(mainMenuContext.profileAccount?.querySelector('.profileClanRow'), core, account);
    // Та сама періодична синхронізація оновлює тільки підпис картки, не каталог чи модель.
    for (const identity of document.querySelectorAll('#mainMenu .battleCardPreview .combatCardPlayerIdentity'))
      window.paintOwnCombatCardIdentity?.(identity);
    const localized = (en, uk) => gameLanguage === 'uk' ? uk : (window.translateUiText?.(en) || en);
    const title = localized("OPEN PROFILE", "ВІДКРИТИ ПРОФІЛЬ") + ', ' + nick + ', ' +
      localized("LEVEL", "РІВЕНЬ") + ' ' + level + ', ' + label;
    if (rank.title !== title) {
      rank.title = title;
      rank.setAttribute('aria-label', title);
    }
  }

  function paintProfile() {
    const isAccount = mainMenuContext.profileTab === 'account',
      isInventory = mainMenuContext.profileTab === 'inventory';
    mainMenuContext.profileStats.hidden = !isAccount;
    mainMenuContext.profileStatsTitle.textContent = mainMenuContext.tr("STATISTICS", "СТАТИСТИКА");
    mainMenuContext.profileCards.hidden = !isAccount;
    mainMenuContext.historyPane.hidden = !isAccount;
    mainMenuContext.profileAccount.hidden = !isAccount;
    mainMenuContext.inventoryPage.hidden = !isInventory;
    mainMenuContext.accountTab.lastChild.textContent = mainMenuContext.tr("ACCOUNT", "АКАУНТ");
    mainMenuContext.inventoryTab.lastChild.textContent = mainMenuContext.tr("INVENTORY", "ІНВЕНТАР");
    for (const [b, on] of [
      [mainMenuContext.accountTab, isAccount],
      [mainMenuContext.inventoryTab, isInventory]
    ]) {
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    if (isInventory) {
      shopEconomy.refresh();
      if (window.gameModules.ready('shop')) shopView.render(mainMenuContext.inventoryPage, true);
      return;
    }
    if (!isAccount) return;
    const api = window.accountService,
      profile = api?.profile,
      pr = progression.info(xp),
      nick = $('nickname').value.trim() || '—';
    const warning =
      {
        error: mainMenuContext.tr("PROGRESS NOT SAVED", "ПРОГРЕС НЕ ЗБЕРЕЖЕНО"),
        conflict: mainMenuContext.tr("SYNC CONFLICT", "КОНФЛІКТ ЗБЕРЕЖЕННЯ"),
        expired: mainMenuContext.tr("SIGN IN AGAIN", "УВІЙДІТЬ ЗНОВУ")
      }[api?.status] || '';
    const sig = JSON.stringify([
      gameLanguage,
      profile,
      nick,
      pr.total,
      api?.avatarURL(),
      !profile ? api?.status : null,
      warning
    ]);
    if (mainMenuContext.lastProfile === sig) return;
    mainMenuContext.lastProfile = sig;
    const hero = mainMenuContext.el('div', 'profileHero'),
      identity = mainMenuContext.el('div', 'profileIdentity');
    const profileClan = mainMenuContext.el('div', 'profileClanRow');
    paintClanIdentity(profileClan, window.clanCore, window.clanCore?.identityChanged() || '');
    identity.append(mainMenuContext.el('h3', 'profileNickname', nick + ' [' + pr.level + ']'), profileClan);
    const profileTools = mainMenuContext.el('div', 'profileHeroTools');
    if (!api?.isGuest) profileTools.append(
      mainMenuContext.btn(mainMenuContext.tr("EDIT NICKNAME", "ЗМІНИТИ НІКНЕЙМ"), () => $('nameEdit')?.click(), 'mainMenuSecondary')
    );
    const identityGroup = mainMenuContext.el('div', 'profileHeroIdentity');
    identityGroup.append(window.makePlayerAvatar(nick, true, false), identity);
    hero.append(identityGroup);
    if (!api?.isGuest) hero.append(profileTools);
    mainMenuContext.profileAccount.replaceChildren(hero);
    if (warning) {
      const notice = mainMenuContext.el('div', 'profileSaveWarning', warning);
      notice.setAttribute('role', 'status');
      mainMenuContext.profileAccount.append(notice);
    }
    if (api && !api.isGuest) {
      const avatarActions = mainMenuContext.el('div', 'profileAvatarActions'),
        input = mainMenuContext.el('input', 'ui-mainMenu-paintProfile-input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp';
      input.hidden = true;
      const upload = mainMenuContext.btn(mainMenuContext.tr("CHANGE AVATAR", "ЗМІНИТИ АВАТАР"), () => input.click(), 'mainMenuSecondary'),
        reset = mainMenuContext.btn(
          mainMenuContext.tr("RESET AVATAR", "СКИНУТИ АВАТАР"),
          () => changeAvatar(null),
          'mainMenuSecondary'
        );
      upload.disabled = reset.disabled = avatarActionBusy;
      async function changeAvatar(file) {
        if (avatarActionBusy) return;
        avatarActionBusy = true;
        upload.disabled = reset.disabled = true;
        try {
          let value = null;
          if (file) {
            if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 10000000) throw Error('invalid');
            const bmp = await createImageBitmap(file),
              canvas = document.createElement('canvas');
            const side = Math.min(bmp.width, bmp.height);
            for (const size of [384, 320, 256, 192, 128]) {
              const d = Math.min(size, side);
              canvas.width = canvas.height = d;
              const ctx = canvas.getContext('2d');
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, d, d);
              for (const q of [0.94, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7]) {
                value = canvas.toDataURL('image/jpeg', q);
                if (value.length <= 60000) break;
              }
              if (value.length <= 60000) break;
            }
            bmp.close();
            if (value.length > 60000) throw Error('invalid');
          }
          await api.setAvatar(value);
        } catch {
          // Помилки дій аватара навмисно не показують повідомлень; зберігаємо поточне зображення.
        } finally {
          avatarActionBusy = false;
          upload.disabled = reset.disabled = false;
          mainMenuContext.lastProfile = '';
          mainMenuContext.paint();
        }
      }
      input.onchange = () => {
        if (input.files[0]) changeAvatar(input.files[0]);
        input.value = '';
      };
      avatarActions.append(input, upload, reset);
      profileTools.append(avatarActions);
    }
    if (profile && !api?.isGuest) {
      const date = new Date(profile.createdAt),
        meta = mainMenuContext.el('div', 'profileMeta');
      const row = (name, value) => {
        const e = mainMenuContext.el('div', 'profileMetaItem');
        e.append(
          mainMenuContext.el('small', 'profileMetaLabel', name),
          mainMenuContext.el('strong', 'profileMetaValue', String(value ?? '—'))
        );
        meta.append(e);
      };
      row(mainMenuContext.tr("PLAYER ID", "ID ГРАВЦЯ"), String(profile.playerId));
      row(
        mainMenuContext.tr("ACCOUNT CREATED", "ДАТА СТВОРЕННЯ АКАУНТА"),
        formatGameDate(date, gameLanguage)
      );

      mainMenuContext.profileAccount.append(meta);
    }
  }
  return { paintProfile, paintHeaderProfile };
}
