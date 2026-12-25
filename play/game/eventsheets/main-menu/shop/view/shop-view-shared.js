// Спільні компоненти магазину, стан, назви, навігація та зображення товарів.

'use strict';

// Спільний стан магазину, локалізовані назви, описи, кнопки та повноекранний режим студії.

const shopViewContext = (() => {

  const tr = (en, uk) => gameText(en, uk);
  const el = (tag, cls = '', txt = '') => {
    const n = document.createElement(tag);
    n.className = cls || 'shop' + tag[0].toUpperCase() + tag.slice(1);
    n.textContent = txt;
    return n;
  };
  const button = (text, fn, cls = '') => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };

  let studioLayer = null,
    studioOpen = false,
    studioOwnsFullscreen = false,
    studioFullscreenPending = false,
    studioShelfCleanup = null;
  const isStudioFullscreen = () =>
    !!(document.fullscreenElement || document.webkitFullscreenElement || window.gameFullscreenActive?.());
  function onStudioFullscreenChange() {
    if (!isStudioFullscreen()) studioOwnsFullscreen = false;
  }
  document.addEventListener('fullscreenchange', onStudioFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onStudioFullscreenChange);
  async function enterStudioFullscreen() {
    if (isStudioFullscreen() || studioFullscreenPending) return;
    const root = document.documentElement,
      enter = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!enter) return;
    studioFullscreenPending = true;
    try {
      await enter.call(root);
      studioOwnsFullscreen = !!(document.fullscreenElement || document.webkitFullscreenElement);
      if (!studioOpen && studioOwnsFullscreen) await exitStudioFullscreen();
    } catch {
    } finally {
      studioFullscreenPending = false;
    }
  }
  async function exitStudioFullscreen() {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    try {
      if (studioOwnsFullscreen && (document.fullscreenElement || document.webkitFullscreenElement) && exit)
        await exit.call(document);
    } catch {
    } finally {
      studioOwnsFullscreen = false;
    }
  }
  function openStudioScreen() {
    if (!studioLayer) {
      studioLayer = document.createElement('section');
      studioLayer.id = 'weaponStudioLayer';
      studioLayer.setAttribute('role', 'region');
      document.body.append(studioLayer);
    }
    studioLayer.hidden = false;
    studioOpen = true;
    const menu = document.getElementById('mainMenu');
    if (menu) menu.inert = true;
    return studioLayer;
  }
  function setStudioShelfCleanup(cleanup) {
    studioShelfCleanup?.();
    studioShelfCleanup = cleanup;
  }
  function closeStudioScreen() {
    setStudioShelfCleanup(null);
    if (typeof weaponStudioView !== 'undefined') weaponStudioView.close();
    studioOpen = false;
    if (studioLayer) {
      studioLayer.hidden = true;
      studioLayer.replaceChildren();
      delete studioLayer.dataset.studioMotionRoute;
    }
    const menu = document.getElementById('mainMenu');
    if (menu) menu.inert = false;
    if (studioOwnsFullscreen) void exitStudioFullscreen();
  }
  const defaults = () => ({
    role: 'all',
    category: 'home',
    sub: 'all',
    skinRole: 'all',
    skinTeam: 0,
    spraySlot: 0,
    supplyInventorySlot: 0,
    weapon: '',
    editorTab: 'finish',
    preview: null
  });
  const state = { store: defaults(), inventory: defaults() };
  let resetSerial = 0;
  const storeItemDescriptions = Object.freeze({
    'primary:kx07': [
      "A DEPENDABLE DESIGN CARRIED INTO THE FIRST FRONTIER BATTLES.",
      "НАДІЙНА КОНСТРУКЦІЯ, З ЯКОЮ ПОЧИНАЛИСЯ ПЕРШІ БОЇ НА ПРИКОРДОННІ."
    ],
    'primary:kx12': [
      "THE EMBER PROJECT WAS DEVELOPED FOR PATROLS IN RUINED INDUSTRIAL DISTRICTS.",
      "ПРОЄКТ EMBER СТВОРИЛИ ДЛЯ ПАТРУЛЮВАННЯ ЗРУЙНОВАНИХ ПРОМИСЛОВИХ КВАРТАЛІВ."
    ],
    'primary:kx18': [
      "BUILT FOR ASSAULT SQUADS MOVING QUICKLY THROUGH NARROW STREETS.",
      "РОЗРОБКА ДЛЯ ШТУРМОВИХ ГРУП, ЯКІ ШВИДКО ПРОСУВАЮТЬСЯ ВУЗЬКИМИ ВУЛИЦЯМИ."
    ],
    'primary:kx24': [
      "TALON EARNED ITS REPUTATION DURING THE DEFENSE OF THE NORTHERN OUTPOSTS.",
      "TALON ЗДОБУЛА РЕПУТАЦІЮ ПІД ЧАС ОБОРОНИ ПІВНІЧНИХ ФОРПОСТІВ."
    ],
    'primary:kx31': [
      "A RUGGED RIFLE NAMED AFTER THE SPARKS OF THE OLD FRONTIER WORKSHOPS.",
      "МІЦНА ГВИНТІВКА, НАЗВАНА НА ЧЕСТЬ ІСКОР СТАРИХ ПРИКОРДОННИХ МАЙСТЕРЕНЬ."
    ],
    'primary:kx42': [
      "BRIM WAS DESIGNED FOR PROLONGED OPERATIONS BEYOND THE FORTIFIED PERIMETER.",
      "BRIM СТВОРИЛИ ДЛЯ ТРИВАЛИХ ОПЕРАЦІЙ ЗА УКРІПЛЕНИМ ПЕРИМЕТРОМ."
    ],
    'primary:kx50': [
      "A REVISED ASSAULT PLATFORM FROM THE CENTRAL ARSENAL.",
      "ОНОВЛЕНА ШТУРМОВА ПЛАТФОРМА З ЦЕНТРАЛЬНОГО АРСЕНАЛУ."
    ],
    'primary:kx66': [
      "A HEAVY-DUTY ASSAULT DESIGN FOR THE MOST DEMANDING FRONT LINES.",
      "ПОСИЛЕНА ШТУРМОВА КОНСТРУКЦІЯ ДЛЯ НАЙСКЛАДНІШИХ ДІЛЯНОК ФРОНТУ."
    ],
    'primary:kx77': [
      "THE LAST PROTOTYPE OF THE KX SERIES, BUILT FOR EXPERIENCED ASSAULT UNITS.",
      "ОСТАННІЙ ПРОТОТИП СЕРІЇ KX, СТВОРЕНИЙ ДЛЯ ДОСВІДЧЕНИХ ШТУРМОВИХ ПІДРОЗДІЛІВ."
    ],
    'primary:vx10': [
      "SLATE WAS ISSUED TO SCOUTS GUARDING THE OUTER WATCHTOWERS.",
      "SLATE ВИДАВАЛИ РОЗВІДНИКАМ, ЯКІ ОХОРОНЯЛИ ЗОВНІШНІ СТОРОЖОВІ ВЕЖІ."
    ],
    'primary:vx24': [
      "A RIFLE INTENDED FOR LONG WATCHES ACROSS THE OPEN VALLEY.",
      "ГВИНТІВКА ДЛЯ ТРИВАЛОГО СПОСТЕРЕЖЕННЯ ЗА ВІДКРИТОЮ ДОЛИНОЮ."
    ],
    'primary:vx90': [
      "AN IMPOSING PRECISION PLATFORM FROM THE EXPERIMENTAL ARSENAL.",
      "ВАЖКА ВИСОКОТОЧНА ПЛАТФОРМА З ЕКСПЕРИМЕНТАЛЬНОГО АРСЕНАЛУ."
    ],
    'primary:vx42': [
      "FROST WAS NAMED AFTER MISSIONS IN THE FROZEN MOUNTAIN PASSES.",
      "FROST ОТРИМАЛА НАЗВУ ПІСЛЯ ОПЕРАЦІЙ У ЗАСНІЖЕНИХ ГІРСЬКИХ ПЕРЕХОДАХ."
    ],
    'primary:vx19': [
      "OSPREY ACCOMPANIES RECONNAISSANCE TEAMS ON DISTANT RIDGELINES.",
      "OSPREY СУПРОВОДЖУЄ РОЗВІДУВАЛЬНІ ГРУПИ НА ВІДДАЛЕНИХ ХРЕБТАХ."
    ],
    'primary:vx55': [
      "AN ADVANCED MARKSMAN PLATFORM USED BY VETERAN OVERWATCH TEAMS.",
      "ВДОСКОНАЛЕНА СНАЙПЕРСЬКА ПЛАТФОРМА ДЛЯ ДОСВІДЧЕНИХ ГРУП ПРИКРИТТЯ."
    ],
    'primary:vx62': [
      "A PRECISION RIFLE ASSEMBLED FOR THE FRONTIER'S SHARPSHOOTERS.",
      "ВИСОКОТОЧНА ГВИНТІВКА, ЗІБРАНА ДЛЯ КРАЩИХ СТРІЛЬЦІВ ПРИКОРДОННЯ."
    ],
    'primary:vx91': [
      "VANTA IS AN EXCLUSIVE PROTOTYPE FROM THE ELITE MARKSMAN PROGRAM.",
      "VANTA Є ЕКСКЛЮЗИВНИМ ПРОТОТИПОМ ЕЛІТНОЇ СНАЙПЕРСЬКОЇ ПРОГРАМИ."
    ],
    'primary:mx09': [
      "DRIFT WAS DEVELOPED FOR FIELD MEDICS OPERATING ALONGSIDE MOVING SQUADS.",
      "DRIFT РОЗРОБИЛИ ДЛЯ ПОЛЬОВИХ МЕДИКІВ, ЯКІ РУХАЮТЬСЯ РАЗОМ ІЗ ЗАГОНОМ."
    ],
    'primary:mx13': [
      "SHADE BELONGS TO THE COMPACT WEAPONS OF URBAN RESCUE UNITS.",
      "SHADE НАЛЕЖИТЬ ДО КОМПАКТНОЇ ЗБРОЇ МІСЬКИХ РЯТУВАЛЬНИХ ПІДРОЗДІЛІВ."
    ],
    'primary:mx21': [
      "A CLOSE-QUARTERS PLATFORM CREATED FOR RAPID EVACUATION MISSIONS.",
      "ПЛАТФОРМА БЛИЖНЬОГО БОЮ, СТВОРЕНА ДЛЯ ШВИДКИХ ЕВАКУАЦІЙНИХ ОПЕРАЦІЙ."
    ],
    'primary:mx05': [
      "FLICKER WAS BUILT FOR EMERGENCY RESPONSE TEAMS IN CONTESTED SECTORS.",
      "FLICKER СТВОРИЛИ ДЛЯ ГРУП ШВИДКОГО РЕАГУВАННЯ В НЕБЕЗПЕЧНИХ СЕКТОРАХ."
    ],
    'primary:mx30': [
      "PRISM IS A MODERN SERVICE WEAPON OF MOBILE MEDICAL DETACHMENTS.",
      "PRISM Є СУЧАСНОЮ СЛУЖБОВОЮ ЗБРОЄЮ МОБІЛЬНИХ МЕДИЧНИХ ВІДДІЛЕНЬ."
    ],
    'primary:mx38': [
      "AN UPDATED COMPACT DESIGN FOR MEDICS WORKING BEHIND THE ASSAULT LINE.",
      "ОНОВЛЕНА КОМПАКТНА КОНСТРУКЦІЯ ДЛЯ МЕДИКІВ ЗА ШТУРМОВОЮ ЛІНІЄЮ."
    ],
    'primary:mx47': [
      "A SPECIALIST WEAPON DESIGNED TO ACCOMPANY RESCUE PATROLS.",
      "СПЕЦІАЛІЗОВАНА ЗБРОЯ ДЛЯ СУПРОВОДУ РЯТУВАЛЬНИХ ПАТРУЛІВ."
    ],
    'primary:ex11': [
      "CINDER WAS CARRIED BY ENGINEERING TEAMS REBUILDING THE SOUTHERN WALL.",
      "CINDER ВИКОРИСТОВУВАЛИ ІНЖЕНЕРИ, ЯКІ ВІДБУДОВУВАЛИ ПІВДЕННУ СТІНУ."
    ],
    'primary:ex16': [
      "QUAKE IS A COMPACT PLATFORM INTENDED FOR CLOSE-RANGE CLEARANCE.",
      "QUAKE Є КОМПАКТНОЮ ПЛАТФОРМОЮ ДЛЯ ЗАЧИСТКИ НА БЛИЗЬКІЙ ВІДСТАНІ."
    ],
    'primary:ex08': [
      "A WORKSHOP DESIGN FAVORED BY CREWS CLEARING ABANDONED BUNKERS.",
      "МАЙСТЕРНЕВА РОЗРОБКА, ЯКУ ОБРАЛИ ЕКІПАЖІ ДЛЯ ЗАЧИСТКИ ПОКИНУТИХ БУНКЕРІВ."
    ],
    'primary:ex24': [
      "SURGE WAS DESIGNED FOR TECHNICIANS ENTERING CONTESTED STRUCTURES.",
      "SURGE СТВОРИЛИ ДЛЯ ТЕХНІКІВ, ЯКІ ЗАХОДЯТЬ У НЕБЕЗПЕЧНІ СПОРУДИ."
    ],
    'primary:ex32': [
      "VOLT IS A FIELD-TESTED COMPANION OF THE CONSTRUCTION CORPS.",
      "VOLT Є ПЕРЕВІРЕНИМ У ПОЛЬОВИХ УМОВАХ НАПАРНИКОМ БУДІВЕЛЬНОГО КОРПУСУ."
    ],
    'primary:ex44': [
      "A REINFORCED ENGINEER'S WEAPON FROM THE SIEGE EQUIPMENT PROGRAM.",
      "ПОСИЛЕНА ЗБРОЯ ІНЖЕНЕРА З ПРОГРАМИ ОБЛОГОВОГО СПОРЯДЖЕННЯ."
    ],
    'primary:ex60': [
      "A CLOSE-RANGE DESIGN FOR VETERAN ENGINEERING DETACHMENTS.",
      "КОНСТРУКЦІЯ БЛИЖНЬОГО БОЮ ДЛЯ ДОСВІДЧЕНИХ ІНЖЕНЕРНИХ ВІДДІЛЕНЬ."
    ],
    'primary:hx36': [
      "FORGE WAS NAMED FOR THE WORKSHOPS THAT SUPPLIED THE SUPPORT CORPS.",
      "FORGE НАЗВАЛИ НА ЧЕСТЬ МАЙСТЕРЕНЬ, ЯКІ ЗАБЕЗПЕЧУВАЛИ КОРПУС ПІДТРИМКИ."
    ],
    'primary:hx44': [
      "GOLEM WAS BUILT TO ACCOMPANY SQUADS HOLDING THE MAIN DEFENSIVE LINE.",
      "GOLEM СТВОРИЛИ ДЛЯ ЗАГОНІВ, ЯКІ УТРИМУЮТЬ ОСНОВНУ ЛІНІЮ ОБОРОНИ."
    ],
    'primary:hx25': [
      "TEMPEST WAS ISSUED TO CREWS DEFENDING EXPOSED SUPPLY ROUTES.",
      "TEMPEST ВИДАВАЛИ ЕКІПАЖАМ, ЩО ЗАХИЩАЛИ ВІДКРИТІ ШЛЯХИ ПОСТАЧАННЯ."
    ],
    'primary:hx52': [
      "GLACIER IS A SUPPORT WEAPON DEVELOPED FOR ISOLATED STRONGHOLDS.",
      "GLACIER Є ЗБРОЄЮ ПІДТРИМКИ, РОЗРОБЛЕНОЮ ДЛЯ ІЗОЛЬОВАНИХ УКРІПЛЕНЬ."
    ],
    'primary:hx64': [
      "A HEAVY SUPPORT DESIGN FROM THE FORTIFIED DISTRICT'S ARSENAL.",
      "ВАЖКА КОНСТРУКЦІЯ ПІДТРИМКИ З АРСЕНАЛУ УКРІПЛЕНОГО РАЙОНУ."
    ],
    'primary:hx80': [
      "THE FLAGSHIP HX PLATFORM, INTENDED FOR THE DEFENDERS OF CRITICAL POSITIONS.",
      "ФЛАГМАНСЬКА ПЛАТФОРМА HX, ПРИЗНАЧЕНА ДЛЯ ЗАХИСНИКІВ КЛЮЧОВИХ ПОЗИЦІЙ."
    ],
    'side:px01': [
      "MOTH IS THE COMPANION OF PATROLS THAT TRAVEL LIGHT.",
      "MOTH Є СУПУТНИКОМ ПАТРУЛІВ, ЯКІ ВИРУШАЮТЬ НАЛЕГКО."
    ],
    'side:px02': [
      "TUSK WAS DEVELOPED AS A STURDY RESERVE WEAPON.",
      "TUSK РОЗРОБИЛИ ЯК МІЦНУ РЕЗЕРВНУ ЗБРОЮ."
    ],
    'side:px03': [
      "ZIP IS A COMPACT PISTOL FOR UNEXPECTED ENCOUNTERS.",
      "ZIP Є КОМПАКТНИМ ПІСТОЛЕТОМ ДЛЯ НЕСПОДІВАНИХ ЗУСТРІЧЕЙ."
    ],
    'side:px04': [
      "CROWN IS A DISTINCTIVE SIDEARM FROM THE COMMAND ARSENAL.",
      "CROWN Є ВПІЗНАВАНОЮ ДОПОМІЖНОЮ ЗБРОЄЮ З КОМАНДНОГО АРСЕНАЛУ."
    ],
    'side:px05': [
      "VIPER IS THE STANDARD SIDEARM ISSUED TO FRONTIER RECRUITS.",
      "VIPER Є СТАНДАРТНИМ ПІСТОЛЕТОМ, ЯКИЙ ВИДАЮТЬ НОВОБРАНЦЯМ ПРИКОРДОННЯ."
    ],
    'side:px06': [
      "BOLT WAS BUILT FOR OPERATORS WHO PREFER DELIBERATE SHOTS.",
      "BOLT СТВОРИЛИ ДЛЯ БІЙЦІВ, ЯКІ ВІДДАЮТЬ ПЕРЕВАГУ ВИВАЖЕНИМ ПОСТРІЛАМ."
    ],
    'side:px07': [
      "ROOK IS A ROBUST SIDEARM CARRIED BY THE FORTRESS GUARD.",
      "ROOK Є МІЦНИМ ПІСТОЛЕТОМ, ЯКИЙ НОСИТЬ ОХОРОНА ФОРТЕЦЬ."
    ],
    'side:px12': [
      "STRYZH WAS DEVELOPED FOR THE MOBILE PATROL CORPS.",
      "STRYZH РОЗРОБИЛИ ДЛЯ КОРПУСУ МОБІЛЬНОГО ПАТРУЛЮВАННЯ."
    ],
    'side:px17': [
      "HRIM IS A COMPACT RESERVE PISTOL WITH A PRACTICAL FIELD DESIGN.",
      "HRIM Є КОМПАКТНИМ РЕЗЕРВНИМ ПІСТОЛЕТОМ ІЗ ПРАКТИЧНОЮ ПОЛЬОВОЮ КОНСТРУКЦІЄЮ."
    ],
    'side:px20': [
      "FALCON IS A MODERN SIDEARM OF THE FRONTIER RESPONSE UNITS.",
      "FALCON Є СУЧАСНИМ ПІСТОЛЕТОМ ПІДРОЗДІЛІВ РЕАГУВАННЯ ПРИКОРДОННЯ."
    ],
    'knife:bx01': [
      "A FAMILIAR FIELD BLADE CARRIED BY NEW RECRUITS.",
      "ЗНАЙОМИЙ ПОЛЬОВИЙ КЛИНОК, ЯКИЙ НОСЯТЬ НОВОБРАНЦІ."
    ],
    'knife:bx02': [
      "A STRAIGHT-EDGED BLADE FORGED IN THE CENTRAL WORKSHOPS.",
      "КЛИНОК ІЗ ПРЯМИМ ЛЕЗОМ, ВИКУВАНИЙ У ЦЕНТРАЛЬНИХ МАЙСТЕРНЯХ."
    ],
    'knife:bx03': [
      "A NARROW BLADE INSPIRED BY THE THORNS OF FRONTIER PLANTS.",
      "ВУЗЬКИЙ КЛИНОК, НАТХНЕНИЙ ШИПАМИ ПРИКОРДОННИХ РОСЛИН."
    ],
    'knife:bx04': [
      "A CURVED BLADE WITH A DISTINCTIVE CLAW SILHOUETTE.",
      "ВИГНУТЕ ЛЕЗО З ХАРАКТЕРНИМ СИЛУЕТОМ КІГТЯ."
    ],
    'knife:bx05': [
      "A SOLID COMBAT KNIFE WITH A REINFORCED BLADE PROFILE.",
      "МІЦНИЙ БОЙОВИЙ НІЖ ІЗ ПОСИЛЕНИМ ПРОФІЛЕМ ЛЕЗА."
    ],
    'knife:bx06': [
      "A FIELD SHOVEL USED BY THE PIONEERS OF THE CONSTRUCTION CORPS.",
      "ПОЛЬОВА ЛОПАТА, ЯКОЮ КОРИСТУЮТЬСЯ ПЕРШОПРОХІДЦІ БУДІВЕЛЬНОГО КОРПУСУ."
    ],
    'knife:bx07': [
      "A BROAD BLADE RESPECTED BY THE CREWS OF THE OLD WORKSHOPS.",
      "ШИРОКЕ ЛЕЗО, ЯКЕ ЦІНУЮТЬ МАЙСТРИ СТАРИХ МАЙСТЕРЕНЬ."
    ],
    'knife:bx08': [
      "A POINTED BLADE CARRIED BY SCOUTS ON THEIR LONG PATROLS.",
      "ЗАГОСТРЕНИЙ КЛИНОК, ЯКИЙ РОЗВІДНИКИ БЕРУТЬ У ДАЛЕКІ ПАТРУЛІ."
    ],
    'knife:bx09': [
      "A HOOKED BLADE WITH A RECOGNIZABLE WORKSHOP DESIGN.",
      "ГАКОПОДІБНЕ ЛЕЗО З УПІЗНАВАНОЮ МАЙСТЕРНЕВОЮ КОНСТРУКЦІЄЮ."
    ],
    'helmet:light': [
      "A STREAMLINED HELMET ISSUED TO MOBILE RECONNAISSANCE PATROLS.",
      "ОБТІЧНА КАСКА, ЯКУ ВИДАЮТЬ МОБІЛЬНИМ РОЗВІДУВАЛЬНИМ ПАТРУЛЯМ."
    ],
    'helmet:standard': [
      "THE STANDARD HELMET OF THE FORTIFIED DISTRICT'S INFANTRY.",
      "СТАНДАРТНА КАСКА ПІХОТИ УКРІПЛЕНОГО РАЙОНУ."
    ],
    'helmet:heavy': [
      "REINFORCED HEADGEAR DEVELOPED FOR THE ASSAULT CORPS.",
      "ПОСИЛЕНИЙ ГОЛОВНИЙ ЗАХИСТ, РОЗРОБЛЕНИЙ ДЛЯ ШТУРМОВОГО КОРПУСУ."
    ],
    'vest:light': [
      "LIGHT FIELD PROTECTION FOR PATROLS THAT NEED FREEDOM OF MOVEMENT.",
      "ЛЕГКИЙ ПОЛЬОВИЙ ЗАХИСТ ДЛЯ ПАТРУЛІВ, ЯКИМ ВАЖЛИВА СВОБОДА РУХУ."
    ],
    'vest:standard': [
      "A PRACTICAL PLATE CARRIER FROM THE GENERAL INFANTRY ARSENAL.",
      "ПРАКТИЧНИЙ БРОНЕЖИЛЕТ ІЗ ЗАГАЛЬНОПІХОТНОГО АРСЕНАЛУ."
    ],
    'vest:heavy': [
      "A REINFORCED VEST BUILT FOR THOSE WHO HOLD THE FRONT LINE.",
      "ПОСИЛЕНИЙ БРОНЕЖИЛЕТ, СТВОРЕНИЙ ДЛЯ ТИХ, ХТО ТРИМАЄ ПЕРЕДОВУ."
    ],
    'grenade:gx01': [
      "THE STANDARD EXPLOSIVE CHARGE SUPPLIED TO FIELD DETACHMENTS.",
      "СТАНДАРТНИЙ ВИБУХОВИЙ ЗАРЯД, ЯКИМ ЗАБЕЗПЕЧУЮТЬ ПОЛЬОВІ ВІДДІЛЕННЯ."
    ],
    'grenade:gx02': [
      "DESIGNED TO CREATE A SUDDEN BURST OF DAZZLING LIGHT.",
      "СТВОРЕНА ДЛЯ РАПТОВОГО СПАЛАХУ СЛІПУЧОГО СВІТЛА."
    ],
    'grenade:gx03': [
      "A DISTINCT BLUE CHARGE DEVELOPED AROUND A SPREADING PRESSURE WAVE.",
      "ВПІЗНАВАНИЙ СИНІЙ ЗАРЯД, СТВОРЕНИЙ НА ОСНОВІ РОЗХІДНОЇ ХВИЛІ ТИСКУ."
    ],
    'grenade:gx04': [
      "A HEAVY DEMOLITION GRENADE FROM THE ENGINEER'S TOOLKIT.",
      "ВАЖКА ПІДРИВНА ГРАНАТА З ІНЖЕНЕРНОГО КОМПЛЕКТУ."
    ],
    'special:qx01': [
      "A FIELD MINE USED TO GUARD THE APPROACHES TO FRONTIER POSITIONS.",
      "ПОЛЬОВА МІНА ДЛЯ ЗАХИСТУ ПІДХОДІВ ДО ПРИКОРДОННИХ ПОЗИЦІЙ."
    ],
    'special:qx02': [
      "A DEMOLITION MINE FROM THE FORTIFIED ENGINEERING ARSENAL.",
      "ПІДРИВНА МІНА З АРСЕНАЛУ ІНЖЕНЕРІВ УКРІПЛЕНИХ РАЙОНІВ."
    ],
    'special:qx03': [
      "A WIDE-PULSE MINE DESIGNED AROUND A SPREADING SHOCKWAVE.",
      "МІНА ШИРОКОЇ ДІЇ, СТВОРЕНА НА ОСНОВІ РОЗХІДНОЇ УДАРНОЇ ХВИЛІ."
    ],
    'special:lx10': [
      "A HEAVY LAUNCHER DEVELOPED FOR FRONTIER SIEGE DETACHMENTS.",
      "ВАЖКИЙ ГРАНАТОМЕТ, РОЗРОБЛЕНИЙ ДЛЯ ПРИКОРДОННИХ ОБЛОГОВИХ ЗАГОНІВ."
    ],
    'special:lx60': [
      "A REVOLVING LAUNCHER KNOWN FOR ITS DISTINCTIVE SIX-CHAMBER DESIGN.",
      "РЕВОЛЬВЕРНИЙ ГРАНАТОМЕТ ІЗ ХАРАКТЕРНОЮ ШЕСТИКАМЕРНОЮ КОНСТРУКЦІЄЮ."
    ],
    'special:lx80': [
      "A HIGH-ARC SUPPORT PLATFORM FROM THE HEAVY WEAPONS PROGRAM.",
      "ПЛАТФОРМА ПІДТРИМКИ З ВИСОКОЮ ДУГОЮ ПОЛЬОТУ З ПРОГРАМИ ВАЖКОГО ОЗБРОЄННЯ."
    ],
    'spray:target': [
      "A CRIMSON CROSSHAIR FRAMING A SKULL, A MARK OF CONFIDENCE.",
      "БАГРЯНИЙ ПРИЦІЛ ІЗ ЧЕРЕПОМ У ЦЕНТРІ, ЗНАК ВПЕВНЕНОСТІ."
    ],
    'spray:storm': ["A THUNDERBOLT BREAKING THROUGH A STORM CLOUD.", "БЛИСКАВКА, ЩО ПРОРІЗАЄ ГРОЗОВУ ХМАРУ."],
    'spray:ember': [
      "A BLAZING FLAME TO LEAVE A FIERY SIGNATURE BEHIND.",
      "ПАЛАЮЧЕ ПОЛУМ'Я, ЩОБ ЗАЛИШИТИ ПІСЛЯ СЕБЕ ВОГНЯНИЙ ПІДПИС."
    ],
    'spray:crown': [
      "A GOLDEN CROWN FOR THOSE WHO CLAIM THE BATTLEFIELD.",
      "ЗОЛОТА КОРОНА ДЛЯ ТИХ, ХТО ПРЕТЕНДУЄ НА ПЕРШІСТЬ У БОЮ."
    ],
    'spray:phantom': [
      "A COLD PALE FACE EMERGING FROM THE SHADOWS.",
      "ХОЛОДНЕ БЛІДЕ ОБЛИЧЧЯ, ЩО ВИРИНАЄ З ТІНІ."
    ],
    'spray:frost': [
      "A CRYSTALLINE EMBLEM WITH THE GAZE OF AN ICY PHANTOM.",
      "КРИСТАЛІЧНА ЕМБЛЕМА З ПОГЛЯДОМ КРИЖАНОГО ФАНТОМА."
    ],
    'spray:ward': [
      "A BLUE SHIELD BEARING THE SYMBOL OF A STEADFAST GUARD.",
      "СИНІЙ ЩИТ ІЗ СИМВОЛОМ НЕПОХИТНОГО ВАРТОВОГО."
    ],
    'spray:gg': ["A FRIENDLY SALUTE AFTER A MEMORABLE BATTLE.", "ДРУЖНЄ ПРИВІТАННЯ ПІСЛЯ НЕЗАБУТНЬОГО БОЮ."],
    'spray:plusone': [
      "A GREEN MARK CELEBRATING ONE MORE ACHIEVEMENT.",
      "ЗЕЛЕНА ПОЗНАЧКА НА ЧЕСТЬ ЩЕ ОДНОГО ДОСЯГНЕННЯ."
    ],
    'spray:oy': [
      "A BRIGHT EXPRESSION FOR THE MOST UNEXPECTED MOMENTS.",
      "ЯСКРАВИЙ ВИГУК ДЛЯ НАЙНЕСПОДІВАНІШИХ МОМЕНТІВ."
    ],
    'spray:heart': [
      "A HEART WITH A PULSE, A LITTLE WARMTH AMIDST THE BATTLE.",
      "СЕРЦЕ З ПУЛЬСОМ, ТРОХИ ТЕПЛА ПОСЕРЕД БОЮ."
    ],
    'spray:noob': [
      "A CHEEKY INSCRIPTION FOR PLAYFUL BATTLEFIELD RIVALRY.",
      "ЗУХВАЛИЙ НАПИС ДЛЯ ЖАРТІВЛИВОГО СУПЕРНИЦТВА В БОЮ."
    ],
    'spray:grenade': [
      "A STYLIZED GREEN GRENADE FROM THE FRONTIER ARSENAL.",
      "СТИЛІЗОВАНА ЗЕЛЕНА ГРАНАТА З ПРИКОРДОННОГО АРСЕНАЛУ."
    ],
    'spray:zombiehand': [
      "A STITCHED GREEN HAND REACHING OUT FROM THE INFECTED ZONE.",
      "ЗШИТА ЗЕЛЕНА РУКА, ЩО ТЯГНЕТЬСЯ ІЗ ЗАРАЖЕНОЇ ЗОНИ."
    ],
    'spray:tiger': [
      "AN AMBER TIGER EMBLEM RESERVED FOR THE ELITE COLLECTION.",
      "БУРШТИНОВА ЕМБЛЕМА ТИГРА З ЕЛІТНОЇ КОЛЕКЦІЇ."
    ],
    'spray:phoenix': [
      "A FIERY BIRD SPREADING ITS WINGS ABOVE THE ASHES.",
      "ВОГНЯНИЙ ПТАХ, ЯКИЙ РОЗПРАВЛЯЄ КРИЛА НАД ПОПЕЛОМ."
    ]
  });
  const names = {
    weapons: ["WEAPONS", "ЗБРОЯ"],
    equipment: ["EQUIPMENT", "СПОРЯДЖЕННЯ"],
    blocks: ["BLOCKS", "БЛОКИ"],
    skins: ["SKINS", "СКІНИ"],
    battlecards: ["BATTLE CARDS", "БОЙОВІ КАРТКИ"],
    sprays: ["SPRAYS", "СПРЕЇ"],
    premium: ["PREMIUM", "ПРЕМІУМ"],
    gifts: ["GIFTS", "ПОДАРУНКИ"]
  };
  const groups = {
    weapons: ['primary', 'knife', 'side'],
    equipment: ['special', 'grenade', 'helmet', 'vest'],
    blocks: ['block'],
    sprays: ['spray'],
    skins: [],
    battlecards: ['battlecard'],
    premium: [],
    gifts: []
  };
  const subs = {
    all: ["ALL", "УСІ"],
    primary: ["PRIMARY WEAPONS", "ОСНОВНА ЗБРОЯ"],
    side: ["SECONDARY WEAPONS", "ДОПОМІЖНА ЗБРОЯ"],
    knife: ["MELEE WEAPONS", "ХОЛОДНА ЗБРОЯ"],
    helmet: ["HELMET", "КАСКА"],
    vest: ["VEST", "ЖИЛЕТ"],
    grenade: ["GRENADES", "ГРАНАТИ"],
    special: ["SPECIAL EQUIPMENT", "СПЕЦСПОРЯДЖЕННЯ"],
    block: ["SUPPLY BLOCKS", "БЛОКИ ПОСТАЧАННЯ"]
  };
  const finishNames = weaponFinishNamesUk;
  function name(i) {
    if (i.en) return collectionText(i.en, i.uk);
    switch (i.kind) {
      case 'upgrade':
        return tr(...upgradeSpecs[i.key].slice(0, 2)) + ', ' + i.tier + '/5';
      case 'primary':
        return primaryName(i.key);
      case 'side':
        return sideCatalog[i.key].name;
      case 'finish':
        return gameLanguage === 'uk' ? finishNames[+i.key] : finishesWeaponFinishes[+i.key][0];
      case 'optic':
        return sniperSightName(classes[i.weapon?.split(':')[1]]?.gun, i.key) || opticCatalog[i.key][gameLanguage === 'uk' ? 'uk' : 'en'];
      case 'knife':
        return knifeLabel(i.key, gameLanguage === 'uk');
      case 'grenade':
        return grenadeTypes[i.key][gameLanguage === 'uk' ? 'uk' : 'name'];
      case 'special':
        return specialLabel(i.key, gameLanguage === 'uk');
      default:
        return protectionCatalog[i.kind][i.key][gameLanguage === 'uk' ? 'uk' : 'en'];
    }
  }
  // Один блок характеристик усіх товарів. Бойові числа беремо лише з чинного
  // обладнання; для решти — лише підтверджені властивості каталогу.
  function formatClassAvailability(roles) {
    const raw = Array.isArray(roles) ? roles : [];
    const available = new Set(raw.map(key => String(key).split(':')[0]));
    const classes = Object.keys(roleNames);
    if (available.has('all') || classes.every(key => available.has(key))) return tr("ALL CLASSES", "УСІ КЛАСИ");
    return classes.filter(key => available.has(key)).map(key => tr(...roleNames[key])).join(', ');
  }
  function renderItemCharacteristics(parent, item, { base = 0, role = null, inventory = false } = {}) {
    if (!item || !parent) return null;
    const rows = equipmentStatRows(item.kind, item.key, base, role || item.roles?.find(key => roleNames[key]));
    const add = (key, en, uk, value) => rows.push([tr(en, uk), value, undefined, undefined, key]);
    if (item.kind === 'block' && Number.isFinite(item.capacity))
      add('capacity', "CAPACITY", "МІСТКІСТЬ", item.capacity + ' ' + tr("UNITS", "ОД."));
    if (item.kind === 'vest' && roleNames[role])
      add('class', "ARMOR FOR CLASS", "БРОНЯ ДЛЯ КЛАСУ", tr(...roleNames[role]));
    else if (!rows.some(row => row[4] === 'class')) {
      const className = formatClassAvailability(item.roles) || (roleNames[role] ? tr(...roleNames[role]) : '');
      if (className) add('class', "CLASS", "КЛАС", className);
    }
    if (item.weapon) {
      const weapon = shopEconomy.catalog.get(item.weapon);
      if (weapon) add('neutral', "WEAPONS", "ЗБРОЯ", name(weapon));
    }
    if (Number.isFinite(item.level) && item.level > 0)
      add('neutral', "REQUIRES LEVEL ", "ПОТРІБЕН РІВЕНЬ ", item.level);
    if (item.consumable) {
      add('neutral', "CONSUMABLE", "ВИТРАТНИЙ ПРЕДМЕТ", tr("YES", "ТАК"));
      if (inventory) add('reserve', "IN STOCK", "У ЗАПАСІ", shopEconomy.quantity(item.id));
    }
    if (!rows.length) return null;
    const stats = deploymentItemStats(parent, tr("CHARACTERISTICS", "ХАРАКТЕРИСТИКИ"), rows);
    stats.classList.add('storeItemStats');
    return stats;
  }
  const coin = shopCoinPrice;
  const countLabel = (n) => n + ' ' + tr("PCS", "ШТ");
  return { tr, el, button, isStudioFullscreen, onStudioFullscreenChange, enterStudioFullscreen, exitStudioFullscreen, openStudioScreen, closeStudioScreen, setStudioShelfCleanup, defaults, state, storeItemDescriptions, names, groups, subs, finishNames, name, renderItemCharacteristics, formatClassAvailability, coin, countLabel,
    get resetSerial() { return resetSerial; },
    set resetSerial(value) { resetSerial = value; },
    get studioLayer() { return studioLayer; },
    get studioOpen() { return studioOpen; },
    get studioOwnsFullscreen() { return studioOwnsFullscreen; },
    get studioFullscreenPending() { return studioFullscreenPending; },
  };
})();

// Зображення товарів, категорії, моделі та перехід між розділами.

Object.assign(shopViewContext, ((shared) => {
  const { closeStudioScreen, defaults, el, names, state } = shared;
  const render = (...args) => shared.render(...args);

  function weaponImage(kind, k, look, large = false, angle = 0) {
    const im = el('img', 'shop-item-art');
    im.alt = '';
    try {
      const type = kind === 'primary' ? classes[k].gun : 'PISTOL',
        mesh = () =>
          kind === 'primary'
            ? primaryMesh(type, skins[look.finish].c, look.optic)
            : pistolMesh(k, look.finish, look.optic);
      paintIcon(im, () => weaponIcon(mesh, weaponLookPreviewKey(kind, k, look), type, k, large, angle));
    } catch {
      im.hidden = true;
    }
    return im;
  }
  // Готуємо звичайні картки всіх товарів на початковому екрані. Зміна вигляду зброї
  // формує новий ключ, тому не може показати застарілу картинку після вибору скіна.
  const preparedItemArt = new Map();
  const thumbnailQueue = [];
  let thumbnailRaf = 0, thumbnailBusy = false;
  function stateGameThumbnail() { return document.getElementById('menu')?.hidden !== false; }
  function queueMenuThumbnail(render) {
    thumbnailQueue.push(render);
    if (!thumbnailRaf && !thumbnailBusy) thumbnailRaf = requestAnimationFrame(runMenuThumbnail);
  }
  async function runMenuThumbnail() {
    thumbnailRaf = 0;
    if (stateGameThumbnail() || thumbnailBusy) return;
    thumbnailBusy = true;
    try { await thumbnailQueue.shift()?.(); }
    catch (error) { console.warn('Shop thumbnail:', error); }
    finally {
      thumbnailBusy = false;
      if (thumbnailQueue.length && !stateGameThumbnail() && !thumbnailRaf)
        thumbnailRaf = requestAnimationFrame(runMenuThumbnail);
    }
  }
  const thumbnailMenu = document.getElementById('menu');
  if (thumbnailMenu && typeof MutationObserver === 'function')
    new MutationObserver(() => {
      if (!stateGameThumbnail() && thumbnailQueue.length && !thumbnailRaf && !thumbnailBusy)
        thumbnailRaf = requestAnimationFrame(runMenuThumbnail);
    }).observe(thumbnailMenu, {attributes: true, attributeFilter: ['hidden']});
  function itemArtKey(i, large) {
    return previewResourceKey() + ':' + i.id + ':' + Number(large) + ':' + ((i.kind === 'primary' || i.kind === 'side')
      ? JSON.stringify(shopSavedWeaponLook(i.kind, i.key)) : '');
  }
  function image(i, large = false, inventory = false) {
    const ready = preparedItemArt.get(itemArtKey(i, large));
    if (ready) {
      const im = el('img', 'shop-item-art');
      im.alt = '';
      paintIcon(im, ready);
      return im;
    }
    // Дорогий рендер малих карток виконуємо послідовно й лише для видимих, не під час старту меню.
    if (large || inventory || i.kind === 'block' || i.colors) return buildItemImage(i, large, inventory);
    const im = el('img', 'shop-item-art');
    im.alt = '';
    im.dataset.equipmentIconState = 'pending';
    const render = async () => {
      if (!im.isConnected) return;
      // Відкладена робота може початися після зміни вигляду або SSAA.
      // Зберігаємо результат тільки під ключем фактично прочитаних даних.
      await paintIcon(im, async () => {
        if (!im.isConnected) return '';
        const currentKey = itemArtKey(i, large);
        const ready = preparedItemArt.get(currentKey);
        if (ready) return ready;
        const source = buildItemImage(i, large, inventory);
        const url = source && !source.hidden ? await equipmentIconURL(source) : '';
        if (itemArtKey(i, large) !== currentKey || !im.isConnected) return '';
        if (url) {
          preparedItemArt.set(currentKey, url);
          if (preparedItemArt.size > 220) preparedItemArt.delete(preparedItemArt.keys().next().value);
        }
        return url;
      });
    };
    if (typeof IntersectionObserver !== 'function') queueMenuThumbnail(render);
    else {
      const observer = new IntersectionObserver(entries => {
        if (!im.isConnected) { observer.disconnect(); return; }
        if (entries.some(e => e.isIntersecting)) {
          observer.disconnect();
          queueMenuThumbnail(render);
        }
      });
      observer.observe(im);
    }
    return im;
  }
  function buildItemImage(i, large = false, inventory = false) {
    if (i.kind === 'block') {
      const im = el('img', 'shop-item-art');
      paintIcon(im, () => supplyIcon(i.key));
      im.alt = '';
      return im;
    }
    if (i.colors) {
      const art = el('img', 'shop-item-art collectionItemArt');
      paintIcon(art, sprayAsset(i));
      art.alt = '';
      return art;
    }
    if (i.kind === 'primary' || i.kind === 'side') {
      const look = shopSavedWeaponLook(i.kind, i.key);
      return weaponImage(i.kind, i.key, look, large);
    }
    const im = el('img', 'shop-item-art');
    im.alt = '';
    try {
      // Моделі шоломів спрямовані по -Z; у мініатюрах магазину показуємо забрало, не задню частину.
      if (i.kind === 'helmet') {
        paintIcon(im, () => weaponIcon(() => protectionMesh(i.kind, i.key), 'shopItemIconCache:' + i.id, null, null, large, 0, false, false, false, Math.PI));
        return im;
      }
      paintIcon(im, () => hudIcon(() => {
        switch (i.kind) {
          case 'knife':
            return i.key === 'bx06' ? gearModel(7) : knifeMesh(i.key);
          case 'grenade':
            return grenadeModel(i.key);
          case 'special':
            return specialMesh(i.key);
          case 'vest':
            return protectionMesh(i.kind, i.key);
          default:
            return [];
        }
      }, 'shopItemIconCache:' + i.id));
    } catch {
      im.hidden = true;
    }
    return im;
  }

  // Головний екран використовує оригінальні моделі гри й косметичні ресурси замість зайвих вкладок меню.
  const categoryArtworkCache = new Map();
  function createCategoryModelPreview(id) {
    const im = el('img', 'shopCategoryModel');
    im.alt = '';
    im.draggable = false;
    const generate = async () => {
      const key = previewResourceKey() + ':' + id;
      if (categoryArtworkCache.has(key)) return categoryArtworkCache.get(key);
      let url;
      if (id.startsWith('block:')) url = await supplyIcon(id.slice(6));
      else {
        const i = shopEconomy.catalog.get(id);
        if (!i) return '';
        // Обкладинки не залежать від обраного камуфляжу або спорядження гравця.
        let mesh, type = null, side = null;
        if (i.kind === 'primary') {
          type = classes[i.key].gun;
          mesh = primaryMesh(type, skins[0].c, defaultOptic(type));
        } else if (i.kind === 'side') {
          type = 'PISTOL';
          side = i.key;
          mesh = pistolMesh(i.key, 0, 'iron');
        } else if (i.kind === 'helmet' || i.kind === 'vest') mesh = protectionMesh(i.kind, i.key);
        else if (i.kind === 'grenade') mesh = grenadeModel(i.key);
        if (!mesh?.length) return '';
        url = await weaponIcon(mesh, 'category:' + id, type, side, true, 0,
          ['helmet', 'vest', 'grenade'].includes(i.kind), false, false, i.kind === 'helmet' ? Math.PI : 0);
      }
      if (key !== previewResourceKey() + ':' + id) return '';
      if (url) {
        categoryArtworkCache.set(key, url);
        if (categoryArtworkCache.size > 24) categoryArtworkCache.delete(categoryArtworkCache.keys().next().value);
      }
      return url;
    };
    paintIcon(im, generate);
    return im;
  }
  function createCategoryAssetPreview(id, cls = '') {
    const i = shopEconomy.catalog.get(id),
      im = el('img', 'shopCategoryAsset ' + cls);
    im.alt = '';
    im.draggable = false;
    paintIcon(im, i ? sprayAsset(i) : '');
    return im;
  }
  const categoryDescriptions = {
    weapons: ["PRIMARY WEAPONS, PISTOLS AND KNIVES", "ОСНОВНА ЗБРОЯ, ПІСТОЛЕТИ ТА НОЖІ"],
    equipment: ["SPECIAL EQUIPMENT, GRENADES AND PROTECTION", "СПЕЦСПОРЯДЖЕННЯ, ГРАНАТИ ТА ЗАХИСТ"],
    blocks: ["FIELD SUPPLIES AND RESOURCES", "БОЄПРИПАСИ, ЗДОРОВ’Я, БРОНЯ ТА МАТЕРІАЛИ"],
    sprays: ["WALL SPRAYS", "НАСТІННІ СПРЕЇ"],
    skins: ["CHARACTER APPEARANCES", "ЗОВНІШНІСТЬ ПЕРСОНАЖІВ"],
    battlecards: ["PERSONAL COMBAT PORTRAIT BACKGROUNDS", "ПЕРСОНАЛЬНІ ФОНИ БОЙОВОГО ПОРТРЕТА"],
    premium: ["EXCLUSIVE BENEFITS AND BONUS XP", "ЕКСКЛЮЗИВНІ ПЕРЕВАГИ ТА БОНУС XP"],
    gifts: ["GIFTS AND REWARDS", "ПОДАРУНКИ ТА НАГОРОДИ"]
  };
  function resetShopCategoryScroll(container, inventory) {
    container.scrollTop = container.scrollLeft = 0;
    for (const parent of container.querySelectorAll(
      '.storeCatalogList,.shop-content,.storeItemPanel,.profileGifts'
    ))
      parent.scrollTop = parent.scrollLeft = 0;
    if (inventory) {
      const profile = container.closest?.('.profileContent');
      if (profile) profile.scrollTop = profile.scrollLeft = 0;
    }
  }
  function openShopCategory(container, inventory, s, category, focus = true) {
    // Невідомі категорії не змінюють поточний стан.
    if (
      (inventory && category === 'premium') ||
      (!inventory && category === 'gifts') ||
      (category !== 'home' && !Object.prototype.hasOwnProperty.call(names, category))
    )
      return;
    const key = inventory ? 'inventory' : 'store';
    if (state[key] !== s) return;
    const previous = s.category;
    if (previous === category && !s.weapon) return;
    // Кожен явний перехід категорії починає новий тимчасовий перегляд. Збережене володіння, екіпіровані скіни, вигляд зброї та слоти колеса незалежні.
    window.closeGameDropdown?.();
    if (s.weapon) closeStudioScreen();
    if (previous === 'skins') deploymentOrbitActive.get('inventory:skin')?.dispose();
    resetShopCategoryScroll(container, inventory);
    state[key] = { ...defaults(), category, premiumVisit: (s.premiumVisit || 0) + 1 };
    shared.resetSerial++;
    delete container.dataset.shopSignature;
    render(container, inventory);
    resetShopCategoryScroll(container, inventory);
    if (focus) {
      const target =
        category === 'home'
          ? container.querySelector('[data-category="' + previous + '"]') ||
            container.querySelector('.shopCategoryTile,.inventoryCategoryTile')
          : container.querySelector('.shopCategoryBack');
      target?.focus?.({ preventScroll: true });
    }
  }

  return { weaponImage, image, categoryArtworkCache, createCategoryModelPreview, createCategoryAssetPreview, categoryDescriptions, resetShopCategoryScroll, openShopCategory };
})(shopViewContext));
