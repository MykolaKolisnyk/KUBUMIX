// Компактна картка вибраного офіційного сервера; правила матчів залишаються в мережевому модулі.
'use strict';

function renderServerDetails(ctx, { selected, mi, mode }) {
  const { el, tr } = ctx;
  const content = el('div', 'serverDetailContent');
  const heading = el('div', 'serverDetailHeader');
  if (selected) {
    const meta = el('div', 'serverDetailMeta');
    meta.append(
      el('span', 'serverDetailServerName', getServerDisplayName(selected)),
      el('span', 'serverDetailServerType', tr("OFFICIAL", "ОФІЦІЙНИЙ"))
    );
    heading.append(meta);
  }
  heading.append(el('h2', 'serverDetailTitle', getMapName(mi)));
  const preview = el('img', 'serverBrowserMapPreview serverDetailPreview');
  preview.src = mapPreviewAsset(mi, mode);
  preview.alt = getMapName(mi);
  preview.title = tr("PREVIEW OF ACTUAL MAP GEOMETRY", "ОГЛЯД РЕАЛЬНОЇ ГЕОМЕТРІЇ КАРТИ");
  preview.width = 1600;
  preview.height = 900;
  preview.decoding = 'async';
  heading.append(preview);
  content.append(heading);

  // Кожне місце має сегмент; значення і доступний стан використовують справжню кількість гравців.
  if (selected) {
    const capacity = Math.max(1, Math.trunc(Number(selected.capacity) || 1));
    const players = Math.min(capacity, Math.max(0, Math.trunc(Number(selected.players) || 0)));
    const occupancy = el('div', 'serverDetailOccupancy');
    const line = el('div', 'serverDetailOccupancyLine');
    line.append(el('span', 'serverDetailLabel', tr("PLAYERS", "ГРАВЦІ")), el('strong', 'serverDetailPlayerCount', players + '/' + capacity));
    const slots = el('div', 'serverDetailSlots');
    // Усі підтримувані сервером місця відображаються окремо; великий майбутній ліміт
    // переноситься на рівні ряди, а не стискає сегменти до нерозбірливих пікселів.
    const segmentCount = Math.min(capacity, 256);
    const rowCount = Math.ceil(segmentCount / 32);
    slots.style.setProperty('--server-columns', String(Math.ceil(segmentCount / rowCount)));
    slots.setAttribute('role', 'progressbar');
    slots.setAttribute('aria-label', tr("SERVER OCCUPANCY", "ЗАПОВНЕНІСТЬ СЕРВЕРА"));
    slots.setAttribute('aria-valuemin', '0');
    slots.setAttribute('aria-valuemax', String(capacity));
    slots.setAttribute('aria-valuenow', String(players));
    for (let i = 0; i < segmentCount; i++) {
      const slot = el('span', 'serverDetailSlot' + (i < Math.floor(players * segmentCount / capacity) ? ' filled' : ''));
      slot.setAttribute('aria-hidden', 'true');
      slots.append(slot);
    }
    occupancy.append(line, slots);
    content.append(occupancy);
  }

  const facts = el('div', 'serverDetailFacts');
  const fact = (label, value, title = '', valueClass = '') => {
    const cell = el('div', 'serverDetailFact');
    const val = el('strong', 'serverDetailValue' + (valueClass ? ' ' + valueClass : ''), String(value));
    if (title) val.title = title;
    cell.append(el('span', 'serverDetailLabel', label), val);
    facts.append(cell);
  };
  fact(tr("MODE", "РЕЖИМ"), ctx.names[mode] ? tr(...ctx.names[mode]) : '—');
  const size = mapSize(mi);
  fact(tr("SIZE", "РОЗМІР"), size + ' × ' + size, formatBlockDimensions(size, size));
  if (selected?.scoreLimit > 0) fact(tr("SCORE LIMIT", "ЛІМІТ ОЧОК"), selected.scoreLimit, '', 'serverDetailScoreTarget');
  if (mode === 3) fact(tr("WAVES", "ХВИЛІ"), '∞');
  facts.style.setProperty('--server-fact-count', String(facts.children.length));
  content.append(facts);

  // Службові стани не зникають при зміні дизайну.
  if (selected) {
    let statusText = '';
    if (serverRules.survivalRunning(selected)) statusText = tr("BATTLE IN PROGRESS, ENTRY CLOSED", "БІЙ ТРИВАЄ, ВХІД ЗАКРИТО");
    else if (selected.players >= selected.capacity) statusText = tr("SERVER FULL", "СЕРВЕР ЗАПОВНЕНИЙ");
    else if (selected.status === 'warmup') statusText = tr("WARM-UP", "РОЗМИНКА");
    else if (selected.status === 'finished') statusText = tr("NEXT BATTLE SOON", "СКОРО НАСТУПНИЙ БІЙ");
    if (statusText) {
      const status = el('div', 'serverDetailStatus');
      status.append(el('span', 'serverDetailLabel', tr("STATUS", "СТАН")), el('strong', 'serverDetailStatusValue', statusText));
      content.append(status);
    }
  }

  const hasRotation = selected?.official && selected.nextMap != null;
  if (hasRotation) {
    const next = selected.nextMap;
    const count = selected.rotationLength;
    const rotation = el('div', 'serverDetailRotation');
    const name = el('div', 'serverDetailNext');
    name.append(el('span', 'serverDetailLabel', tr("NEXT MAP", "НАСТУПНА КАРТА")), el('strong', 'serverDetailNextName', getMapName(next)));
    const button = ctx.btn('', () => ctx.showRotation(mode, mi, selected.players), 'mainMenuSecondary serverDetailRotationButton');
    button.append(el('span', 'serverDetailRotationText', tr("ROTATION", "РОТАЦІЯ") + ', ' + count));
    button.append(window.createGameIcon('chevronRight'));
    button.setAttribute('aria-label', tr("VIEW ROTATION", "ПЕРЕГЛЯНУТИ РОТАЦІЮ") + ', ' + count);
    rotation.append(name, button);
    content.append(rotation);
  }
  return content;
}
