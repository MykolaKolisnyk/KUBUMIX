// Каталог карт, поточна карта, її завантаження та кеш.

'use strict';

// Каталог карт, назви та ротації режимів.

// Сталий мережевий каталог: ID, назви та розміри для меню до завантаження.
// Після вибору карти її metadata.json (включно з lighting) є джерелами активних даних.
const mapDefs = [
  {"name":"DEPOT","desc":"INDUSTRIAL ZONE","size":112,"fog":[0.63,0.76,0.85],"ground":[0.52,0.52,0.47],"wall":[0.66,0.6,0.49],"roof":[0.38,0.44,0.47]},
  {"name":"POLAR","desc":"WINTER BASE","size":112,"fog":[0.68,0.76,0.83],"ground":[0.78,0.82,0.84],"wall":[0.53,0.62,0.69],"roof":[0.3,0.42,0.52]},
  {"name":"QUARRY","desc":"FOREST OUTPOST","size":112,"fog":[0.64,0.76,0.8],"ground":[0.36,0.46,0.28],"wall":[0.56,0.47,0.32],"roof":[0.27,0.35,0.28]},
  {"name":"CITADEL","desc":"DESERT FORTRESS, COURTYARDS","size":112,"fog":[0.74,0.82,0.88],"ground":[0.82,0.71,0.48],"wall":[0.77,0.57,0.29],"roof":[0.54,0.37,0.2]},
  {"name":"PORT","desc":"CONTAINER TERMINAL, NARROW LANES","size":56,"fog":[0.55,0.7,0.78],"ground":[0.43,0.47,0.49],"wall":[0.31,0.49,0.55],"roof":[0.25,0.3,0.34]},
  {"name":"AUTUMN FOREST","desc":"FOREST TRAILS, WOODEN COVER","size":112,"fog":[0.67,0.76,0.83],"ground":[0.45,0.4,0.23],"wall":[0.58,0.4,0.24],"roof":[0.34,0.25,0.17]},
  {"name":"OUTPOST","desc":"FORTRESS, TOWERS AND UPPER WALKWAYS","size":112,"fog":[0.67,0.78,0.87],"ground":[0.6,0.59,0.48],"wall":[0.72,0.66,0.52],"roof":[0.4,0.43,0.45]},
  {"name":"TERMINAL","desc":"HANGARS, CONTAINERS AND OPEN LANES","size":112,"fog":[0.63,0.73,0.82],"ground":[0.5,0.51,0.51],"wall":[0.53,0.59,0.62],"roof":[0.3,0.34,0.38]},
  {"name":"CITY BLOCK","desc":"CITY STREETS, COURTYARDS AND APARTMENT BLOCKS","size":254,"fog":[0.64,0.78,0.88],"ground":[0.44,0.48,0.43],"wall":[0.64,0.65,0.6],"roof":[0.3,0.35,0.39]},
  {"name":"MANSION","desc":"MANSION, FOUNTAIN, GARDEN AND TWO FLOORS","size":80,"fog":[0.6,0.77,0.91],"ground":[0.32,0.58,0.13],"wall":[0.9,0.84,0.76],"roof":[0.12,0.16,0.23]},
  {"name":"FRONTIER","desc":"LARGE BASE, COURTYARDS, HANGARS AND COVER","size":112,"fog":[0.66,0.79,0.86],"ground":[0.47,0.53,0.4],"wall":[0.65,0.66,0.58],"roof":[0.35,0.41,0.43]},
  {"name":"WAREHOUSE","desc":"SYMMETRICAL ARENA, CONTAINERS","size":48,"fog":[0.7,0.81,0.87],"ground":[0.72,0.69,0.6],"wall":[0.57,0.56,0.5],"roof":[0.35,0.38,0.39]},
  {"name":"OLD TOWN","desc":"MARKET SQUARE, ALLEYS AND TOWNHOUSES","size":72,"fog":[0.68,0.79,0.89],"ground":[0.54,0.49,0.4],"wall":[0.78,0.66,0.49],"roof":[0.47,0.26,0.19]},
  {"name":"RAIL YARD","desc":"FREIGHT TRAINS, PLATFORMS AND SIGNAL TOWERS","size":80,"fog":[0.63,0.75,0.83],"ground":[0.43,0.46,0.43],"wall":[0.54,0.59,0.62],"roof":[0.23,0.29,0.33]},
  {"name":"OASIS","desc":"DESERT VILLAGE, PALMS AND CANALS","size":72,"fog":[0.77,0.84,0.9],"ground":[0.78,0.68,0.43],"wall":[0.85,0.71,0.46],"roof":[0.55,0.38,0.23]},
  {"name":"ALPINE","desc":"SNOWY CABINS, ROCKY RIDGES AND FOREST","size":80,"fog":[0.7,0.8,0.9],"ground":[0.83,0.87,0.89],"wall":[0.64,0.68,0.71],"roof":[0.27,0.38,0.45]},
  , // Reserved network ID
  , // Reserved network ID
  {"name":"RIVERSIDE","desc":"RESIDENTIAL DISTRICT, ACCESSIBLE APARTMENTS AND ROOFTOPS","size":80,"fog":[0.66,0.78,0.89],"ground":[0.4,0.53,0.31],"wall":[0.77,0.73,0.65],"roof":[0.32,0.35,0.37]},
  {"name":"SANDGATE","desc":"DESERT CORRIDORS AND TWO COURTYARDS","size":96,"fog":[0.64,0.78,0.88],"ground":[0.78,0.68,0.43],"wall":[0.7,0.65,0.55],"roof":[0.36,0.39,0.42]},
  {"name":"MIRAGE COURT","desc":"MARKET, PALACE AND CENTRAL LANE","size":96,"fog":[0.64,0.78,0.88],"ground":[0.76,0.64,0.47],"wall":[0.7,0.65,0.55],"roof":[0.36,0.39,0.42]},
  , // Reserved network ID
  {"name":"DEAD MALL","desc":"ABANDONED SHOPPING COMPLEX","size":72,"fog":[0.64,0.78,0.88],"ground":[0.4,0.44,0.47],"wall":[0.7,0.65,0.55],"roof":[0.36,0.39,0.42]},
  {"name":"QUARANTINE","desc":"FENCED RESEARCH COMPOUND","size":80,"fog":[0.64,0.78,0.88],"ground":[0.43,0.47,0.43],"wall":[0.7,0.65,0.55],"roof":[0.36,0.39,0.42]},
  {"name":"IRON VALLEY","desc":"LARGE OPEN TERRAIN AND FORWARD BASES","size":128,"fog":[0.64,0.78,0.88],"ground":[0.49,0.59,0.32],"wall":[0.7,0.65,0.55],"roof":[0.36,0.39,0.42]},
  {"name":"AIRFIELD","desc":"RUNWAYS, HANGARS AND OPEN APPROACHES","size":128,"fog":[0.64,0.78,0.88],"ground":[0.44,0.49,0.44],"wall":[0.7,0.65,0.55],"roof":[0.36,0.39,0.42]},
  , // Reserved network ID
  {"name":"SUNSTONE RUINS","desc":"TERRACED RUINS AND A SUNKEN COURTYARD","size":96,"fog":[0.66,0.79,0.88],"ground":[0.7,0.63,0.43],"wall":[0.65,0.6,0.49],"roof":[0.35,0.4,0.44]},
  {"name":"FROST RIDGE","desc":"MOUNTAIN PASSES AND TIMBER SHELTERS","size":112,"fog":[0.66,0.79,0.88],"ground":[0.78,0.82,0.86],"wall":[0.65,0.6,0.49],"roof":[0.35,0.4,0.44]},
  {"name":"REACTOR YARD","desc":"DEFENSIVE PERIMETER AND MAINTENANCE LANES","size":80,"fog":[0.66,0.79,0.88],"ground":[0.45,0.49,0.46],"wall":[0.65,0.6,0.49],"roof":[0.35,0.4,0.44]},
  {"name":"MARKET QUARTER","desc":"TOWN SQUARE, APARTMENTS AND PASSAGES","size":88,"fog":[0.65,0.78,0.88],"ground":[0.48,0.55,0.36],"wall":[0.7,0.66,0.58],"roof":[0.33,0.36,0.39]},
  {"name":"PINE VALLEY","desc":"WOODLAND CABINS AND WINDING TRAILS","size":96,"fog":[0.65,0.78,0.88],"ground":[0.34,0.53,0.27],"wall":[0.7,0.66,0.58],"roof":[0.33,0.36,0.39]},
  {"name":"METRO DISTRICT","desc":"CITY AVENUES AND STATION HALLS","size":104,"fog":[0.65,0.78,0.88],"ground":[0.48,0.49,0.46],"wall":[0.7,0.66,0.58],"roof":[0.33,0.36,0.39]},
  , // Reserved network ID
  {"name":"HIGHLAND VILLAGE","desc":"HILLSIDE HOUSES AND STONE TERRACES","size":88,"fog":[0.65,0.78,0.88],"ground":[0.4,0.55,0.3],"wall":[0.7,0.66,0.58],"roof":[0.33,0.36,0.39]},
  {"name":"GARDEN ESTATE","desc":"VILLA, ORCHARDS AND GARDEN WALLS","size":80,"fog":[0.65,0.78,0.88],"ground":[0.37,0.57,0.28],"wall":[0.7,0.66,0.58],"roof":[0.33,0.36,0.39]},
  {"name":"INDUSTRIAL PARK","desc":"FACTORY HALLS AND RAIL YARD","size":96,"fog":[0.65,0.78,0.88],"ground":[0.5,0.51,0.46],"wall":[0.7,0.66,0.58],"roof":[0.33,0.36,0.39]},
  {"name":"SNOW VILLAGE","desc":"SNOWY CABINS AND PINE GROVES","size":88,"fog":[0.65,0.78,0.88],"ground":[0.8,0.85,0.88],"wall":[0.7,0.66,0.58],"roof":[0.33,0.36,0.39]},
  , // Reserved network ID
  {"name":"CITY 13","desc":"SUMMER CITY, APARTMENT BLOCKS AND CENTRAL PARK","size":144,"fog":[0.62,0.78,0.88],"ground":[0.38,0.58,0.27],"wall":[0.68,0.69,0.65],"roof":[0.31,0.35,0.39]},
  {"name":"GREEN DISTRICT","desc":"LARGE PARK DISTRICT WITH VILLAS AND AVENUES","size":128,"fog":[0.62,0.78,0.88],"ground":[0.39,0.57,0.28],"wall":[0.68,0.69,0.65],"roof":[0.31,0.35,0.39]},
  , // Reserved network ID
  {"name":"SANDSTONE PASS","desc":"DESERT CANYON WITH STAGGERED DEFENSIVE WALLS","size":80,"fog":[0.65,0.78,0.88],"ground":[0.73,0.61,0.4],"wall":[0.77,0.65,0.47],"roof":[0.48,0.39,0.29]},
  , // Reserved network ID
  {"name":"CANAL FORT","desc":"FOUR FORTIFIED QUARTERS AND A CENTRAL CROSSING","size":112,"fog":[0.65,0.78,0.88],"ground":[0.42,0.48,0.43],"wall":[0.58,0.61,0.6],"roof":[0.29,0.35,0.39]},
  {"name":"OBSERVATORY","desc":"MOUNTAIN RESEARCH STATION AND OBSERVATION PLATFORMS","size":96,"fog":[0.65,0.78,0.88],"ground":[0.47,0.55,0.49],"wall":[0.63,0.69,0.7],"roof":[0.33,0.39,0.44]},
  {"name":"FREIGHT TERMINAL","desc":"CARGO LANES, LOADING PLATFORMS AND WAREHOUSES","size":96,"fog":[0.65,0.78,0.88],"ground":[0.48,0.49,0.46],"wall":[0.58,0.6,0.64],"roof":[0.33,0.36,0.38]},
  {"name":"EMERGENCY BUNKER","desc":"DEFENSIVE SHELTERS AROUND AN EVACUATION COURTYARD","size":80,"fog":[0.65,0.78,0.88],"ground":[0.39,0.43,0.39],"wall":[0.49,0.53,0.49],"roof":[0.26,0.32,0.34]},
  {"name":"FROZEN LAB","desc":"SNOWY RESEARCH BASE WITH COVERED PASSAGES","size":80,"fog":[0.65,0.78,0.88],"ground":[0.78,0.85,0.88],"wall":[0.63,0.75,0.79],"roof":[0.31,0.45,0.53]},
  {"name":"ABANDONED HOSPITAL","desc":"MEDICAL WINGS AND ESCAPE ROUTES","size":88,"fog":[0.65,0.78,0.88],"ground":[0.46,0.5,0.44],"wall":[0.72,0.73,0.67],"roof":[0.39,0.4,0.41]},
  {"name":"OLD BAZAAR","desc":"MARKET STALLS, NARROW LANES AND SHELTERED COURTYARDS","size":88,"fog":[0.65,0.78,0.88],"ground":[0.65,0.55,0.38],"wall":[0.76,0.65,0.48],"roof":[0.49,0.37,0.29]},
  , // Reserved network ID
  {"name":"AMBER SANCTUARY","desc":"SANDSTONE GALLERIES, BROKEN ARCHES AND SUNKEN COURT","size":96,"fog":[0.68,0.79,0.88],"ground":[0.78,0.66,0.43],"wall":[0.68,0.66,0.61],"roof":[0.3,0.35,0.4]},
  {"name":"ORCHARD DEPOT","desc":"ORCHARD PATHS, BRICK DEPOT AND ELEVATED LOADING PLATFORMS","size":80,"fog":[0.68,0.79,0.88],"ground":[0.38,0.55,0.31],"wall":[0.68,0.66,0.61],"roof":[0.3,0.35,0.4]},
  {"name":"NORTH RIDGE","desc":"SNOWBOUND COMMUNICATION BUNKER AND BRANCHING TRENCHES","size":96,"fog":[0.68,0.79,0.88],"ground":[0.82,0.86,0.88],"wall":[0.68,0.66,0.61],"roof":[0.3,0.35,0.4]},
  {"name":"FLOODED ARCHIPELAGO","desc":"FOUR ISLAND BASES, LINKED DOCKS, SUBMERGED SANDBARS AND A RUINED PORT","size":176,"fog":[0.65,0.8,0.89],"ground":[0.79,0.7,0.46],"wall":[0.72,0.73,0.69],"roof":[0.26,0.31,0.35]},
 ];
const mapNamesUk = [
  "ДЕПО",
  "ПОЛЯРНА БАЗА",
  "КАР’ЄР",
  "ЦИТАДЕЛЬ",
  "ПОРТ",
  "ОСІННІЙ ЛІС",
  "ФОРПОСТ",
  "ТЕРМІНАЛ",
  "МІСЬКИЙ КВАРТАЛ",
  "МАЄТОК",
  "РУБІЖ",
  "СКЛАД",
  "СТАРЕ МІСТО",
  "ЗАЛІЗНИЧНИЙ ВУЗОЛ",
  "ОАЗА",
  "АЛЬПИ",
  , // Reserved network ID
  , // Reserved network ID
  "НАБЕРЕЖНА",
  "ПІЩАНА БРАМА",
  "ДВІР МІРАЖУ",
  , // Reserved network ID
  "ПОКИНУТИЙ ТЦ",
  "КАРАНТИН",
  "ЗАЛІЗНА ДОЛИНА",
  "АЕРОДРОМ",
  , // Reserved network ID
  "СОНЯЧНІ РУЇНИ",
  "МОРОЗНИЙ ХРЕБЕТ",
  "РЕАКТОРНИЙ ДВІР",
  "РИНКОВИЙ КВАРТАЛ",
  "СОСНОВА ДОЛИНА",
  "РАЙОН МЕТРО",
  , // Reserved network ID
  "ГІРСЬКЕ СЕЛИЩЕ",
  "САДОВИЙ МАЄТОК",
  "ПРОМИСЛОВИЙ ПАРК",
  "СНІЖНЕ СЕЛИЩЕ",
  , // Reserved network ID
  "МІСТО 13",
  "ЗЕЛЕНИЙ РАЙОН",
  , // Reserved network ID
  "ПІСКОВИЙ ПЕРЕВАЛ",
  , // Reserved network ID
  "КАНАЛЬНА ФОРТЕЦЯ",
  "ОБСЕРВАТОРІЯ",
  "ВАНТАЖНИЙ ТЕРМІНАЛ",
  "АВАРІЙНИЙ БУНКЕР",
  "КРИЖАНА ЛАБОРАТОРІЯ",
  "ПОКИНУТА ЛІКАРНЯ",
  "СТАРИЙ БАЗАР",
  , // Reserved network ID
  "БУРШТИНОВЕ СВЯТИЛИЩЕ",
  "САДОВА СТАНЦІЯ",
  "ПІВНІЧНИЙ РУБІЖ",
  "ЗАТОПЛЕНИЙ АРХІПЕЛАГ",
 ];
const mapFileNames = [
  "depot",
  "polar",
  "quarry",
  "citadel",
  "port",
  "autumn-forest",
  "outpost",
  "terminal",
  "city-block",
  "mansion",
  "frontier",
  "warehouse",
  "old-town",
  "rail-yard",
  "oasis",
  "alpine",
  , // Reserved network ID
  , // Reserved network ID
  "riverside",
  "sandgate",
  "mirage-court",
  , // Reserved network ID
  "dead-mall",
  "quarantine",
  "iron-valley",
  "airfield",
  , // Reserved network ID
  "sunstone-ruins",
  "frost-ridge",
  "reactor-yard",
  "market-quarter",
  "pine-valley",
  "metro-district",
  , // Reserved network ID
  "highland-village",
  "garden-estate",
  "industrial-park",
  "snow-village",
  , // Reserved network ID
  "city-13",
  "green-district",
  , // Reserved network ID
  "sandstone-pass",
  , // Reserved network ID
  "canal-fort",
  "observatory",
  "freight-terminal",
  "emergency-bunker",
  "frozen-lab",
  "abandoned-hospital",
  "old-bazaar",
  , // Reserved network ID
  "amber-sanctuary",
  "orchard-depot",
  "north-ridge",
  "flooded-archipelago",
 ];
const mapLighting = [
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":true,"sun":[-0.72,0.48,0.48],"dayFogOverride":[0.76,0.83,0.9],"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":true,"sun":[-0.72,0.48,0.48],"dayFogOverride":[0.76,0.83,0.9],"nightFog":[0.09,0.13,0.21]},
  , // Reserved network ID
  , // Reserved network ID
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  , // Reserved network ID
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  , // Reserved network ID
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":true,"sun":[-0.72,0.48,0.48],"dayFogOverride":[0.76,0.83,0.9],"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  , // Reserved network ID
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":true,"sun":[-0.72,0.48,0.48],"dayFogOverride":[0.76,0.83,0.9],"nightFog":[0.09,0.13,0.21]},
  , // Reserved network ID
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  , // Reserved network ID
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  , // Reserved network ID
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":true,"sun":[-0.72,0.48,0.48],"dayFogOverride":[0.76,0.83,0.9],"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  , // Reserved network ID
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
  {"winter":true,"sun":[-0.72,0.48,0.48],"dayFogOverride":[0.76,0.83,0.9],"nightFog":[0.09,0.13,0.21]},
  {"winter":false,"sun":[-0.48,0.82,0.35],"dayFogOverride":null,"nightFog":[0.09,0.13,0.21]},
 ];
// Кінець мережевого каталогу.
function mapAsset(i, ext) {
  const name = mapFileNames[Number(i)];
  if (!name || ext !== 'webp') throw Error('Invalid map preview asset');
  return 'game/maps/' + name + '/preview.' + ext + '?v=' + GAME_BUILD_VERSION;
}
function getMapName(i) {
  return typeof gameLanguage !== 'undefined' && gameLanguage === 'uk'
    ? mapNamesUk[i] || mapDefs[i]?.name || '—'
    : mapDefs[i]?.name || '—';
}
// Єдині назви режимів для інтерфейсу. Старі ключі історії та мережі не змінюються.
function getModeName(i) {
  const pair = modeLabels[Number(i)];
  if (!pair) return '—';
  return typeof gameLanguage !== 'undefined' && gameLanguage === 'uk' ? pair[1] : (window.translateUiText?.(pair[0]) ?? pair[0]);
}
// Локалізуємо лише системні сервери, а не назви, які ввели гравці.
function getServerDisplayName(room) {
  if (!room) return '—';
  if (!room.official || !String(room.id || '').startsWith('official-')) return room.name || '—';
  const match = String(room.name || '').match(/#(\d+)\s*$/);
  const n = Number.isInteger(room.number) && room.number > 0 ? room.number : (match ? Number(match[1]) : null);
  return getModeName(room.mode) + (room.region ? ' ' + room.region : '') + (n ? ' #' + n : '');
}
function getServerMapName(room) {
  return getMapName(room?.map);
}
// Кожна публічна карта належить рівно одному режиму; великі карти розділені між Битвою та Захопленням.
// Полігон — службове повторне використання малої арени, не публічний режим.
const mapSize = i => mapDefs[Number(i)]?.size || 0;
function nightMode(mode) {
  return Number(mode) === 3 || Number(mode) === 5;
}
function mapPreviewAsset(i, mode) {
  const n = Number(i),
    file = mapAsset(n, 'webp');
  return nightMode(mode) && (mapsByGameMode[3].includes(n) || mapsByGameMode[5].includes(n))
    ? file.replace('.webp?', '.night.webp?')
    : file;
}
function nextRotationMap(mode, map) {
  const rotation = mapsByGameMode[mode];
  if (!rotation?.length) return map;
  return rotation[(rotation.indexOf(map) + 1) % rotation.length];
}

// Стан активної карти та кеш карт.

const bundledMapCache = new Map(),
  bundledMapRequests = new Map();
let mapIndex = 11,
  modeIndex = 0,
  palette = [],
  dirty = true;
