// Характеристики спорядження, стан категорій, ідентифікація матчу та вибір елементів каталогу.

'use strict';


function protectionTierBadge(id) {
  const n = protectionSegments(id),
    box = nodeEquipmentCatalog('span', undefined, 'protectionTierBadge');
  box.setAttribute('aria-label', deploymentText("PROTECTION SEGMENTS: ", "СЕГМЕНТИ ЗАХИСТУ: ") + n);
  for (let i = 0; i < 3; i++) {
    const cell = nodeEquipmentCatalog('i');
    cell.classList.toggle('filled', i < n);
    box.append(cell);
  }
  return box;
}
// Мобільність — номінальна швидкість ходьби з вибраним предметом у руках,
// без броні, бігу, присідання, прицілювання та іншого ситуативного впливу.
// Використовуємо ту саму функцію класу, що прогнозування й симуляція бою.
function equipmentMobilitySpeed(kind, k, role = 'assault') {
  const slot = kind === 'primary' && Object.hasOwn(classes, k) ? 1
    : kind === 'side' && Object.hasOwn(sideCatalog, k) ? 2
    : kind === 'knife' && Object.hasOwn(knifeNames, k) ? (k === 'bx06' ? 7 : 4)
    : kind === 'grenade' && k !== 'none' && Object.hasOwn(grenadeTypes, k) ? 6
    : kind === 'special' && (isMine(k) || isLauncher(k)) ? 8
    : null;
  if (slot === null) return null;
  const movement = classMovementFor({ cls: kind === 'primary' ? k : (role || 'assault') });
  return movement.heldSpeed(slot, kind === 'primary' ? classes[k].speed : undefined,
    kind === 'side' ? k : undefined, kind === 'special' ? k : undefined);
}
const equipmentMobilityLabel = () => gameLanguage === 'uk' ? 'МОБІЛЬНІСТЬ' : localize('MOBILITY');
function formatEquipmentMobility(speed) {
  if (!Number.isFinite(speed)) return '—';
  const number = new Intl.NumberFormat(gameLanguage, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(speed);
  return number + ' ' + (gameLanguage === 'uk' ? 'БЛ/С' : localize('BLK/S'));
}
function equipmentMobilityRow(kind, k, role) {
  const value = equipmentMobilitySpeed(kind, k, role);
  if (!Number.isFinite(value)) return [];
  // Одна шкала для всіх предметів: верхня межа — найбільша фактична
  // номінальна швидкість доступного предмета, округлена вгору для читабельності.
  let max = value;
  for (const id of Object.keys(classes)) max = Math.max(max, equipmentMobilitySpeed('primary', id));
  for (const r of Object.keys(classDefinitions)) {
    for (const [type, items] of [
      ['side', sideCatalog], ['knife', knifeNames], ['grenade', grenadeTypes],
      ['special', mineTypes], ['special', heavyTypes]
    ]) {
      for (const id of Object.keys(items)) max = Math.max(max, equipmentMobilitySpeed(type, id, r) ?? 0);
    }
  }
  return [[equipmentMobilityLabel(), value, Math.ceil(max), 'blocksPerSecond', 'movement']];
}
// Спільні характеристики магазину і бойового спорядження; ключ не залежить від мови.
function equipmentStatRows(kind, k, base = 0, role = null) {
  const t = deploymentText,
    seconds = (v) => v.toFixed(2) + (gameLanguage === 'uk' ? 'С' : 'S');
  const row = (key, en, uk, value, max, unit) => [t(en, uk), value, max, unit, key];
  if (kind === 'primary' || kind === 'side') {
    const primary = kind === 'primary',
      c = primary ? combatStats(k, classes) : sideCatalog[k],
      gun = primary ? classes[k].gun : k;
    return [
      row('damage', "DAMAGE", "ШКОДА", c.dmg, 100),
      row('range', "RANGE", "ДАЛЬНІСТЬ", c.range, 120, 'blocks'),
      row('capacity', "MAGAZINE", "МАГАЗИН", c.cap, 100),
      row('reserve', "RESERVE", "ЗАПАС", c.reserve ?? c.cap * 4, 400),
      row('rate', "FIRE RATE", "ТЕМП СТРІЛЬБИ", Math.round(60 / c.rate) + ' RPM'),
      row('reload', "RELOAD TIME", "ПЕРЕЗАРЯДКА", seconds(reloadDurationSeconds(gun, false))),
      ...equipmentMobilityRow(kind, k, role),
      ...(primary ? [row('class', "CLASS", "КЛАС", t(...roleNames[roleKey(k)]))] : [])
    ];
  }
  if (kind === 'knife') {
    const m = meleeRules(k === 'bx06' ? 7 : 4, false, k);
    return [
      row('damage', "DAMAGE", "ШКОДА", m.damage, 100),
      row('range', "ATTACK REACH", "ДАЛЬНІСТЬ УДАРУ", m.range, 5, 'blocks'),
      row(
        'blockReach',
        "BLOCK BREAKING REACH", "ДАЛЬНІСТЬ РУЙНУВАННЯ БЛОКІВ",
        meleeBlockReach(m),
        5,
        'blocks'
      ),
      row('interval', "ATTACK INTERVAL", "ІНТЕРВАЛ АТАКИ", seconds(m.cool)),
      ...equipmentMobilityRow(kind, k, role)
    ];
  }
  if ((kind === 'grenade' && k !== 'none') || (kind === 'special' && (isMine(k) || isLauncher(k)))) {
    const m = kind === 'grenade' ? grenadeTypes[grenadeKey(k)] : mineTypes[k] || heavyTypes[k];
    return [
      row('damage', "MAX DAMAGE BEFORE ARMOR (HP)", "МАКС. ШКОДА ДО БРОНІ (HP)", m.damage, 260),
      row(
        'radius',
        kind === 'grenade' ? 'EFFECT RADIUS' : 'BLAST RADIUS',
        kind === 'grenade' ? 'РАДІУС ДІЇ' : 'РАДІУС ВИБУХУ',
        m.radius,
        12,
        'blocks'
      ),
      row('destruction', "BLOCK DESTRUCTION CAP", "ЛІМІТ РУЙНУВАННЯ БЛОКІВ", m.blocks, 108),
      ...equipmentMobilityRow(kind, k, role),
      ...(kind === 'special' && isLauncher(k)
        ? [row('charges', "CHARGES PER LIFE", "ЗАРЯДІВ НА ЖИТТЯ", m.capacity)]
        : [])
    ];
  }
  if (kind === 'helmet' || kind === 'vest') {
    const o = protectionCatalog[kind][k] || protectionCatalog[kind].none;
    return [
      kind === 'helmet'
        ? row('durability', "DURABILITY SEGMENTS", "СЕГМЕНТИ МІЦНОСТІ", o.charges ?? 0)
        : row('armor', "ARMOR CAPACITY", "ЗАПАС БРОНІ", Math.round(base * o.capacity), 100),
      row('absorption', "ABSORPTION", "ПОГЛИНАННЯ", Math.round(o.block * 100) + '%'),
      row('movement', "MOVEMENT", "ШВИДКІСТЬ", Math.round(o.speed * 100) + '%')
    ];
  }
  return [];
}
function deploymentItemStats(parent, title, rows) {
  const section = nodeEquipmentCatalog('section', undefined, 'deploymentItemStats');
  section.append(nodeEquipmentCatalog('h4', title, 'deploymentStatsTitle'));
  for (const [label, value, max, unit, key] of rows) {
    const row = nodeEquipmentCatalog('div', undefined, 'stat');
    row.dataset.stat = key || 'neutral';
    const hasBar = Number.isFinite(max) && max > 0 && Number.isFinite(value);
    row.classList.toggle('deploymentStatTextOnly', !hasBar);
    row.append(nodeEquipmentCatalog('span', label, 'deploymentStatLabel'));
    if (hasBar) {
      const rail = nodeEquipmentCatalog('i', undefined, 'statRail'),
        fill = nodeEquipmentCatalog('i');
      fill.style.width = clamp((value / max) * 100, 0, 100) + '%';
      rail.setAttribute('aria-hidden', 'true');
      rail.append(fill);
      row.append(rail);
    }
    row.append(
      nodeEquipmentCatalog(
        'b',
        value == null ? '—' : unit === 'blocks' ? formatBlockDistance(value) : unit === 'blocksPerSecond' ? formatEquipmentMobility(value) : String(value),
        'deploymentStatValue'
      )
    );
    section.append(row);
  }
  parent.append(section);
  return section;
}
// Спільне оформлення режиму й карти у виборі спорядження та результатах.
function paintMatchIdentity(meta, modeIndex, map) {
  const name = getModeName(modeIndex),
    key = [modeIndex, map, name].join(':');
  if (meta.dataset.key === key && meta.querySelector('.deploymentMatchMode')) return;
  meta.dataset.key = key;
  const mode = nodeEquipmentCatalog('div', undefined, 'deploymentMatchMode');
  if (window.menuIcon) mode.append(window.menuIcon(modeIndex));
  mode.append(nodeEquipmentCatalog('span', name, 'deploymentMatchModeLabel'));
  meta.replaceChildren(mode, nodeEquipmentCatalog('strong', map, 'deploymentMatchMap'));
}
function paintDeploymentMatch(top) {
  let meta = top.querySelector('.deploymentMatchIdentity');
  if (!meta) {
    meta = nodeEquipmentCatalog('div', undefined, 'deploymentMatchIdentity');
    top.querySelector('small')?.remove();
    top.append(meta);
  }
  paintMatchIdentity(meta, modeIndex, getMapName(mapIndex));
}
function paintDeploymentPreparation() {
  const mode = teamUI.querySelector('.deploymentMatchMode');
  if (!mode) return;
  let clock = mode.querySelector('.deploymentPreparation');
  if (!netActive || onlineRoundPhase !== 'countdown') {
    clock?.remove();
    return;
  }
  if (!clock) {
    clock = nodeEquipmentCatalog('span', '', 'deploymentPreparation');
    mode.append(clock);
  }
  const value = serverRules.clock(onlineStartCountdown);
  if (clock.textContent !== value) {
    clock.textContent = value;
    clock.title = onlinePreparationLabel(modeIndex, 'countdown');
  }
}
function panelDeploymentMenu(d, title) {
  const p = nodeEquipmentCatalog('section', undefined, 'deployDeploymentMenu');
  const top = nodeEquipmentCatalog('header', undefined, 'headDeploymentMenu');
  top.append(
    nodeEquipmentCatalog('h2', title, 'ui-deploymentMenu-panelDeploymentMenu-top-h2'),
    nodeEquipmentCatalog(
      'small',
      getMapName(mapIndex) + ' — ' + getModeName(modeIndex),
      'ui-deploymentMenu-panelDeploymentMenu-top-small'
    )
  );
  p.append(top);
  return p;
}

let categoryDeploymentMenu = 'primary';

function deploymentWeaponLook(d, id, k) {
  const primary = id === 'primary',
    key = primary ? 'k' : 'side',
    prop = primary ? 'optic116' : 'sideOptic116',
    finish = primary ? 'finish' : 'sideFinish';
  return d[key] === k
    ? shopValidatedWeaponLook(id, k, { optic: d[prop], finish: d[finish] })
    : d.catalogMatchmakingMenu?.[id + ':' + k]
      ? shopValidatedWeaponLook(id, k, d.catalogMatchmakingMenu[id + ':' + k])
      : shopSavedWeaponLook(id, k);
}
function selectCatalog(d, id, k) {
  const primary = id === 'primary',
    side = id === 'side';
  if (primary || side) {
    if (d[primary ? 'k' : 'side'] === k) return;
    const prop = primary ? 'optic116' : 'sideOptic116',
      finish = primary ? 'finish' : 'sideFinish',
      key = primary ? 'k' : 'side',
      memo = d.catalogMatchmakingMenu || (d.catalogMatchmakingMenu = Object.create(null));
    memo[id + ':' + d[key]] = { optic: d[prop], finish: d[finish] };
    const next = deploymentWeaponLook(d, id, k);
    d[prop] = next.optic;
    d[finish] = next.finish;
    d[key] = k;
  } else d[{ knife: 'knife', grenade: 'grenadeKind', special: 'specialKind' }[id]] = k;
}
function singleTeam() {
  return [3, TRAINING_MODE_ID, 5].includes(modeIndex) || modes[modeIndex].teams === 1;
}

function opticPreview(mesh, kind) {
  const parts = mesh.filter(g => g.sightSprintEffect);
  if (kind !== 'iron' || parts.length < 2) return parts;
  // Для іконки зближуємо лише дві групи деталей, не змінюючи самих моделей.
  const sorted = [...parts].sort((a,b) => a.x+a.w/2-b.x-b.w/2);
  let split = 0, gap = 0;
  for (let i=1;i<sorted.length;i++) {
    const distance = sorted[i].x+sorted[i].w/2-sorted[i-1].x-sorted[i-1].w/2;
    if (distance > gap) { split=i; gap=distance; }
  }
  if (!split) return parts;
  const rear = sorted.slice(0,split), front = sorted.slice(split);
  const rearRight = Math.max(...rear.map(g=>g.x+g.w));
  const frontLeft = Math.min(...front.map(g=>g.x));
  const size = Math.max(...parts.map(g=>Math.max(g.w,g.h,g.d)));
  const shift = Math.max(0,frontLeft-rearRight-size*.48);
  if (!shift) return parts;
  const frontSet = new Set(front);
  return parts.map(g=>frontSet.has(g)?{...g,x:g.x-shift}:g);
}


