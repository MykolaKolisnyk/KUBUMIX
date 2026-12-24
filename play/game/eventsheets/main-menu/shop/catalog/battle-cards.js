// Бойові картки, фони команд та їхні ціни.

'use strict';

const battleCardArtCatalog = Object.freeze([
  {
    'id': 'battlecard:standard',
    'key': 'standard',
    'kind': 'battlecard',
    'cardIndex': 0,
    'price': 0,
    'roles': ['all'],
    'level': 1,
    'en': "STANDARD",
    'uk': "СТАНДАРТНА",
    'desc': "ORIGINAL TEAM-COLOR GRADIENT.",
    'ukdesc': 'ОДНОТОННИЙ ФОН КОЛЬОРУ КОМАНДИ.'
  },
  {
    'id': 'battlecard:ridge',
    'key': 'ridge',
    'kind': 'battlecard',
    'cardIndex': 1,
    'price': 15,
    'roles': ['all'],
    'level': 1,
    'en': "SHATTERED RIDGE",
    'uk': "ЗЛАМАНА ГРЯДА",
    'desc': "ROCKY CANYON AT DUSK.",
    'ukdesc': 'СКЕЛЯСТИЙ КАНЬЙОН У СУТІНКАХ.'
  },
  {
    'id': 'battlecard:relay',
    'key': 'relay',
    'kind': 'battlecard',
    'cardIndex': 2,
    'price': 20,
    'roles': ['all'],
    'level': 1,
    'en': "RELAY STATION",
    'uk': "СТАНЦІЯ ЗВ’ЯЗКУ",
    'desc': "REMOTE SIGNAL STATION UNDER STARS.",
    'ukdesc': 'ВІДДАЛЕНА СТАНЦІЯ ЗВ’ЯЗКУ ПІД ЗОРЯМИ.'
  },
  {
    'id': 'battlecard:ember',
    'key': 'ember',
    'kind': 'battlecard',
    'cardIndex': 3,
    'price': 25,
    'roles': ['all'],
    'level': 1,
    'en': "EMBER DISTRICT",
    'uk': "БАГРЯНИЙ КВАРТАЛ",
    'desc': "INDUSTRIAL SKYLINE IN COPPER LIGHT.",
    'ukdesc': 'ПРОМИСЛОВИЙ ГОРИЗОНТ У БАГРЯНОМУ СВІТЛІ.'
  },
  {
    'id': 'battlecard:forest',
    'key': 'forest',
    'kind': 'battlecard',
    'cardIndex': 4,
    'price': 35,
    'roles': ['all'],
    'level': 1,
    'en': "ANCIENT GROVE",
    'uk': "ПРАДАВНІЙ ГАЙ",
    'desc': "DEEP EVERGREEN FOREST WITH SHAFTS OF LIGHT.",
    'ukdesc': 'ТЕМНИЙ ХВОЙНИЙ ЛІС ІЗ ПРОМЕНЯМИ СВІТЛА.'
  },
  {
    'id': 'battlecard:circuit',
    'key': 'circuit',
    'kind': 'battlecard',
    'cardIndex': 5,
    'price': 45,
    'roles': ['all'],
    'level': 1,
    'en': "PULSE GRID",
    'uk': "ІМПУЛЬСНА МЕРЕЖА",
    'desc': "ABSTRACT NEON SIGNAL PATHWAYS.",
    'ukdesc': 'АБСТРАКТНІ НЕОНОВІ СИГНАЛЬНІ ТРАСИ.'
  },
  {
    'id': 'battlecard:vault',
    'key': 'vault',
    'kind': 'battlecard',
    'cardIndex': 6,
    'price': 60,
    'roles': ['all'],
    'level': 1,
    'en': "OBSIDIAN GATE",
    'uk': "ОБСИДІАНОВА БРАМА",
    'desc': "GOLDEN GEOMETRIC VAULT IN BLACK STONE.",
    'ukdesc': 'ЗОЛОТА ГЕОМЕТРІЯ НА ЧОРНОМУ КАМЕНІ.'
  },
  {
    'id': 'battlecard:hall_moon',
    'key': 'hall_moon',
    'kind': 'battlecard',
    'cardIndex': 7,
    'price': 30,
    'roles': ['all'],
    'level': 1,
    'en': "WITCHLIGHT",
    'uk': "ВІДЬОМСЬКЕ СЯЙВО",
    'desc': "PURPLE MOON OVER TWISTED TREES.",
    'ukdesc': 'ФІОЛЕТОВИЙ МІСЯЦЬ НАД ВИКРИВЛЕНИМИ ДЕРЕВАМИ.',
  },
  {
    'id': 'battlecard:hall_pumpkin',
    'key': 'hall_pumpkin',
    'kind': 'battlecard',
    'cardIndex': 8,
    'price': 40,
    'roles': ['all'],
    'level': 1,
    'en': "LANTERN LANE",
    'uk': "АЛЕЯ ЛІХТАРІВ",
    'desc': "GLOWING CARVED LANTERNS ON A SHADOWY PATH.",
    'ukdesc': 'СЯЮЧІ ГАРБУЗОВІ ЛІХТАРІ НА ТЕМНІЙ СТЕЖЦІ.',
  },
  {
    'id': 'battlecard:hall_crypt',
    'key': 'hall_crypt',
    'kind': 'battlecard',
    'cardIndex': 9,
    'price': 50,
    'roles': ['all'],
    'level': 1,
    'en': "SILENT CRYPT",
    'uk': "ТИХА КРИПТА",
    'desc': "RUINED STONE ARCH AND EERIE GREEN MIST.",
    'ukdesc': 'ЗРУЙНОВАНА КАМ’ЯНА АРКА І ЗЕЛЕНИЙ ТУМАН.',
  },
  {
    'id': 'battlecard:hall_bats',
    'key': 'hall_bats',
    'kind': 'battlecard',
    'cardIndex': 10,
    'price': 65,
    'roles': ['all'],
    'level': 1,
    'en': "MIDNIGHT FLIGHT",
    'uk': "НІЧНИЙ ПОЛІТ",
    'desc': "BAT SILHOUETTES AGAINST A BLOOD-RED ECLIPSE.",
    'ukdesc': 'СИЛУЕТИ КАЖАНІВ НА ТЛІ БАГРЯНОГО ЗАТЕМНЕННЯ.',
  },
  {
    'id': 'battlecard:winter_snow',
    'key': 'winter_snow',
    'kind': 'battlecard',
    'cardIndex': 11,
    'price': 30,
    'roles': ['all'],
    'level': 1,
    'en': "FIRST SNOW",
    'uk': "ПЕРШИЙ СНІГ",
    'desc': "SNOWFALL ABOVE A QUIET MOUNTAIN VALLEY.",
    'ukdesc': 'СНІГОПАД НАД ТИХОЮ ГІРСЬКОЮ ДОЛИНОЮ.',
  },
  {
    'id': 'battlecard:winter_north',
    'key': 'winter_north',
    'kind': 'battlecard',
    'cardIndex': 12,
    'price': 40,
    'roles': ['all'],
    'level': 1,
    'en': "NORTHERN LIGHT",
    'uk': "ПІВНІЧНЕ СЯЙВО",
    'desc': "AURORA ABOVE A FROZEN LAKE.",
    'ukdesc': 'ПОЛЯРНЕ СЯЙВО НАД ЗАМЕРЗЛИМ ОЗЕРОМ.',
  },
  {
    'id': 'battlecard:winter_village',
    'key': 'winter_village',
    'kind': 'battlecard',
    'cardIndex': 13,
    'price': 50,
    'roles': ['all'],
    'level': 1,
    'en': "WINTER FAIR",
    'uk': "ЗИМОВИЙ ЯРМАРОК",
    'desc': "COZY CABINS WITH HOLIDAY LIGHTS.",
    'ukdesc': 'ЗАТИШНІ БУДИНОЧКИ ЗІ СВЯТКОВИМИ ВОГНИКАМИ.',
  },
  {
    'id': 'battlecard:winter_star',
    'key': 'winter_star',
    'kind': 'battlecard',
    'cardIndex': 14,
    'price': 65,
    'roles': ['all'],
    'level': 1,
    'en': "CRYSTAL NIGHT",
    'uk': "КРИШТАЛЕВА НІЧ",
    'desc': "ICY GEOMETRIC STAR AND CRYSTALLINE PATTERNS.",
    'ukdesc': 'КРИЖАНА ГЕОМЕТРИЧНА ЗІРКА ТА КРИСТАЛІЧНІ ОРНАМЕНТИ.',
  },
  {
    'id': 'battlecard:pixel_forest',
    'key': 'pixel_forest',
    'kind': 'battlecard',
    'cardIndex': 15,
    'price': 0,
    'roles': ['all'],
    'level': 1,
    'en': "PIXEL: FOREST",
    'uk': "ПІКСЕЛЬ: ЛІС",
    'desc': "LAYERED GREEN WOODLAND CAMOUFLAGE.",
    'ukdesc': 'БАГАТОШАРОВИЙ ЗЕЛЕНИЙ ЛІСОВИЙ КАМУФЛЯЖ.'
  },
  {
    'id': 'battlecard:pixel_city',
    'key': 'pixel_city',
    'kind': 'battlecard',
    'cardIndex': 16,
    'price': 0,
    'roles': ['all'],
    'level': 1,
    'en': "PIXEL: CITY",
    'uk': "ПІКСЕЛЬ: МІСТО",
    'desc': "GRAPHITE URBAN CAMOUFLAGE.",
    'ukdesc': 'ГРАФІТОВИЙ МІСЬКИЙ КАМУФЛЯЖ.'
  },
  {
    'id': 'battlecard:night_blocks',
    'key': 'night_blocks',
    'kind': 'battlecard',
    'cardIndex': 17,
    'price': 0,
    'roles': ['all'],
    'level': 1,
    'en': "NIGHT BLOCKS",
    'uk': "НІЧНІ БЛОКИ",
    'desc': "DIM BLUE VOXEL RELIEF.",
    'ukdesc': 'ГЛИБОКИЙ СИНІЙ РЕЛЬЄФ ІЗ КУБІЧНИХ БЛОКІВ.'
  },
  {
    'id': 'battlecard:honeycomb',
    'key': 'honeycomb',
    'kind': 'battlecard',
    'cardIndex': 18,
    'price': 0,
    'roles': ['all'],
    'level': 1,
    'en': "HONEYCOMB",
    'uk': "СТІЛЬНИКИ",
    'desc': "ENGRAVED HEXAGONAL ARMOR PATTERN.",
    'ukdesc': 'РЕЛЬЄФНІ ШЕСТИКУТНІ СТІЛЬНИКИ З ХОЛОДНИМ ПІДСВІЧУВАННЯМ.'
  },
  {
    'id': 'battlecard:pixel_desert',
    'key': 'pixel_desert',
    'kind': 'battlecard',
    'cardIndex': 19,
    'price': 0,
    'roles': ['all'],
    'level': 1,
    'en': "PIXEL: DESERT",
    'uk': "ПІКСЕЛЬ: ПУСТЕЛЯ",
    'desc': "WARM SAND AND EARTH CAMOUFLAGE.",
    'ukdesc': 'ПІСОЧНИЙ КАМУФЛЯЖ ІЗ ТЕПЛИМИ ВІДТІНКАМИ ЗЕМЛІ.'
  },
  {
    'id': 'battlecard:pixel_snow',
    'key': 'pixel_snow',
    'kind': 'battlecard',
    'cardIndex': 20,
    'price': 0,
    'roles': ['all'],
    'level': 1,
    'en': "PIXEL: SNOW",
    'uk': "ПІКСЕЛЬ: СНІГ",
    'desc': "ICE-BLUE AND WHITE WINTER CAMOUFLAGE.",
    'ukdesc': 'КРИЖАНО-БІЛИЙ ЗИМОВИЙ КАМУФЛЯЖ.'
  }
]);
const battleCardCatalog = Object.freeze(
  battleCardArtCatalog.filter((i) => ![17, 18].includes(i.cardIndex))
);
const battleCardDefault = battleCardArtCatalog[0];
function battleCardByIndex(v) {
  return (Number.isInteger(v) && battleCardArtCatalog[v]) || battleCardDefault;
}
function battleCardBackground(v, team, infected = false) {
  const i = battleCardByIndex(v);
  if (i.cardIndex) {
    const version = i.key.startsWith('pixel_') ? '?v=25' : '';
    return 'url("game/assets/battlecards/' + i.key + '.webp' + version + '")';
  }
  const color = Number.isInteger(team) ? teamUiColor(team, infected) : null;
  return color
    ? 'linear-gradient(color-mix(in srgb,' +
        color +
        ' 46%,#15202c),color-mix(in srgb,' +
        color +
        ' 46%,#15202c))'
    : '';
}
