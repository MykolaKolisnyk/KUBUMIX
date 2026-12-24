// Локалізація текстів інтерфейсу.

'use strict';
(() => {
  const pagesWithIcons = new Set(['servers', 'stats', 'options', 'refresh', 'create', 'code', 'network', 'filter', 'team', 'auto', 'assault', 'recon', 'medic', 'engineer', 'support']);
  function icon(key) {
    return window.createGameIcon(key);
  }
  for (const b of $('mainNav').querySelectorAll('button'))
    if (pagesWithIcons.has(b.dataset.page)) {
      b.querySelector('svg')?.remove();
      b.prepend(icon(b.dataset.page));
    }
  const refreshButton = $('refresh');
  if (refreshButton) { refreshButton.querySelector('svg')?.remove(); refreshButton.prepend(icon('refresh')); }
  for (const b of document.querySelectorAll('.serveractions button')) {
    const t = b.textContent.trim().toLowerCase();
    if (t === 'network') {
      b.querySelector('svg')?.remove();
      b.prepend(icon('network'));
    }
  }

  const pane = $('page-options').querySelector('.legacyLobbySettingsPane'),
    row = document.createElement('label');
  row.className = 'legacyLobbySettingRow';
  row.innerHTML =
    "<span class=\"ui-localization-span\">LANGUAGE</span><select class=\"ui-languageSelect\" id=\"languageSelect\"></select>";
  // Назви мов завжди подані їхньою власною мовою.
  for (const [code, label] of gameLanguages) {
    const option = document.createElement('option');
    option.value = code;
    option.textContent = label;
    row.querySelector('select').append(option);
  }
  row.hidden = true;
  pane.prepend(row);
  const pairs = `Play|ГРАТИ
Stats|СТАТИСТИКА
Options|НАЛАШТУВАННЯ
Settings|НАЛАШТУВАННЯ
Multiplayer|МУЛЬТИПЛЕЄР
Internet servers|ІНТЕРНЕТ-СЕРВЕРИ
Join a public server or invite your friends.|ПРИЄДНАЙТЕСЯ ДО ВІДКРИТОГО СЕРВЕРА АБО ЗАПРОСІТЬ ДРУЗІВ.
Choose a mode, arena and loadout.|ВИБЕРІТЬ РЕЖИМ, АРЕНУ ТА СПОРЯДЖЕННЯ.
Quick match|ШВИДКИЙ БІЙ
Refresh list|ОНОВИТИ СПИСОК
Join with password|ВХІД ЗА ПАРОЛЕМ
Network|МЕРЕЖА
Game modes|РЕЖИМИ ГРИ
Battles|БОЇ
Battle type|ТИП БОЮ
No servers for this mode|НЕМАЄ СЕРВЕРІВ ДЛЯ ЦЬОГО РЕЖИМУ
No maps for this mode|НЕМАЄ КАРТ ДЛЯ ЦЬОГО РЕЖИМУ
Show all modes|ПОКАЗАТИ ВСІ РЕЖИМИ
All modes|УСІ РЕЖИМИ
Counter|КОНТРА
Battle|БИТВА
Capture|ЗАХОПЛЕННЯ
Survival|ВИЖИВАННЯ
Zombies|ЗОМБІ
Infection|ЗАРАЖЕННЯ
Server / map|СЕРВЕР / КАРТА
Players|ГРАВЦІ
Connection|З'ЄДНАННЯ
No active matches|НЕМАЄ АКТИВНИХ БОЇВ
Looking for matches|ПОШУК БОЇВ
How to play|ЯК ГРАТИ
Select a server|ВИБЕРІТЬ СЕРВЕР
Join match|ПРИЄДНАТИСЯ
Start match|ПОЧАТИ БІЙ
Mode|РЕЖИМ
Map|КАРТА
1. Mode|1. РЕЖИМ
2. Map|2. КАРТА
3. Settings|3. НАЛАШТУВАННЯ
Players per team|ГРАВЦІВ У КОМАНДІ
Match duration|ТРИВАЛІСТЬ БОЮ
Standard|СТАНДАРТНА
General|ЗАГАЛЬНІ
Controls|КЕРУВАННЯ
Language|МОВА
Player name|ІМ'Я ГРАВЦЯ
Graphics quality|ЯКІСТЬ ГРАФІКИ
Volume|ГУЧНІСТЬ
Mouse sensitivity|ЧУТЛИВІСТЬ МИШІ
Low|НИЗЬКА
Medium|СЕРЕДНЯ
High|ВИСОКА
Advanced settings|РОЗШИРЕНІ НАЛАШТУВАННЯ
Save|ЗБЕРЕГТИ
Settings saved|НАЛАШТУВАННЯ ЗБЕРЕЖЕНО
Movement|РУХ
Move|РУХ
Jump|СТРИБОК
Sprint|БІГ
Fire|СТРІЛЬБА
Aim|ПРИЦІЛ
Reload|ПЕРЕЗАРЯДИТИ
Equipment|СПОРЯДЖЕННЯ
Build (blocks)|БУДІВНИЦТВО
Quick grenade|ШВИДКИЙ КИДОК ГРАНАТИ
Crouch|ПРИСІСТИ
Chat|ЧАТ
Scoreboard|ТАБЛИЦЯ ГРАВЦІВ
Pause|ПАУЗА
Current keyboard controls.|ПОТОЧНІ КЛАВІШІ КЕРУВАННЯ.
Fire / Build|СТРІЛЬБА / БУДІВНИЦТВО
Blocks|БЛОКИ
Shovel|ЛОПАТА
Primary|ОСНОВНА ЗБРОЯ
Pistol|ПІСТОЛЕТ
Medkit|АПТЕЧКА
Knife|НІЖ
Throw grenade|КИНУТИ ГРАНАТУ
Chat / Team|ЧАТ / КОМАНДА
Grenade|ГРАНАТА
Sidearm|ДОДАТКОВА ЗБРОЯ
Local matches|ЛОКАЛЬНІ БОЇ
Match history|ІСТОРІЯ БОЇВ
Matches|БОЇ
Wins|ПЕРЕМОГИ
Kills|УБИВСТВА
Deaths|СМЕРТІ
Project|ПРОЄКТ
Template|ШАБЛОН
Open|ВІДКРИТИ
Materials|МАТЕРІАЛИ
Brush|ПЕНЗЕЛЬ
↶ Cancel|↶ СКАСУВАТИ
↷ Redo|↷ ПОВТОРИТИ
Undo|СКАСУВАТИ
Redo|ПОВТОРИТИ
Empty|ПОРОЖНЬО
Ground|ЗЕМЛЯ
Brick|ЦЕГЛА
Roof|ДАХ
Stone|КАМІНЬ
Wood|ДЕРЕВО
Metal|МЕТАЛ
Concrete|БЕТОН
Blue|СИНІ
Red|ЧЕРВОНІ
Green|ЗЕЛЕНІ
Yellow|ЖОВТІ
Foliage|ЛИСТЯ
Container|КОНТЕЙНЕР
Steel|СТАЛЬ
Sandstone|ПІСКОВИК
Choose your team|ВИБЕРІТЬ КОМАНДУ
Choose your class|ВИБЕРІТЬ КЛАС
Choose your weapon|ВИБЕРІТЬ ЗБРОЮ
01 TEAM|01 КОМАНДА
02 CLASS|02 КЛАС
03 WEAPON|03 ЗБРОЯ
Auto assign|АВТОВИБІР
Balanced teams|ЗБАЛАНСОВАНІ КОМАНДИ
Assault|ШТУРМОВИК
Recon|СНАЙПЕР
Medic|МЕДИК
Engineer|ІНЖЕНЕР
Support|ПІДТРИМКА
Finish|КАМУФЛЯЖ
Primary finish|КАМУФЛЯЖ ОСНОВНОЇ
Sidearm finish|КАМУФЛЯЖ ПІСТОЛЕТА
Back|НАЗАД
Exit match|ВИЙТИ З БОЮ
Deploy  ▸|У БІЙ  ▸
Deploy|У БІЙ
Select your loadout before entering the fight|ВИБЕРІТЬ СПОРЯДЖЕННЯ ПЕРЕД БОЄМ
Waiting for host…|ОЧІКУВАННЯ ХОСТА…
No response. Try again.|НЕМАЄ ВІДПОВІДІ. СПРОБУЙТЕ ЗНОВУ.
Loading…|ЗАВАНТАЖЕННЯ…
Preparing assets|ПІДГОТОВКА РЕСУРСІВ
Loading textures and maps|ЗАВАНТАЖЕННЯ ТЕКСТУР І КАРТ
Preparing models|ПІДГОТОВКА МОДЕЛЕЙ
Ready|ГОТОВО
Some assets unavailable|ДЕЯКІ РЕСУРСИ НЕДОСТУПНІ
Preparing battle|ПІДГОТОВКА БОЮ
Building geometry and lighting|ПОБУДОВА ГЕОМЕТРІЇ ТА ОСВІТЛЕННЯ
Preparing sounds and equipment|ПІДГОТОВКА ЗВУКІВ І СПОРЯДЖЕННЯ
First frame and textures|ПЕРШИЙ КАДР І ТЕКСТУРИ
Map ready|КАРТА ГОТОВА
Ready to deploy|ГОТОВО ДО БОЮ
Resume|ПРОДОВЖИТИ
Players / controls|ГРАВЦІ / КЕРУВАННЯ
Main menu|ГОЛОВНЕ МЕНЮ
Health|ЗДОРОВ'Я
Armor|БРОНЯ
R: RELOAD|R: ПЕРЕЗАРЯДИТИ
LMB: BUILD|ЛКМ: БУДУВАТИ
Headshot|ВЛУЧАННЯ В ГОЛОВУ
All|УСІ
Team|КОМАНДА
Send|НАДІСЛАТИ
Message…|ПОВІДОМЛЕННЯ…
Cancel|СКАСУВАТИ
Close|ЗАКРИТИ
Edit nickname|РЕДАГУВАТИ НІКНЕЙМ
Enter a nickname.|ВВЕДІТЬ НІКНЕЙМ.
Join|ПРИЄДНАТИСЯ
Copy|КОПІЮВАТИ
Copy code|КОПІЮВАТИ КОД
Copied|СКОПІЙОВАНО
Network connection|МЕРЕЖЕВЕ З'ЄДНАННЯ
Hosted relay URL (optional)|АДРЕСА РЕТРАНСЛЯТОРА (НЕОБОВ'ЯЗКОВО)
Save & connect|ЗБЕРЕГТИ ТА ПІДКЛЮЧИТИ
Connection lost|З'ЄДНАННЯ ВТРАЧЕНО
Back to list|НАЗАД ДО СПИСКУ
Online, disconnected|ОНЛАЙН, ВІДКЛЮЧЕНО
Ready to connect|ГОТОВО ДО ПІДКЛЮЧЕННЯ
Connecting to online service…|ПІДКЛЮЧЕННЯ ДО ОНЛАЙН-СЕРВІСУ…
Internet servers require a working network connection. Local browser servers are labelled separately.|ІНТЕРНЕТ-СЕРВЕРИ ПОТРЕБУЮТЬ МЕРЕЖЕВОГО З'ЄДНАННЯ. ЛОКАЛЬНІ СЕРВЕРИ БРАУЗЕРА ПОЗНАЧЕНО ОКРЕМО.
Public|ПУБЛІЧНА
Create|СТВОРИТИ
Server name|НАЗВА СЕРВЕРА
Access|ДОСТУП
Internet, public|ІНТЕРНЕТ, ПУБЛІЧНА
This browser, test in 2 tabs|ЦЕЙ БРАУЗЕР, ТЕСТ У ДВОХ ВКЛАДКАХ
No matches yet.|БОЇВ ЩЕ НЕМАЄ.
Adaptive resolution|АДАПТИВНА РОЗДІЛЬНІСТЬ
Automatic resolution|АВТОМАТИЧНА РОЗДІЛЬНІСТЬ
Show FPS|ПОКАЗУВАТИ FPS
Crosshair color|КОЛІР ПРИЦІЛУ
Sprint peripheral blur|РОЗМИТТЯ КРАЇВ ПІД ЧАС БІГУ
For slower GPUs: use low graphics + adaptive resolution.|ДЛЯ СЛАБКИХ ВІДЕОКАРТ: НИЗЬКА ЯКІСТЬ ТА АДАПТИВНА РОЗДІЛЬНІСТЬ.
Renderer: Canvas 2D / CPU|РЕНДЕРЕР: CANVAS 2D / CPU
Mode / map|РЕЖИМ / КАРТА
Online|ОНЛАЙН
Local match|ЛОКАЛЬНИЙ БІЙ
This browser|ЦЕЙ БРАУЗЕР
Public server|ПУБЛІЧНИЙ СЕРВЕР
LMB paint, RMB erase, protected spawn and bedrock cannot be edited.|ЛКМ — МАЛЮВАТИ, ПКМ — СТИРАТИ. ТОЧКИ ПОЯВИ ТА ЗАХИЩЕНЕ ДНО НЕЗМІННІ.
LMB place, RMB erase, middle / Alt-drag orbit, wheel zoom, WASD pan, Space/C height. Select a material.|ЛКМ — БУДУВАТИ, ПКМ — СТИРАТИ, СЕРЕДНЯ / ALT — ОБЕРТАТИ, КОЛЕСО — МАСШТАБ, WASD — РУХ, SPACE/C — ВИСОТА. ВИБЕРІТЬ МАТЕРІАЛ.
LMB place, RMB erase, LOCK MOUSE or middle-drag look, WASD fly, Space/C height, Shift fast, arrows look.|ЛКМ — БУДУВАТИ, ПКМ — СТИРАТИ, ЗАХОПЛЕННЯ МИШІ — ОГЛЯД, WASD — ПОЛІТ, SPACE/C — ВИСОТА, SHIFT — ШВИДШЕ.
Standard|СТАНДАРТ
Desert|ПУСТЕЛЬНИЙ
Woodland|ЛІСОВИЙ
Arctic|ЗИМОВИЙ
Urban|МІСЬКИЙ
Industrial|ІНДУСТРІАЛЬНИЙ
Loading error|ПОМИЛКА ЗАВАНТАЖЕННЯ
Host is not responding. Try joining again.|ХОСТ НЕ ВІДПОВІДАЄ. СПРОБУЙТЕ ПРИЄДНАТИСЯ ЗНОВУ.
`;
  const extra = `MATCH NAME|НАЗВА БОЮ
Arena|АРЕНА
Internet / local|ІНТЕРНЕТ / ЛОКАЛЬНА
In game|У ГРІ
Completed|ЗАВЕРШЕНО
No visible public servers|НЕМАЄ ВИДИМИХ ПУБЛІЧНИХ СЕРВЕРІВ
Checking live player servers…|ПЕРЕВІРКА АКТИВНИХ СЕРВЕРІВ…
Connecting to internet…|ПІДКЛЮЧЕННЯ ДО ІНТЕРНЕТУ…
Connection failed|ПОМИЛКА ПІДКЛЮЧЕННЯ
Refresh servers|ОНОВИТИ СЕРВЕРИ
Host left the game|ХОСТ ВИЙШОВ ІЗ ГРИ
Primary camouflage|КАМУФЛЯЖ ОСНОВНОЇ ЗБРОЇ
Sidearm camouflage|КАМУФЛЯЖ ПІСТОЛЕТА
Knife, shovel, blocks, 2 grenades|НІЖ, ЛОПАТА, БЛОКИ, 2 ГРАНАТИ
Active matches|АКТИВНІ БОЇ
WebSocket relay connected|WEBSOCKET ПІДКЛЮЧЕНО
WebRTC signaling only, peer connectivity unverified|СИГНАЛІНГ WEBRTC, ЗВ'ЯЗОК НЕ ПЕРЕВІРЕНО
Disconnected|ВІДКЛЮЧЕНО
Blank terrain, spawn areas protected|ПОРОЖНЯ КАРТА, ТОЧКИ ПОЯВИ ЗАХИЩЕНІ
Protected cell or invalid material|ЗАХИЩЕНИЙ БЛОК АБО НЕПРАВИЛЬНИЙ МАТЕРІАЛ
No block in reach|НЕМАЄ БЛОКІВ У РАДІУСІ ДІЇ
Match ready|БІЙ ГОТОВИЙ
How to play|ЯК ГРАТИ`;
  const freshBattleInterface = `Match details|ДЕТАЛІ БОЮ
No match selected|БІЙ НЕ ВИБРАНО
Select a server or create one.|ВИБЕРІТЬ АБО СТВОРІТЬ СЕРВЕР.
Loading game|ЗАВАНТАЖЕННЯ ГРИ
Assets|РЕСУРСИ
Models|МОДЕЛІ
Ready|ГОТОВО
Match loading|ЗАВАНТАЖЕННЯ БОЮ
Controls reminder|ПІДКАЗКИ КЕРУВАННЯ
Current loadout|ПОТОЧНЕ СПОРЯДЖЕННЯ
Server error|ПОМИЛКА СЕРВЕРА
Server created|СЕРВЕР СТВОРЕНО
Server players|ГРАВЦІ СЕРВЕРА
Join server|ПІДКЛЮЧИТИСЯ ДО СЕРВЕРА
Refresh servers|ОНОВИТИ СЕРВЕРИ
Server name|НАЗВА СЕРВЕРА
Server full or already connected|СЕРВЕР ЗАПОВНЕНИЙ АБО ВИ ВЖЕ ПІДКЛЮЧЕНІ
Server unavailable or full|СЕРВЕР НЕДОСТУПНИЙ АБО ЗАПОВНЕНИЙ
Live servers updated|СПИСОК СЕРВЕРІВ ОНОВЛЕНО
Connect to multiplayer first|СПОЧАТКУ ПІДКЛЮЧІТЬСЯ ДО МЕРЕЖІ
No matching server in this browser|СЕРВЕР У ЦЬОМУ БРАУЗЕРІ НЕ ЗНАЙДЕНО
Public server|ПУБЛІЧНИЙ СЕРВЕР
Server closed. Reconnect from the server list.|СЕРВЕР ЗАКРИТО. ПІДКЛЮЧІТЬСЯ ПОВТОРНО ЗІ СПИСКУ СЕРВЕРІВ.
`;
  const extraInfection = `DEPLOY|РОЗПОЧАТИ
Ready to deploy|ГОТОВО ДО БОЮ
Loading error|ПОМИЛКА ЗАВАНТАЖЕННЯ
Failed to prepare map. Confirm both players use the same game version.|НЕ ВДАЛОСЯ ПІДГОТУВАТИ КАРТУ. ПЕРЕКОНАЙТЕСЯ, ЩО ОБИДВА ГРАВЦІ ВИКОРИСТОВУЮТЬ ОДНАКОВУ ВЕРСІЮ ГРИ.
Main menu|ГОЛОВНЕ МЕНЮ
Reload game|ПЕРЕЗАВАНТАЖИТИ ГРУ
Waiting for team assignment…|ОЧІКУВАННЯ ПРИЗНАЧЕННЯ КОМАНДИ…
No response. Try selecting again.|НЕМАЄ ВІДПОВІДІ. СПРОБУЙТЕ ВИБРАТИ ЩЕ РАЗ.
LMB: USE|ЛКМ: ВИКОРИСТАТИ
LMB: THROW|ЛКМ: КИНУТИ
LMB: BUILD|ЛКМ: БУДУВАТИ
LMB: HEAL|ЛКМ: ЛІКУВАТИСЯ
LMB: ATTACK / BREAK|ЛКМ: АТАКУВАТИ / ЛАМАТИ
LMB: DIG / ATTACK|ЛКМ: КОПАТИ / АТАКУВАТИ
R: RELOAD|R: ПЕРЕЗАРЯДИТИ
BUILD SYSTEM|БУДІВНИЦТВО
KNIFE|НІЖ
SHOVEL|ЛОПАТА
MEDKIT|АПТЕЧКА
Enter — global chat, T — team chat.|ENTER — ЗАГАЛЬНИЙ ЧАТ, T — КОМАНДНИЙ ЧАТ.`;
  const dict = new Map(
    (freshBattleInterface + '\n' + pairs + '\n' + extra + '\n' + extraInfection).split('\n').map((s) => {
      const [a, b] = s.split('|');
      return [a.toLowerCase(), b];
    })
  );
  function tr(s) {
    let t = s.trim(),
      v = dict.get(t.toLowerCase());
    if (v) {
      return s.replace(t, v);
    }
    let n = t.match(/^(\d+) operators$/i);
    if (n) return n[1] + ' ГРАВЦІВ';
    n = t.match(/^(\d+) weapons, (\d+) armor$/i);
    if (n) return n[1] + ' ВИДІВ ЗБРОЇ, ' + n[2] + ' БРОНІ';
    n = t.match(/^(\d+) rounds, (\d+) RPM$/i);
    if (n) return n[1] + ' набоїв, ' + n[2] + ' ПОСТР./ХВ';
    n = t.match(/^(\d+) players confirmed, (\d+) active matches$/i);
    if (n) return n[1] + ' гравців, ' + n[2] + ' АКТИВНИХ БОЇВ';
    if (/^\d+ min(?:, Standard)?$/i.test(t)) return t.replace(/min/i, 'ХВ').replace(/Standard/i, 'СТАНДАРТ');
    if (/^\d+ active$/i.test(t)) return s.replace(/active/i, 'АКТИВНИХ');
    if (/, FREE$/i.test(t)) return tr(t.replace(/, FREE$/i, '')) + ', БЕЗКОШТОВНО';
    if (/, \d+ rounds$/i.test(t)) return s.replace(/rounds/i, 'НАБОЇВ');
    if (/^Server error:/i.test(t)) return s.replace(/^Server error:/i, 'ПОМИЛКА СЕРВЕРА:');
    if (/^Connection failed:/i.test(t)) return s.replace(/^Connection failed:/i, 'ПОМИЛКА ПІДКЛЮЧЕННЯ:');
    if (/^Renderer: WebGPU/i.test(t)) return s.replace(/^Renderer:/i, 'РЕНДЕРЕР:');
    if (/^LIVE ARENA/i.test(t)) return s.replace(/^LIVE ARENA/i, 'АРЕНА');
    return s;
  }
  // Єдиний активний словник; запитуємо тільки вибрану мову.
  let activeLanguageDictionary = null,
    languageRequestGeneration = 0;
  const foldTranslationKey = (s) => s.toLocaleLowerCase('en');
  function translateInterfaceText(s) {
    if (typeof s !== 'string' || !s.trim()) return s;
    if (gameLanguage === 'en') return s;
    // Український пакет теж використовує спільний шлях перекладу; старі динамічні фрази залишаються резервом.
    if (!activeLanguageDictionary || activeLanguageDictionary.locale !== gameLanguage) return gameLanguage === 'uk' ? tr(s) : s;
    // Нові короткі підписи без фінальних крапок використовують наявні переклади.
    const t = s.trim(),
      key = foldTranslationKey(t),
      messages = activeLanguageDictionary.messages;
    const v =
      messages[key] ??
      messages[key + ' '] ??
      messages[key + '.'] ??
      messages[key + '…'] ??
      messages[key + '...'];
    if (typeof v === 'string') {
      const preserveEllipsis = ['loading resources...', 'preparing for battle...', 'press a key...', 'press a mouse button...'].includes(key);
      const label = preserveEllipsis
        ? v.trimEnd()
        : /[A-Za-zА-Яа-яІіЇїЄє]/.test(v)
          ? v.trimEnd().replace(/(?:…|\.{1,3})$/, '')
          : v.trimEnd();
      return s.replace(t, label);
    }
    // Локалізуємо складені підписи магазину без зміни показаних сум.
    const localizedMessages = activeLanguageDictionary.messages,
      lookup = (k) => localizedMessages[k] ?? k;
    const literal = localizedMessages[foldTranslationKey(s)];
    if (s !== t && typeof literal === 'string' && foldTranslationKey(s).startsWith(' ')) return literal;
    const coinPriceMatch = t.match(/^(save for )?([\d.,\u00a0\u202f ]+[km]?)( coins| \/ pc)$/i);
    if (coinPriceMatch)
      return s.replace(
        t,
        (coinPriceMatch[1] ? lookup('save for ') : '') + coinPriceMatch[2] + lookup(foldTranslationKey(coinPriceMatch[3]))
      );
    // Сповіщення підбирання постачання додають значення безпосередньо після плюса.
    const supplyAmountMatch = t.match(/^(ammo \+|health \+)(\d+(?:[.,]\d+)?)$/i);
    if (supplyAmountMatch && localizedMessages[foldTranslationKey(supplyAmountMatch[1])])
      return s.replace(t, localizedMessages[foldTranslationKey(supplyAmountMatch[1])] + supplyAmountMatch[2]);
    // Прогрес завантаження має числовий суфікс; перекладаємо підпис без зміни чисел.
    const progressLabelMatch = t.match(/^(.+?) — (\d+\/\d+)( — .+)?$/);
    if (progressLabelMatch && localizedMessages[foldTranslationKey(progressLabelMatch[1])])
      return s.replace(t, localizedMessages[foldTranslationKey(progressLabelMatch[1])] + ' — ' + progressLabelMatch[2] + (progressLabelMatch[3] || ''));
    // Перекладаємо підпис динамічного лічильника, не його фактичне значення.
    const counted = t.match(/^(.+?) \((\d+)\)$/);
    if (counted && typeof localizedMessages[foldTranslationKey(counted[1])] === 'string')
      return s.replace(t, localizedMessages[foldTranslationKey(counted[1])] + ' (' + counted[2] + ')');
    const layerLabelMatch = t.match(/^layer (\d+)$/i);
    if (layerLabelMatch && localizedMessages.layer) return s.replace(t, localizedMessages.layer + ' ' + layerLabelMatch[1]);
    const startCountdownMatch = t.match(/^start in (\d+)$/i);
    if (startCountdownMatch)
      return s.replace(t, (localizedMessages['start in '] ?? 'START IN ') + startCountdownMatch[1]);
    const secondsLabelMatch = t.match(/^(\d+(?:[.,]\d+)?)\s?s$/i);
    if (secondsLabelMatch && localizedMessages[' s']) return s.replace(t, secondsLabelMatch[1] + localizedMessages[' s'].trim());
    const shortage = t.match(/^not enough coins \(missing: ([\d.,\u00a0\u202f ]+)\)$/i);
    if (shortage)
      return s.replace(t, lookup('not enough coins') + lookup(' (missing: ') + shortage[1] + ')');
    // Динамічні підписи та числові значення перекладаються без зміни введених даних.
    for (const [prefix, label] of activeLanguageDictionary.prefixes) {
      if (foldTranslationKey(t).startsWith(prefix) && t.length > prefix.length)
        return s.replace(t, label + t.slice(prefix.length));
    }
    const numbered = t.match(/^(match|level|wave) (\d+(?::\d+)?)$/i);
    if (numbered) {
      const word = activeLanguageDictionary.messages[foldTranslationKey(numbered[1])];
      if (word) return s.replace(t, word + ' ' + numbered[2]);
    }
    const numeric = t.match(/^(\d+) (players?|kills?|deaths?|blocks?|waves?|seconds?|minutes?)$/i);
    if (numeric) {
      const word = activeLanguageDictionary.messages[foldTranslationKey(numeric[2])];
      if (word) return s.replace(t, numeric[1] + ' ' + word);
    }
    return gameLanguage === 'uk' ? tr(s) : s;
  }
  // Скасування застарілого запиту не дозволяє зміні мови перезаписати новіший вибір.
  async function applyChosenLanguage(code, initial = false) {
    if (!gameLanguages.some(([id]) => id === code)) code = 'en';
    const request = ++languageRequestGeneration,
      select = $('languageSelect');
    let pack = null;
    if (code !== 'en') {
      try {
        pack = await loadLocaleDictionary(code);
        if (pack.locale !== code || !pack.messages || typeof pack.messages !== 'object')
          throw Error('Invalid language pack');
        pack.prefixes = Object.entries(pack.messages)
          .filter(([key]) => key.endsWith(':') || key.endsWith(' ') || key.endsWith('#'))
          .map(([key, value]) => [key, value])
          .sort((a, b) => b[0].length - a[0].length);
      } catch (error) {
        if (request !== languageRequestGeneration) return false;
        console.warn('Language pack unavailable:', code, error);
        if (code === 'uk') {
          pack = null;
        } else if (initial) code = 'en';
        else {
          select.value = gameLanguage;
          document.dispatchEvent(new Event('game-language-changed'));
          return false;
        }
      }
    }
    if (request !== languageRequestGeneration) return false;
    activeLanguageDictionary = pack;
    setGameLanguage(code);
    select.value = code;
    refreshLanguage();
    document.dispatchEvent(new Event('game-language-changed'));
    return true;
  }
  const original = new WeakMap(),
    attrs = new WeakMap();
  // Не перекладаємо довільний текст гравців, імена, чат, введені значення й юридичні оригінали.
  const roots =
    '#menu,#mainMenu,#modal,#teamUI,#bootScreen,#hud,#accountGate,#sideTacticalHud,#matchPanel,#deadPanel,#gameQuestion,#weaponStudioLayer,#fatal,.accAppealBackdrop';
  const skip =
    'script,style,textarea,input,#nameText,.playerNameButton,#profileAccount,#lobbyName,#chatLog,#feed,.server-row strong,#nickname,#nameInput,#workName,#edTitle,#languageSelect,#legalPanel,.scorePlayerIdentity,.leaderboardNickname,.resultPlayerIdentity,.watchName,.combatCardPlayerName,.playerAvatar,.matchChatIdentity,.chatline,.notificationBody,.notificationTitle,.notificationReaderBody,.accAppealMessage,.profileNickname,.topClanRow.hasClan .topClanName,.clanUserName,.clanUserTag,.clanDescription,[data-preserve-case],[contenteditable=true],[data-no-translate]';
  function canTranslateAttrs(e) {
    return (
      e.matches('input,textarea') && !e.matches('[data-no-translate]') && !e.parentElement?.closest(skip)
    );
  }
  function translateNode(n) {
    if (n.nodeType === 3) {
      const p = n.parentElement;
      if (!p || p.closest(skip) || !p.closest(roots)) return;
      let saved = original.get(n),
        current = n.nodeValue;
      if (!saved || current !== saved.out) saved = { src: current, out: current };
      let out = translateInterfaceText(saved.src);
      original.set(n, { src: saved.src, out });
      if (current !== out) n.nodeValue = out;
      return;
    }
    if (n.nodeType !== 1 || !n.closest(roots)) return;
    // Значення полів і текст гравців не змінюються; локалізуємо лише атрибути UI.
    if (n.closest(skip) && !canTranslateAttrs(n)) return;
    const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) translateNode(t);
    for (const e of [n, ...n.querySelectorAll('[placeholder],[title],[aria-label],[aria-description]')]) {
      if (e.closest(skip) && !canTranslateAttrs(e)) continue;
      const m = attrs.get(e) || {};
      for (const k of ['placeholder', 'title', 'aria-label', 'aria-description'])
        if (e.hasAttribute(k)) {
          let cur = e.getAttribute(k),
            saved = m[k];
          if (!saved || cur !== saved.out) saved = { src: cur, out: cur };
          const out = translateInterfaceText(saved.src);
          m[k] = { src: saved.src, out };
          if (cur !== out) e.setAttribute(k, out);
        }
      attrs.set(e, m);
    }
  }
  // Переклад статичного HTML та нового DOM без перезапуску або зміни даних матчу.
  function refreshLanguage() {
    document.querySelectorAll(roots).forEach((n) => {
      if (!n.parentElement?.closest(roots)) translateNode(n);
    });
  }
  window.translateUiText = translateInterfaceText;
  window.selectGameLanguage = applyChosenLanguage;
  $('languageSelect').value = gameLanguage;
  $('languageSelect').onchange = (e) => applyChosenLanguage(e.target.value);
  const observer = new MutationObserver((records) => {
    if (gameLanguage === 'en') return;
    for (const r of records) {
      if (r.type === 'characterData' || r.type === 'attributes') translateNode(r.target);
      else for (const n of r.addedNodes) translateNode(n);
    }
  });
  // Спостерігаємо за кореневими панелями, не за кожним окремим елементом.
  const observedTranslationRoots = new WeakSet();
  function registerRoots(n) {
    if (n.nodeType !== 1) return;
    for (const r of [...(n.matches(roots) ? [n] : []), ...n.querySelectorAll(roots)]) {
      if (observedTranslationRoots.has(r) || r.parentElement?.closest(roots)) continue;
      observedTranslationRoots.add(r);
      observer.observe(r, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['placeholder', 'title', 'aria-label', 'aria-description']
      });
      if (gameLanguage !== 'en') translateNode(r);
    }
  }
  window.deactivateStartupTranslations?.();
  registerRoots(document.body);
  const discover = new MutationObserver((records) => {
    for (const r of records) {
      if (r.target.nodeType === 1 && r.target.closest(roots)) continue;
      for (const n of r.addedNodes) registerRoots(n);
    }
  });
  discover.observe(document.body, { subtree: true, childList: true });
  applyChosenLanguage(gameLanguage, true);
})();

// Єдине правило вибору мови для чату, стрічки бою та повідомлень світу.
function localizedGameText(en, uk) {
  return gameLanguage === 'uk' ? uk : (window.translateUiText?.(en) ?? en);
}
