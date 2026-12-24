// Реальний стан підготовки: активна операція і частка завершених робіт,
// Без фіктивної ротації: таймер лише обмежує частоту зміни видимого тексту.
'use strict';
(() => {
  const phrases = Object.freeze({
    engine: ["PREPARING THE GAME ENGINE...", "ПІДГОТОВКА ІГРОВОГО РУШІЯ..."],
    worldModules: ["PREPARING THE GAME WORLD...", "ПІДГОТОВКА ІГРОВОГО СВІТУ..."],
    graphicsModules: ["PREPARING THE GRAPHICS SYSTEM...", "ПІДГОТОВКА ГРАФІЧНОЇ СИСТЕМИ..."],
    playerModules: ["PREPARING PLAYER CONTROLS...", "ПІДГОТОВКА КЕРУВАННЯ ГРАВЦЕМ..."],
    networkModules: ["PREPARING MULTIPLAYER SYSTEMS...", "ПІДГОТОВКА МЕРЕЖЕВОЇ ГРИ..."],
    audioModules: ["PREPARING THE SOUND SYSTEM...", "ПІДГОТОВКА ЗВУКОВОЇ СИСТЕМИ..."],
    combatModules: ["PREPARING COMBAT MECHANICS...", "ПІДГОТОВКА БОЙОВИХ МЕХАНІК..."],
    interfaceModules: ["PREPARING THE BATTLE INTERFACE...", "ПІДГОТОВКА ІНТЕРФЕЙСУ БОЮ..."],
    shopModules: ["PREPARING THE SHOP...", "ПІДГОТОВКА МАГАЗИНУ..."],
    profileModules: ["PREPARING PLAYER PROFILES...", "ПІДГОТОВКА ПРОФІЛІВ ГРАВЦІВ..."],
    menu: ["PREPARING THE MAIN MENU...", "ПІДГОТОВКА ГОЛОВНОГО МЕНЮ..."],
    weapons: ["CLEANING OUR WEAPONS...", "ПІДГОТОВКА ЗБРОЇ..."],
    gear: ["CHECKING OUR EQUIPMENT...", "ПЕРЕВІРКА СПОРЯДЖЕННЯ..."],
    characters: ["EQUIPPING OUR FIGHTERS...", "ПІДГОТОВКА БІЙЦІВ..."],
    animations: ["PREPARING CHARACTER ANIMATIONS...", "ПІДГОТОВКА АНІМАЦІЙ БІЙЦІВ..."],
    textures: ["PAINTING THE WORLD...", "ПІДГОТОВКА ТЕКСТУР СВІТУ..."],
    images: ["PREPARING MENU ARTWORK...", "ПІДГОТОВКА ЗОБРАЖЕНЬ МЕНЮ..."],
    data: ["SYNCHRONIZING GAME DATA...", "СИНХРОНІЗАЦІЯ ІГРОВИХ ДАНИХ..."],
    fonts: ["PREPARING FONTS...", "ПІДГОТОВКА ШРИФТІВ..."],
    portraits: ["PREPARING CHARACTER PORTRAITS...", "ПІДГОТОВКА ПОРТРЕТІВ БІЙЦІВ..."],
    items: ["PREPARING EQUIPMENT PREVIEWS...", "ПІДГОТОВКА ЗОБРАЖЕНЬ СПОРЯДЖЕННЯ..."],
    map: ["PREPARING THE BATTLEFIELD...", "ПІДГОТОВКА ПОЛЯ БОЮ..."],
    sound: ["PREPARING BATTLE SOUNDS...", "ПІДГОТОВКА ЗВУКІВ БОЮ..."],
    battle: ["PREPARING BATTLE RESOURCES...", "ПІДГОТОВКА РЕСУРСІВ БОЮ..."],
    deploy: ["PREPARING DEPLOYMENT...", "ПІДГОТОВКА ДО ВИСАДКИ..."],
    final: ["FINISHING PREPARATIONS...", "ЗАВЕРШЕННЯ ПІДГОТОВКИ..."]
  });
  // Спільний обмежувач для запуску й бою. Короткі проміжні етапи не
  // накопичуються в черзі: при оновленні показується лише поточна робота.
  const MIN_VISIBLE_MS = 2500, MIN_REPEAT_MS = 8000;
  let stage = 'engine', displayedStage = null, displayedLang = '';
  let shownTime = -Infinity, timer = null, localeRevision = 0, active = true;
  const shownAt = new Map();
  const node = () => document.getElementById('bootText');
  const locale = () => document.documentElement.lang || 'en';
  function canPaint() {
    const boot = document.getElementById('bootScreen');
    return active && !window.startupError && !!node() && (!boot ||
      (!boot.hidden && !boot.classList.contains('bootFading') &&
        (boot.dataset.phase === 'loading' || boot.dataset.phase === 'intro')));
  }
  function cancelTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }
  function paint(text, animate = true) {
    const root = node();
    if (!canPaint()) return;
    root.hidden = false;
    if (root.textContent === text) return;
    if (!animate && root.firstElementChild) {
      // Уточнення перекладу не запускає другу анімацію цього ж статусу.
      root.firstElementChild.textContent = text;
      return;
    }
    const span = document.createElement('span');
    span.className = animate ? 'loadingStageEntering' : '';
    span.textContent = text;
    root.replaceChildren(span);
  }
  function render(next, lang, animate) {
    displayedLang = lang;
    const ticket = ++localeRevision;
    const [en, uk] = phrases[next];
    const english = en.replace(/\bOUR\b/g, 'THE');
    if (lang === 'uk' || lang === 'en') paint(lang === 'uk' ? uk : english, animate);
    else {
      paint(window.translateUiText?.(en) || english, animate);
      if (typeof loadLocaleDictionary === 'function') loadLocaleDictionary(lang).then(pack => {
        if (ticket === localeRevision && displayedStage === next && locale() === lang)
          paint(pack.messages[en.toLowerCase()] || english, false);
      }).catch(() => {});
    }
  }
  function flush() {
    cancelTimer();
    if (!canPaint()) return;
    const lang = locale();
    if (displayedStage === stage) {
      if (displayedLang !== lang || node().hidden) render(stage, lang, false);
      return;
    }
    // Якщо етап повторився, не прокручуємо A → B → A через кілька секунд.
    // На таймері немає захопленої старої фази: flush завжди бере новітню.
    const now = performance.now();
    const nextAt = Math.max(shownTime + MIN_VISIBLE_MS,
      (shownAt.get(stage) ?? -Infinity) + MIN_REPEAT_MS);
    if (now < nextAt) {
      timer = setTimeout(flush, Math.ceil(nextAt - now));
      return;
    }
    displayedStage = stage;
    shownTime = now;
    shownAt.set(stage, now);
    render(stage, lang, true);
  }
  function setStage(next) {
    if (!Object.hasOwn(phrases, next) || window.startupError) return;
    stage = next;
    flush();
  }
  function begin(next = 'engine') {
    cancelTimer();
    ++localeRevision;
    active = true;
    displayedStage = null;
    displayedLang = '';
    shownTime = -Infinity;
    shownAt.clear();
    setStage(next);
  }
  function end() {
    active = false;
    cancelTimer();
    ++localeRevision;
  }
  // Фаза відповідає реальній групі модулів, які одночасно завантажуються.
  // Вибираємо найчисельнішу категорію поточної четвірки; на рівності —
  // першу в порядку залежностей. Повтори не запускають анімацію знову.
  function moduleStage(path) {
    let p = String(path).split('?')[0];
    if (p.startsWith('game/')) p=p.slice(5);
    const relocatedEngineStages = {"sounds/recorded-foley-manifest.js":"engine/audio/recorded-foley-manifest.js","sounds/mortar-incoming-sounds.js":"engine/audio/mortar-incoming-sounds.js","sounds/combat-fallback-samples.js":"engine/audio/combat-fallback-samples.js","eventsheets/shared/interface/game-language.js":"engine/ui/game-language.js","eventsheets/shared/interface/localization.js":"engine/ui/localization.js","eventsheets/shared/interface/icons.js":"engine/ui/icons.js","eventsheets/shared/interface/loading-state.js":"engine/ui/loading-state.js","eventsheets/startup/browser-shell.js":"engine/core/startup/browser-shell.js"};
    p=relocatedEngineStages[p]||p;
    if (p.startsWith('object-types/')) p=p.replace('object-types/','eventsheets/battle/');
    if (p.startsWith('families/')) p=p.replace('families/','eventsheets/families/');
    if (/^eventsheets\/shared\/(blocks|characters|equipment|players|weapons)\//.test(p)) p=p.replace('eventsheets/shared/','eventsheets/families/');
    // Keep loading labels tied to source categories after the Event Sheet migration.
    if (p.startsWith('eventsheets/families/')) p = p.replace('eventsheets/families/', 'families/');
    else if (/^eventsheets\/(main-menu|authorization|weapon-studio|results|loading|maintenance)\//.test(p))
      p = p.replace('eventsheets/', 'layouts/');
    else if (/^eventsheets\/battle\/(hud|deployment|loading)\//.test(p))
      p = p.replace('eventsheets/', 'layouts/');
    else if (/^eventsheets\/battle\/(characters|weapons|blocks|equipment|world|effects|projectiles)\//.test(p))
      p = p.replace('eventsheets/battle/', 'objects/');
    else if (p.startsWith('eventsheets/battle/maps/')) p = p.replace('eventsheets/battle/maps/', 'maps/shared/');
    if (/weapon-catalog|weapon-models|weapon-meshes|combat-models|model-assets|model-first-person|viewmodel/.test(p)) return 'weapons';
    if (/class-appearance|model-character|character-rig|soldier-rig|face-skins/.test(p)) return 'characters';
    if (/material-atlas|block-catalog|surface-materials/.test(p)) return 'textures';
    if (/animation(?!\/)/.test(p)) return 'animations';
    if (p.includes('network/')) return 'networkModules';
    if (p.includes('engine/audio/')) return 'audioModules';
    if (p.includes('families/blocks/') || /objects\/(world|blocks)\/|(?:^|\/)maps\//.test(p)) return 'worldModules';
    if (/objects\/players\/behaviors\/(damage|spawn-protection)|families\/characters\/(damage|spawn-protection)/.test(p)) return 'combatModules';
    if (/objects\/players\//.test(p) || /(?:shared-class-abilities|actor-runtime|class-abilities)\.js$/.test(p)) return 'playerModules';
    if (p.endsWith('/character-joint-physics.js')) return 'engine';
    if (p.includes('objects/characters/') || p.includes('families/characters/')) return 'characters';
    if (p.endsWith('/weapon-actions.js')) return 'gear';
    if (p.includes('objects/weapons/') || p.includes('families/weapons/')) return 'weapons';
    if (p.includes('objects/equipment/') || p.includes('families/equipment/')) return 'gear';
    if (p.includes('layouts/main-menu/shop/')) return 'shopModules';
    if (p.includes('layouts/main-menu/profile/')) return 'profileModules';
    if (/layouts\/(main-menu|authorization|weapon-studio)\//.test(p)) return 'menu';
    if (/layouts\/(battle|results)\//.test(p)) return 'interfaceModules';
    if (p.includes('families/projectiles/') || /eventsheets\/|objects\/(bots|effects|projectiles)\//.test(p)) return 'combatModules';
    if (p.includes('engine/rendering/')) return 'graphicsModules';
    if (p.includes('data/player/')) return 'data';
    return 'engine';
  }
  function moduleBatchStage(paths) {
    const counts = new Map();
    for (const path of paths) {
      const key = moduleStage(path);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    let chosen = 'engine', count = 0;
    for (const [key, n] of counts) if (n > count) { chosen = key; count = n; }
    return chosen;
  }
  document.addEventListener('game-language-changed', () => {
    if (displayedStage && canPaint()) render(displayedStage, locale(), false);
    flush();
  });
  // Паралельні операції не послідовні: показуємо першу ще незавершену,
  // а прогрес зростає за завершеними ресурсами, а не за таймером.
  async function track(tasks, from, to, onProgress, current = () => !window.startupError) {
    const pending = new Set(tasks.map((_, i) => i));
    const fractions = tasks.map(() => 0), weights = tasks.map(task => task[2] || 1);
    const total = weights.reduce((a,b) => a+b,0) || 1;
    let failed = false;
    const update = () => {
      if (failed || !current()) return;
      const i = pending.values().next().value;
      if (i !== undefined) setStage(tasks[i][0]);
      onProgress(from + (to - from) * fractions.reduce((sum,f,i) => sum + f*weights[i],0) / total);
    };
    update();
    return Promise.all(tasks.map(([key, task], i) => Promise.resolve().then(() => task(value => {
      if (!pending.has(i) || !Number.isFinite(value)) return;
      const fraction = Math.min(.999,Math.max(fractions[i],value));
      if (fraction !== fractions[i]) { fractions[i] = fraction; update(); }
    })).then(value => {
      pending.delete(i);
      fractions[i] = 1;
      update();
      return value;
    }, error => { failed = true; throw error; })));
  }
  window.loadingStages = Object.freeze({begin, end, setStage, track, phrases, moduleBatchStage,
    get stage() { return stage; }, get displayedStage() { return displayedStage; }});
})();
