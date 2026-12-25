// Вибір команди, класу та спорядження: картки, категорії, панель деталей і кнопки розгортання.

'use strict';

// Акцент автовибору визначається самим пунктом, не прогнозованою командою.
const deploymentAutoAccent = '#ffb431';
function deploymentAccentColor(team) {
  return team === -1 ? deploymentAutoAccent : (teams[team]?.hex || deploymentAutoAccent);
}
function updateDeploymentAccent(team) {
  teamUI.style.setProperty('--deployment-accent', deploymentAccentColor(team));
}
function renderTeamSwitch(d) {
  updateDeploymentAccent(d.team);
  const count = modes[modeIndex].teams,
    counts = deploymentCounts(count);
  const previous = teamUI.querySelector('.deploymentTeamOnly');
  if (previous?.deploymentState === d) {
    for (const card of previous.querySelectorAll('.teamSelectionChip')) {
      const i = Number(card.dataset.team),
        current = i === player.team,
        full = isDeploymentTeamFull(i, counts),
        selected = i === d.team;
      card.disabled = current || full;
      card.style.setProperty('--sideDeploymentMenu', deploymentAccentColor(i));
      card.classList.toggle('selected', selected);
      card.setAttribute('aria-pressed', String(selected));
      card.querySelector('.teamChipPlayerCount').textContent = counts[i] + ' ' + deploymentText("PLAYERS", "ГРАВЦІВ");
      card.querySelector('.teamChipScore').textContent = current
        ? deploymentText("CURRENT TEAM", "ВАША КОМАНДА")
        : full
          ? deploymentText("FULL", "ЗАПОВНЕНО")
          : deploymentText("SCORE: ", "РАХУНОК: ") + (scores?.[i] || 0);
    }
    previous.querySelector('.primaryDeploymentMenu').disabled =
      d.team === player.team || isDeploymentTeamFull(d.team, counts);
    return;
  }
  const p = panelDeploymentMenu(d, deploymentText("CHANGE TEAM", "ЗМІНИТИ КОМАНДУ"));
  p.deploymentState = d;
  p.classList.add('deploymentTeamOnly');
  paintDeploymentMatch(p.querySelector('.headDeploymentMenu'));
  const grid = nodeEquipmentCatalog('div', undefined, 'deploymentTeamBar');
  grid.style.setProperty('--team-cols', count);
  for (let i = 0; i < count; i++) {
    const full = isDeploymentTeamFull(i, counts),
      current = i === player.team,
      selected = i === d.team;
    const card = buttonEquipmentCatalog(
      '',
      () => {
        if (!teamWaiting && i !== player.team && !isDeploymentTeamFull(i, deploymentCounts(count))) {
          d.team = i;
          renderDeploy();
        }
      },
      full || current
    );
    card.className = 'teamSelectionChip';
    card.dataset.team = i;
    card.style.setProperty('--sideDeploymentMenu', deploymentAccentColor(i));
    card.classList.toggle('selected', selected);
    card.setAttribute('aria-pressed', String(selected));
    card.append(
      nodeEquipmentCatalog('strong', deploymentText(...teamNames[i]), 'teamChipTitle'),
      nodeEquipmentCatalog('span', counts[i] + ' ' + deploymentText("PLAYERS", "ГРАВЦІВ"), 'teamChipPlayerCount'),
      nodeEquipmentCatalog(
        'small',
        current
          ? deploymentText("CURRENT TEAM", "ВАША КОМАНДА")
          : full
            ? deploymentText("FULL", "ЗАПОВНЕНО")
            : deploymentText("SCORE: ", "РАХУНОК: ") + (scores?.[i] || 0),
        'teamChipScore'
      )
    );
    grid.append(card);
  }
  p.append(grid);
  const note = nodeEquipmentCatalog(
    'p',
    deploymentText(
      "CHANGING TEAMS ELIMINATES YOUR CURRENT CHARACTER. YOU WILL RESPAWN AFTER 30 SECONDS.",
      "ЗМІНА КОМАНДИ ПРИЗВЕДЕ ДО ЗАГИБЕЛІ. ВИ ВІДРОДИТЕСЬ ЧЕРЕЗ 30 СЕКУНД."
    ),
    'deploymentTeamSwitchNote'
  );
  p.append(note);
  const footer = nodeEquipmentCatalog('footer', undefined, 'actionsDeploymentMenu'),
    info = nodeEquipmentCatalog('span', '', 'deploy-infoTeamScoreboard');
  info.id = 'teamStatus';
  const apply = buttonEquipmentCatalog(
    deploymentText('CHANGE TEAM', 'ЗМІНИТИ КОМАНДУ'),
    () => commitDeployment(d, apply, info),
    d.team === player.team || isDeploymentTeamFull(d.team, counts)
  );
  apply.className = 'primaryDeploymentMenu';
  footer.append(
    buttonEquipmentCatalog(
      deploymentText('BACK TO BATTLE', 'ПОВЕРНУТИСЯ ДО БОЮ'),
      () => !teamWaiting && closeBattleRedeploy()
    ),
    info,
    apply
  );
  p.append(footer);
  teamUI.replaceChildren(p);
}
// Зберігаємо живий DOM і пікселі полотен. Вибір оновлює атрибути, текст і геометрію лише зачеплених прев'ю. Прокручування й фокус залишаються на тих самих вузлах.
function patchDeployment(old, fresh) {
  if (old.nodeType !== fresh.nodeType || old.nodeName !== fresh.nodeName) {
    old.replaceWith(fresh);
    return;
  }
  if (old.nodeType === 3) {
    if (old.data !== fresh.data) old.data = fresh.data;
    return;
  }
  if (old.nodeType !== 1) return;
  if (old.tagName === 'CANVAS') {
    if (fresh.dataset.previewRenderKey && old.dataset.previewRenderKey !== fresh.dataset.previewRenderKey) {
      old.dataset.previewRenderKey = fresh.dataset.previewRenderKey;
      old.previewOrbitGeometryProvider = fresh.previewOrbitGeometryProvider;
      for (const entry of deploymentOrbitActive.values()) if (entry.canvas === old) entry.refresh();
    }
    return;
  }
  if (old.tagName === 'IMG' && fresh.deploymentThumbnailState) {
    const t = fresh.deploymentThumbnailState;
    if (t.key === null || old.deploymentThumbnailState?.key !== t.key) queueDeployThumb(old, t.make, t.priority, t.rawKey);
    else if (old.dataset.equipmentIconState === 'failed') queueDeployThumb(old, t.make, t.priority, t.rawKey);
    return;
  }
  // Прямі зображення блоків теж можуть ще чекати декодування під час оновлення DOM.
  if (old.tagName === 'IMG' && fresh.equipmentIconReady) {
    const key = fresh.dataset.equipmentIconKey;
    if (!key || old.dataset.equipmentIconKey !== key || old.dataset.equipmentIconState === 'failed') {
      old.deploymentThumbnailState = null;
      paintIcon(old, equipmentIconURL(fresh));
    }
    for (const attr of [...fresh.attributes])
      if (!['src', 'data-equipment-icon-state'].includes(attr.name) && old.getAttribute(attr.name) !== attr.value)
        old.setAttribute(attr.name, attr.value);
    return;
  }
  for (const attr of [...old.attributes]) if (!fresh.hasAttribute(attr.name)) old.removeAttribute(attr.name);
  for (const attr of [...fresh.attributes])
    if (old.getAttribute(attr.name) !== attr.value) old.setAttribute(attr.name, attr.value);
  if (old.onclick !== fresh.onclick) old.onclick = fresh.onclick;
  const before = [...old.childNodes],
    after = [...fresh.childNodes];
  for (let i = 0; i < after.length; i++) {
    if (before[i]) patchDeployment(before[i], after[i]);
    else old.append(after[i]);
  }
  for (let i = after.length; i < before.length; i++) before[i].remove();
}
function equippedBadge(parent, selected) {
  if (selected)
    parent.append(nodeEquipmentCatalog('small', deploymentText("EQUIPPED", "ЕКІПІРОВАНО"), 'equippedItemStatus'));
}
// Клас/категорія — окрема сторінка, а оновлення того самого комплекту — ні.
function freshDeploymentNavigation(panel, d, category) {
  const key = JSON.stringify([d.role, category]);
  if (panel.dataset.deploymentNavigationKey === key) return false;
  panel.dataset.deploymentNavigationKey = key;
  deploymentCameras.delete(d);
  return true;
}
function renderDeploy() {
  // Перевірка поточного стану розгортання та відновлення вибраного комплекту.
  const d = deploymentTeamScoreboard;
  if (!d || teamWaiting) return;
  if (battleRedeploy?.kind === 'team') return renderTeamSwitch(d);
  if (battleRedeploy?.kind === 'loadout') d.team = player.team;
  shopValidateLoadout(d);
  d.step = 2;
  if (singleTeam()) d.team = 0;
  saveLoadoutBotBrain(d);
  const previousPanel = teamUI.querySelector('.loadoutDeploymentMenu');
  const p =
    (previousPanel?.deploymentState === d ? previousPanel : null) ||
    panelDeploymentMenu(
      d,
      battleRedeploy
        ? deploymentText("CLASS & LOADOUT", "КЛАС ТА СПОРЯДЖЕННЯ")
        : deploymentText("TEAM & LOADOUT", "КОМАНДА ТА СПОРЯДЖЕННЯ")
    );
  p.deploymentState = d;
  p.classList.add('loadoutDeploymentMenu');
  p.classList.toggle('deploymentLoadoutOnly', battleRedeploy?.kind === 'loadout');
  paintDeploymentMatch(p.querySelector('.headDeploymentMenu'));
  const count = singleTeam() ? 1 : modes[modeIndex].teams,
    counts = deploymentCounts(count),
    teamKey = [count, gameLanguage, !!battleRedeploy].join(':');
  // Картки команд: вільні місця, баланс команд, автоматичний вибір.
  let teamGrid = p.querySelector('.deploymentTeamBar');
  if (battleRedeploy?.kind === 'loadout') {
    teamGrid?.remove();
    teamGrid = null;
  } else if (!teamGrid || teamGrid.dataset.teamKey !== teamKey) {
    const old = teamGrid;
    teamGrid = nodeEquipmentCatalog('div', undefined, 'deploymentTeamBar');
    teamGrid.dataset.teamKey = teamKey;
    teamGrid.style.setProperty('--team-cols', count + (count > 1 && !battleRedeploy ? 1 : 0));
    for (const i of count > 1
      ? [...(battleRedeploy ? [] : [-1]), ...Array.from({ length: count }, (_, i) => i)]
      : [0]) {
      const auto = i === -1,
        name = auto
          ? deploymentText("AUTO TEAM", "АВТОВИБІР")
          : count === 1
            ? deploymentText("HUMANS", "ЛЮДИ")
            : deploymentText(...teamNames[i]),
        card = buttonEquipmentCatalog('', () => {
          if (teamWaiting || (i >= 0 && isDeploymentTeamFull(i, deploymentCounts(count)))) return;
          d.team = i;
          renderDeploy();
        });
      card.className = 'teamSelectionChip';
      card.dataset.team = i;
      card.style.setProperty('--sideDeploymentMenu', deploymentAccentColor(i));
      card.append(
        nodeEquipmentCatalog(
          'strong',
          (!auto && cfg.colorblindTeams === true ? teamAccessibilitySymbol(i) + ' ' : '') + name,
          'teamChipTitle'
        ),
        nodeEquipmentCatalog('span', '', 'teamChipPlayerCount'),
        nodeEquipmentCatalog('small', '', 'teamChipScore')
      );
      teamGrid.append(card);
    }
    if (old) old.replaceWith(teamGrid);
    else p.append(teamGrid);
  }
  if (d.team >= 0 && isDeploymentTeamFull(d.team, counts)) d.team = battleRedeploy ? player.team : -1;
  updateDeploymentAccent(d.team);
  for (const card of teamGrid?.children || []) {
    const i = Number(card.dataset.team),
      auto = i === -1,
      selected = d.team === i,
      full = !auto && isDeploymentTeamFull(i, counts);
    card.style.setProperty('--sideDeploymentMenu', deploymentAccentColor(i));
    card.classList.toggle('selected', selected);
    card.setAttribute('aria-pressed', String(selected));
    card.disabled = full;
    const cap = Number(netServer?.capacity),
      max = netActive && Number.isInteger(cap) && cap > 0 ? Math.ceil(cap / count) : null;
    card.querySelector('.teamChipPlayerCount').textContent = auto
      ? deploymentText("BALANCED", "БАЛАНС")
      : max
        ? counts[i] + '/' + max
        : counts[i] + ' ' + deploymentText("PLAYERS", "ГРАВЦІВ");
    card.querySelector('.teamChipScore').textContent = auto
      ? deploymentText("AUTOMATIC ASSIGNMENT", "АВТОМАТИЧНИЙ РОЗПОДІЛ")
      : full
        ? deploymentText("FULL", "ЗАПОВНЕНО")
        : deploymentText("SCORE: ", "РАХУНОК: ") + (scores?.[i] || 0);
  }
  // Кнопки вибору бойового класу та його збереженого спорядження.
  let roles = p.querySelector('.classesDeploymentMenu');
  if (!roles || roles.dataset.language !== gameLanguage) {
    const prior = roles;
    roles = nodeEquipmentCatalog('div', undefined, 'classesDeploymentMenu');
    roles.dataset.language = gameLanguage;
    for (const [id, r] of Object.entries(combatClasses)) {
      const b = buttonEquipmentCatalog(deploymentText(...roleNames[id]), () => {
        if (teamWaiting || d.role === id) return;
        switchRole(d, id);
        categoryDeploymentMenu = 'primary';
        renderDeploy();
      });
      b.className = 'roleDeploymentMenu';
      b.dataset.role = id;
      b.prepend(window.createGameIcon(roleEmblems[id]));
      roles.append(b);
    }
    if (prior) prior.replaceWith(roles);
    else p.append(roles);
  }
  for (const b of roles.children) {
    const selected = b.dataset.role === d.role;
    b.classList.toggle('selected', selected);
    b.setAttribute('aria-pressed', String(selected));
  }
  const deploymentBodyRenderKey = JSON.stringify([
    d.role,
    d.k,
    d.side,
    d.finish,
    d.sideFinish,
    d.optic116,
    d.sideOptic116,
    d.knife,
    d.blockKind,
    d.grenadeKind,
    d.specialKind,
    d.helmetType,
    d.vestType,
    d.helmet98,
    d.vest98,
    d.team,
    d.team < 0 ? bestTeam(count) : d.team,
    categoryDeploymentMenu,
    shopEconomy.revision,
    gameLanguage
  ]);
  if (p.dataset.deploymentBodyRenderKey === deploymentBodyRenderKey && p.querySelector('.deployBody')) return;
  p.dataset.deploymentBodyRenderKey = deploymentBodyRenderKey;
  const freshNavigation = freshDeploymentNavigation(p, d, categoryDeploymentMenu);
  const row = nodeEquipmentCatalog('div', undefined, 'loadoutGrid'),
    left = nodeEquipmentCatalog('div', undefined, 'slotsDeploymentMenu'),
    middle = nodeEquipmentCatalog('div', undefined, 'itemsDeploymentMenu'),
    right = nodeEquipmentCatalog('aside', undefined, 'detailDeploymentMenu');
  row.append(left, middle, right);
  left.append(previewPanel(d, count));
  const body = nodeEquipmentCatalog('div', undefined, 'deployBody');
  body.append(row);
  d.knife = selectKit(d.role, 'knife', d.knife);
  shopValidateLoadout(d);
  // Категорії спорядження, їх доступність та поточний вибір.
  let groups = {
    blocks: {
      name: deploymentText("BLOCK", "БЛОК"),
      key: 'blockKind',
      items: [['team', deploymentText("TEAM BLOCK", "БЛОК КОМАНДИ")]]
    },
    primary: {
      name: deploymentText("PRIMARY", "ОСНОВНА ЗБРОЯ"),
      key: 'k',
      items: shopPrimary(d.role)
        .sort((a, b) => selectionAcquisitionCompare('primary', a, b))
        .map((k) => [k, primaryName(k)])
    },
    side: {
      name: deploymentText("SECONDARY WEAPON", "ДОПОМІЖНА ЗБРОЯ"),
      key: 'side',
      items: shopSide()
        .sort((a, b) => selectionAcquisitionCompare('side', a, b))
        .map((k) => [k, sideCatalog[k].name])
    },
    knife: {
      name: deploymentText("MELEE WEAPONS", "ХОЛОДНА ЗБРОЯ"),
      key: 'knife',
      items: Object.entries(knifeNames)
        .filter(([k]) => shopKit(d.role, 'knife').includes(k))
        .sort(([a], [b]) => selectionAcquisitionCompare('knife', a, b))
        .map(([k]) => [k, knifeLabel(k, gameLanguage === 'uk')])
    },
    grenade: {
      name: deploymentText("GRENADES", "ГРАНАТИ"),
      key: 'grenadeKind',
      items: [
        ['none', deploymentText("NONE", "НЕ ВИБРАНО")],
        ...grenadeItems(gameLanguage === 'uk')
          .filter(([k]) => shopKit(d.role, 'grenade').includes(k))
          .sort(([a], [b]) => selectionAcquisitionCompare('grenade', a, b))
          .map(([k, n]) => [k, n + ', ' + shopEconomy.quantity('grenade:' + k)])
      ]
    },
    special: {
      name: deploymentText("SPECIAL", "СПЕЦСПОРЯДЖЕННЯ"),
      key: 'specialKind',
      items: [
        ['none', deploymentText("NONE", "НЕ ВИБРАНО")],
        ...specialItems(gameLanguage === 'uk')
          .filter(([k]) => shopKit(d.role, 'specials').includes(k))
          .sort(([a], [b]) => selectionAcquisitionCompare('special', a, b))
          .map(([k, n]) => [k, n + ', ' + shopEconomy.quantity('special:' + k)])
      ]
    }
  };
  // Підбір моделі для прев’ю конкретного предмета.
  function meshFor(id, k, look) {
    switch (id) {
      case 'blocks':
        return blockEquipmentMesh(k, d.team < 0 ? bestTeam(count) : d.team);
      case 'primary':
        return primaryMesh(classes[k].gun, skins[look.finish].c, look.optic);
      case 'side':
        return pistolMesh(k, look.finish, look.optic);
      case 'knife':
        return k === 'bx06' ? gearModel(7) : knifeMesh(k);
      case 'grenade':
        return grenadeModel(k);
      case 'special':
        return specialMesh(k);
    }
  }
  function image(id, k, large = false) {
    if (k === 'none') return null;
    let im = uiElement('img', 'ui-deploymentMenu-image-im-img');
    im.alt = '';
    if (id === 'blocks' && k !== 'team') {
      im.dataset.equipmentIconKey = previewResourceKey() + ':supply:' + k;
      paintIcon(im, () => supplyIcon(k));
      return im;
    }
    const weapon = id === 'primary' || id === 'side',
      look = weapon ? deploymentWeaponLook(d, id, k) : null;
    return queueDeployThumb(
      im,
      () =>
        deployIcon(
          () => meshFor(id, k, look),
          weapon
            ? weaponLookPreviewKey(id, k, look)
            : 'equipmentDeployment260:' +
                id +
                ':' +
                k +
                (id === 'blocks' ? ':' + (d.team < 0 ? bestTeam(count) : d.team) : ''),
          large
        ),
      large,
      JSON.stringify([
        id,
        k,
        look,
        large,
        id === 'blocks' ? (d.team < 0 ? bestTeam(count) : d.team) : null
      ])
    );
  }
  // Ліва колонка: слоти спорядження та перехід до відповідної категорії.
  for (const id of ['blocks', 'primary', 'knife', 'side', 'special', 'grenade']) {
    const g = groups[id];
    let b = nodeEquipmentCatalog('button', undefined, 'slotDeploymentMenu');
    b.type = 'button';
    b.dataset.equipmentSlot = id;
    b.classList.toggle('active', categoryDeploymentMenu === id);
    b.setAttribute('aria-pressed', String(categoryDeploymentMenu === id));
    let label = nodeEquipmentCatalog('small', g.name, 'ui-deploymentMenu-renderDeploy-label-small');
    const preview = image(id, d[g.key]);
    b.classList.toggle('emptySelection', !preview);
    b.append(label);
    if (preview) b.append(preview);
    b.append(
      nodeEquipmentCatalog(
        'strong',
        g.items.find((a) => a[0] === d[g.key])?.[1] || g.items[0][1],
        'ui-deploymentMenu-renderDeploy-b-strong'
      )
    );
    b.onclick = () => {
      if (categoryDeploymentMenu === id) return;
      categoryDeploymentMenu = id;
      renderDeploy();
      // Вибір категорії не анімує окремі колонки вже відкритої форми.
    };
    left.append(b);
  }
  const armorSlot = nodeEquipmentCatalog('button', undefined, 'slotDeploymentMenu');
  armorSlot.type = 'button';
  armorSlot.dataset.equipmentSlot = 'protection';
  armorSlot.classList.toggle('active', categoryDeploymentMenu === 'protection');
  armorSlot.setAttribute('aria-pressed', String(categoryDeploymentMenu === 'protection'));
  let armorLabel = nodeEquipmentCatalog(
    'small',
    deploymentText("PROTECTION", "ЗАХИСТ"),
    'ui-deploymentMenu-renderDeploy-armorLabel-small'
  );
  armorSlot.append(
    armorLabel,
    nodeEquipmentCatalog(
      'strong',
      `${Number(!!d.helmet98) + Number(!!d.vest98)}/2`,
      'ui-deploymentMenu-renderDeploy-armorSlot-strong'
    )
  );
  armorSlot.classList.add('armorSlotMatchmakingMenu');
  armorSlot.onclick = () => {
    if (categoryDeploymentMenu === 'protection') return;
    categoryDeploymentMenu = 'protection';
    renderDeploy();
    // Вибір категорії не анімує окремі колонки вже відкритої форми.
  };
  left.append(armorSlot);
  if (categoryDeploymentMenu !== 'protection') {
    let group = groups[categoryDeploymentMenu] || groups.primary;
    let catalogHead = nodeEquipmentCatalog('div', undefined, 'catalogHeadDeployment');
    catalogHead.append(
      nodeEquipmentCatalog('h3', group.name, 'ui-deploymentMenu-renderDeploy-catalogHead-h3')
    );
    middle.append(catalogHead);
    let grid = nodeEquipmentCatalog('div', undefined, 'weaponsDeploymentMenu');
    middle.append(grid);
    for (let [k, name] of group.items) {
      let b = nodeEquipmentCatalog('button', undefined, 'weaponDeploymentMenu');
      b.type = 'button';
      b.classList.toggle('selected', d[group.key] === k);
      b.setAttribute('aria-pressed', String(d[group.key] === k));
      let caption = nodeEquipmentCatalog('div', undefined, 'weaponCaption');
      caption.append(nodeEquipmentCatalog('span', name, 'ui-deploymentMenu-renderDeploy-caption-span'));
      equippedBadge(caption, d[group.key] === k);
      const preview = image(categoryDeploymentMenu, k);
      if (preview) b.append(preview);
      b.append(caption);
      b.onclick = () => {
        if (d[group.key] === k) return;
        if (categoryDeploymentMenu === 'blocks') d.blockKind = k;
        else selectCatalog(d, categoryDeploymentMenu, k);
        renderDeploy();
      };
      grid.append(b);
    }
    let k = d[group.key],
      name = group.items.find((a) => a[0] === k)?.[1] || group.items[0][1];
    let heading = nodeEquipmentCatalog('div', undefined, 'weaponTitle');
    heading.append(
      nodeEquipmentCatalog('small', group.name, 'ui-deploymentMenu-renderDeploy-heading-small'),
      nodeEquipmentCatalog('h3', name, 'ui-deploymentMenu-renderDeploy-heading-h3')
    );
    const hero =
      categoryDeploymentMenu === 'blocks' && k !== 'team'
        ? image('blocks', k, true)
        : weaponHero(d, categoryDeploymentMenu, k, meshFor);
    if (categoryDeploymentMenu === 'blocks' && k !== 'team')
      hero.classList.add('weaponHero', 'deploymentSupplyPreview');
    right.append(heading);
    if (hero) right.append(hero);
    const statsTitle = deploymentText("CHARACTERISTICS", "ХАРАКТЕРИСТИКИ");
    if (categoryDeploymentMenu === 'special' && (isMine(k) || isLauncher(k))) {
      const m = mineTypes[k] || heavyTypes[k];
      right.append(
        nodeEquipmentCatalog('p', gameLanguage === 'uk' ? m.descUk : m.descEn, 'deploymentItemDescription')
      );
    }
    if (categoryDeploymentMenu === 'blocks') {
      const item = supplyCatalog.find((i) => i.key === k);
      right.append(
        nodeEquipmentCatalog(
          'p',
          item
            ? collectionText(item.desc, item.ukdesc)
            : deploymentText(
                "STANDARD BUILDING BLOCK, AVAILABLE TO EVERY PLAYER.",
                "СТАНДАРТНИЙ БУДІВЕЛЬНИЙ БЛОК, ДОСТУПНИЙ КОЖНОМУ ГРАВЦЮ."
              ),
          'deploymentItemDescription'
        )
      );
      deploymentItemStats(right, statsTitle, [
        [deploymentText("CAPACITY", "МІСТКІСТЬ"), item ? item.capacity : getClassEquipmentKit(d.k).blocks, 0, undefined, 'capacity']
      ]);
      if (item)
        right.append(
          nodeEquipmentCatalog(
            'p',
            deploymentText("ALL TEAMS CAN USE IT.", "НИМ МОЖУТЬ КОРИСТУВАТИСЯ ВСІ КОМАНДИ."),
            'deploymentItemDescription'
          )
        );
    }
    const statRows = equipmentStatRows(categoryDeploymentMenu, k, 0, d.role);
    if (statRows.length) deploymentItemStats(right, statsTitle, statRows);
    if (categoryDeploymentMenu === 'primary' || categoryDeploymentMenu === 'side') {
      const primary = categoryDeploymentMenu === 'primary',
        type = primary ? classes[d.k].gun : 'PISTOL',
        prop = primary ? 'optic116' : 'sideOptic116',
        finish = primary ? 'finish' : 'sideFinish';
      function cardGroup(title, values, current, choose, thumb) {
        const wrap = nodeEquipmentCatalog('section', undefined, 'attachmentDeploymentMenu');
        wrap.append(nodeEquipmentCatalog('strong', title, 'attachmentCaption'));
        const grid = nodeEquipmentCatalog('div', undefined, 'deploymentAttachmentGrid');
        for (const [key, name] of values) {
          let b = buttonEquipmentCatalog('', () => {
            choose(key);
            renderDeploy();
          });
          b.className = 'deploymentAttachmentCard';
          b.classList.toggle('selected', key === current);
          b.setAttribute('aria-pressed', String(key === current));
          const im = thumb(key);
          if (im) b.append(im);
          b.append(nodeEquipmentCatalog('span', name, 'ui-deploymentMenu-cardGroup-b-span'));
          equippedBadge(b, key === current);
          grid.append(b);
        }
        wrap.append(grid);
        right.insertBefore(wrap, right.querySelector('.deploymentItemStats'));
      }
      cardGroup(
        deploymentText("SIGHTS / OPTICS", "ПРИЦІЛИ"),
        shopOptics(primary ? 'primary' : 'side', primary ? d.k : d.side)
          .sort((a, b) =>
            selectionAcquisitionCompare('optic:' + (primary ? 'primary:' + d.k : 'side:' + d.side), a, b)
          )
          .map((k) => [k, sniperSightName(type, k) || (gameLanguage === 'uk' ? opticCatalog[k].uk : opticCatalog[k].en)]),
        allowedOptic(type, d[prop]),
        (k) => (d[prop] = k),
        (k) => {
          const side = d.side,
            selectedFinish = primary ? d.finish : d.sideFinish,
            im = uiElement('img', 'ui-deploymentMenu-im-img');
          im.alt = '';
          return queueDeployThumb(
            im,
            () =>
              deployIcon(
                () => opticPreview(primary ? primaryMesh(type, skins[selectedFinish].c, k) : pistolMesh(side, selectedFinish, k), k),
                'opticDeployment:' + type + ':' + side + ':' + k + ':' + selectedFinish
              ),
            false,
            'optic:' + type + ':' + side + ':' + k + ':' + selectedFinish
          );
        }
      );
      cardGroup(
        deploymentText("CAMOUFLAGE", "КАМУФЛЯЖ"),
        finishesWeaponFinishes
          .map((f, i) => [i, gameLanguage === 'uk' ? weaponFinishNamesUk[i] : f[0]])
          .filter(([i]) => shopFinishes(primary ? 'primary' : 'side', primary ? d.k : d.side).includes(i))
          .sort(([a], [b]) =>
            selectionAcquisitionCompare('finish:' + (primary ? 'primary:' + d.k : 'side:' + d.side), a, b)
          ),
        d[finish] || 0,
        (i) => (d[finish] = i),
        (i) => {
          let im = uiElement('img', 'ui-deploymentMenu-im-img');
          im.alt = '';
          const side = d.side,
            optic = d[prop];
          return queueDeployThumb(
            im,
            () =>
              deployIcon(
                () =>
                  primary ? primaryMesh(type, skins[i]?.c || skins[0].c, optic) : pistolMesh(side, i, optic),
                'finish29:' + type + ':' + side + ':' + i + ':' + optic
              ),
            false,
            'finish:' + type + ':' + side + ':' + i + ':' + optic
          );
        }
      );
    }
  } else {
  // Захисне спорядження: вибір шолома, бронежилета та показ їх характеристик.
    let protection = nodeEquipmentCatalog('section', undefined, 'protectionEquipmentHud'),
      choices = nodeEquipmentCatalog('div', undefined, 'protectionOptions');
    choices.append(
      nodeEquipmentCatalog('h3', deploymentText("PROTECTION", "ЗАХИСТ"), 'ui-deploymentMenu-renderDeploy-choices-h3')
    );
    const compatible = !netActive || supportsProtectionVariants,
      base = combatStats(d.k, classes).armor;
    if (!compatible)
      choices.append(
        nodeEquipmentCatalog(
          'small',
          deploymentText(
            "THIS SERVER SUPPORTS STANDARD EQUIPMENT ONLY.",
            "ЦЕЙ СЕРВЕР ПІДТРИМУЄ ЛИШЕ СТАНДАРТНИЙ ЗАХИСТ."
          ),
          'protectionLegacyNote'
        )
      );
    const stat = (kind, o) =>
      kind === 'helmet'
        ? o.charges
          ? deploymentText("DURABILITY: ", "МІЦНІСТЬ: ") +
            o.charges +
            ' ' +
            deploymentText("SEGMENTS", "СЕГМ.") +
            ', ' +
            Math.round(o.block * 100) +
            '% ' +
            deploymentText("BLOCKED", "ПОГЛИНАННЯ")
          : deploymentText("NO HEAD PROTECTION", "БЕЗ ЗАХИСТУ ГОЛОВИ")
        : deploymentText("ARMOR: ", "БРОНЯ: ") +
          Math.round(base * o.capacity) +
          ', ' +
          protectionSegments(
            Object.keys(protectionCatalog.vest).find((id) => protectionCatalog.vest[id] === o)
          ) +
          ' ' +
          deploymentText("SEGMENTS", "СЕГМ.") +
          ', ' +
          Math.round(o.block * 100) +
          '% ' +
          deploymentText("ABSORPTION", "ПОГЛИНАННЯ");
    for (const kind of ['helmet', 'vest']) {
      const key = kind + 'Type',
        title = kind === 'helmet' ? deploymentText("HELMET", "КАСКА") : deploymentText("BODY ARMOR", "БРОНЕЖИЛЕТ"),
        group = nodeEquipmentCatalog('section', undefined, 'attachmentDeploymentMenu'),
        grid = nodeEquipmentCatalog('div', undefined, 'protectionCardGrid');
      group.append(nodeEquipmentCatalog('strong', title, 'attachmentCaption'));
      for (const [id, o] of Object.entries(protectionCatalog[kind]).sort(([a], [b]) =>
        selectionAcquisitionCompare(kind, a, b)
      )) {
        if (!shopProtection(kind, id) || (!compatible && !['none', 'standard'].includes(id))) continue;
        const b = buttonEquipmentCatalog('', () => {
          d[key] = id;
          d[kind + '98'] = id !== 'none';
          renderDeploy();
        });
        b.className = 'deploymentAttachmentCard protectionCard';
        b.classList.toggle('selected', d[key] === id);
        b.setAttribute('aria-pressed', String(d[key] === id));
        b.classList.toggle('emptySelection', id === 'none');
        if (id !== 'none') {
          const pic = document.createElement('img');
          pic.className = 'protectionThumbnail';
          pic.alt = '';
          b.append(
            queueDeployThumb(
              pic,
              () => deployIcon(() => protectionMesh(kind, id), 'protection319:' + kind + ':' + id, false, kind === 'helmet' ? Math.PI : 0),
              false,
              'protection319:' + kind + ':' + id
            )
          );
        }
        b.append(
          nodeEquipmentCatalog('strong', deploymentText(o.en, o.uk), 'ui-deploymentMenu-renderDeploy-b-strong'),
          protectionTierBadge(id),
          nodeEquipmentCatalog('small', stat(kind, o), 'ui-deploymentMenu-renderDeploy-b-small'),
          nodeEquipmentCatalog(
            'small',
            deploymentText("MOVEMENT: ", "ШВИДКІСТЬ: ") + Math.round(o.speed * 100) + '%',
            'ui-deploymentMenu-renderDeploy-b-small'
          )
        );
        equippedBadge(b, d[key] === id);
        grid.append(b);
      }
      group.append(grid);
      if (!Object.keys(protectionCatalog[kind]).some((id) => id !== 'none' && shopProtection(kind, id)))
        group.append(
          nodeEquipmentCatalog(
            'small',
            deploymentText("AVAILABLE FOR PURCHASE IN THE SHOP.", "ДОСТУПНО ДЛЯ ПРИДБАННЯ В МАГАЗИНІ."),
            'protectionShopHint'
          )
        );
      choices.append(group);
    }
    protection.append(choices);
    middle.append(protection);
    right.append(
      nodeEquipmentCatalog(
        'h3',
        deploymentText("PROTECTION DETAILS", "ХАРАКТЕРИСТИКИ ЗАХИСТУ"),
        'protectionDetailsTitle'
      )
    );
    for (const kind of ['helmet', 'vest']) {
      const o = protectionCatalog[kind][d[kind + 'Type']] || protectionCatalog[kind].none;
      const rows = equipmentStatRows(kind, d[kind + 'Type'], base);
      deploymentItemStats(right, deploymentText(o.en, o.uk), rows).append(protectionTierBadge(d[kind + 'Type']));
    }
    const total =
      (protectionCatalog.helmet[d.helmetType] || protectionCatalog.helmet.none).speed *
      (protectionCatalog.vest[d.vestType] || protectionCatalog.vest.none).speed;
    deploymentItemStats(right, deploymentText("TOTAL", "РАЗОМ"), [
      [
        deploymentText("COMBINED MOVEMENT", "СУМАРНА ШВИДКІСТЬ"),
        Math.round(total * 100) + '%',
        undefined,
        undefined,
        'movement'
      ]
    ]);
  }

  // Нижня панель: повернення, спостереження, застосування комплекту або вхід у бій.
  const info = nodeEquipmentCatalog('span', '', 'deploy-infoTeamScoreboard');
  info.id = 'teamStatus';
  const f = nodeEquipmentCatalog('footer', undefined, 'actionsDeploymentMenu');
  f.append(
    buttonEquipmentCatalog(
      battleRedeploy ? deploymentText('BACK TO BATTLE', 'ПОВЕРНУТИСЯ ДО БОЮ') : deploymentText('EXIT MATCH', 'ВИЙТИ З БОЮ'),
      () => (battleRedeploy ? !teamWaiting && closeBattleRedeploy() : leaveMatchToMenu())
    )
  );
  const observe = buttonEquipmentCatalog(
    deploymentText('SPECTATE', 'СПОСТЕРІГАТИ'),
    () => beginDeploymentSpectating(),
    teamWaiting
  );
  observe.className = 'deploymentSpectateButton';
  f.append(info);
  if (!battleRedeploy) f.append(observe);
  const deploy = buttonEquipmentCatalog(
    battleRedeploy
      ? d.team === player.team
        ? deploymentText('APPLY', 'ЗАСТОСУВАТИ')
        : deploymentText('CHANGE TEAM', 'ЗМІНИТИ КОМАНДУ')
      : deploymentText('DEPLOY', 'У БІЙ'),
    () => commitDeployment(d, deploy, info),
    teamWaiting
  );
  deploy.className = 'primaryDeploymentMenu';
  f.append(deploy);
  middle.dataset.category = right.dataset.category = categoryDeploymentMenu;

  // Оновлення лише змінених колонок та збереження стану решти інтерфейсу.
  const existing = p.querySelector('.deployBody');
  const visibleGroup = groups[categoryDeploymentMenu];
  const catalogAppearance = visibleGroup
    ? visibleGroup.items.map(([k, label]) => [
        k,
        label,
        ...(['primary', 'side'].includes(categoryDeploymentMenu)
          ? Object.values(deploymentWeaponLook(d, categoryDeploymentMenu, k))
          : [])
      ])
    : [];
  const keys = [
    JSON.stringify([
      d.role,
      d.k,
      d.side,
      d.finish,
      d.sideFinish,
      d.optic116,
      d.sideOptic116,
      d.knife,
      d.blockKind,
      d.grenadeKind,
      d.specialKind,
      d.helmet98,
      d.vest98,
      d.helmetType,
      d.vestType,
      categoryDeploymentMenu,
      d.team,
      d.team < 0 ? bestTeam(count) : d.team,
      gameLanguage
    ]),
    JSON.stringify([
      d.role,
      categoryDeploymentMenu,
      d[(groups[categoryDeploymentMenu] || groups.primary).key],
      d.helmet98,
      d.vest98,
      d.helmetType,
      d.vestType,
      catalogAppearance,
      gameLanguage
    ]),
    JSON.stringify([
      d.role,
      categoryDeploymentMenu,
      d.k,
      d.side,
      d.finish,
      d.sideFinish,
      d.optic116,
      d.sideOptic116,
      d.knife,
      d.blockKind,
      d.grenadeKind,
      d.specialKind,
      d.helmet98,
      d.vest98,
      d.helmetType,
      d.vestType,
      d.team,
      gameLanguage
    ])
  ];
  [left, middle, right].forEach((node, i) => (node.dataset.renderKey = keys[i]));
  if (existing) {
    const oldRow = existing.querySelector('.loadoutGrid');
    const focusedSlot = freshNavigation && oldRow.contains(document.activeElement) ?
      document.activeElement.closest('[data-equipment-slot]')?.dataset.equipmentSlot : null;
    [left, middle, right].forEach((node, i) => {
      const prior = oldRow.children[i];
      if (freshNavigation || prior.dataset.renderKey !== keys[i]) {
        if (!freshNavigation) patchDeployment(prior, node);
        else {
          prior.replaceWith(node);
          node.scrollTop = node.scrollLeft = 0;
        }
      }
    });
    if (freshNavigation) {
      for (const scroller of [p, existing, oldRow]) scroller.scrollTop = scroller.scrollLeft = 0;
      if (focusedSlot) left.querySelector('[data-equipment-slot="' + focusedSlot + '"]')?.focus?.({preventScroll:true});
    }
  } else p.append(body);
  const oldFooter = p.querySelector('.actionsDeploymentMenu');
  if (oldFooter) {
    const key = [d.team, d.role, gameLanguage, count].join(':');
    if (oldFooter.dataset.renderKey !== key) {
      f.dataset.renderKey = key;
      oldFooter.replaceWith(f);
    }
  } else {
    f.dataset.renderKey = [d.team, d.role, gameLanguage, count].join(':');
    p.append(f);
  }
  if (p.parentNode !== teamUI) teamUI.replaceChildren(p);
  for (const entry of deploymentOrbitActive.values()) if (!entry.canvas.isConnected) entry.dispose();
}

