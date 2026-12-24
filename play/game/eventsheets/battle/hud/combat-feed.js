// Стрічка бойових подій.

'use strict';

// Формує подію власної загибелі без очок за вбивство.
function ownDeathFeed(victim, weapon = 'UNKNOWN', special = null, team = null) {
  const name =
    typeof victim === 'string'
      ? victim
      : String((victim === player ? $('nickname').value : '') || victim?.name || deploymentText("PLAYER", "ГРАВЕЦЬ"));
  if (victim === player) player.deathCause328 = { weapon, special }; // Причина для особистої панелі загибелі.
  addFeed(name, { selfDeath: true, victim: name, victimTeam: team ?? victim?.team, victimZombie: victim?.zombie, weapon, special });
}
// Локалізована причина загибелі для всіх гравців.
function feedText(en, uk) {
  return localizedGameText(en, uk);
}
function ownDeathReason(m) {
  const key = String(m.weapon || 'UNKNOWN').toUpperCase();
  if (key === 'FALL') return feedText("FALL", "ПАДІННЯ");
  if (isMine(m.special) || isLauncher(m.special) || ['GRENADE', 'BLAST'].includes(key))
    return weaponDisplay(key, null, m.special);
  return feedText("SELF-ELIMINATION", "САМОЗАГИБЕЛЬ");
}
function killFeed(a, b) {
  if (a === b) {
    ownDeathFeed(b, hitContext?.gun || 'UNKNOWN', hitContext?.special);
    return;
  }
  if (!netActive && a && b && a !== b) {
    if (a === player) recordRival(b, true);
    else if (b === player) recordRival(a, false);
  }
  let ctx = hitContext || {},
    gun = ctx.gun || (a.zombie ? 'MELEE' : classes[a.role || a.cls]?.gun) || 'UNKNOWN';
  if (gun === 'SIDEARM')
    gun = String(a === player ? ownedEquipmentState.side || 'PX05' : a.side110 || 'PX05').toUpperCase();
  const sidearm = Object.hasOwn(sideCatalog, String(gun).toLowerCase());
  if (gun === 'blast')
    gun = isMine(ctx.special)
      ? specialLabel(ctx.special)
      : isLauncher(ctx.special)
        ? specialLabel(ctx.special)
        : 'GRENADE';
  const helpers = !netActive ? matchRecordLocalKill(a, b, a.zombie ? 'MELEE' : gun, ctx.zone === 'head', ctx.special) : [];
  if (!netActive && a === player && b !== a && a.team !== b.team) {
    awardKillExperience(ctx.zone === 'head' || ctx.head === true, true);
    showAssistNotice(helpers.length ? true : null);
  } else if (!netActive && helpers.includes(player)) {
    awardAssistExperience(b !== player);
    showAssistNotice(false);
  }
  const displayName = (p) => (p === player ? $('nickname').value || p.name : p.name) || deploymentText("PLAYER", "ГРАВЕЦЬ");
  let killer = displayName(a),
    victim = displayName(b);
  addFeed(killer + ' › ' + victim, {
    killer,
    victim,
    killerTeam: a.team,
    victimTeam: b.team,
    killerZombie: !!a.zombie,
    victimZombie: !!b.zombie,
    assist178: helpers.map(h => ({ name: displayName(h), team: h.team, zombie: !!h.zombie})),
    weapon: gun,
    knife: gun === 'KNIFE' ? (a === player ? knifeChoice : a.knife123) : undefined,
    special: ctx.special,
    finish133:
      ctx.gun === 'blast'
        ? 0
        : a === player
          ? sidearm
            ? sideFinishSelection
            : primaryFinishSelection
          : (sidearm ? a.sideFinish110 : a.finish110) || 0,
    optic116:
      a === player ? (sidearm ? sideOpticSelection : primaryOpticSelection) : sidearm ? a.sideOptic116 : a.optic116,
    head: ctx.zone === 'head'
  });
}
function weaponDisplay(key, knife, special) {
  const uk = gameLanguage === 'uk';
  if (isMine(special) || isLauncher(special)) return specialLabel(special, uk);
  if (key === 'GRENADE' || key === 'BLAST') {
    const g = grenadeTypes[grenadeKey(special)];
    return uk ? g.uk : g.name;
  }
  if (key === 'KNIFE' || key === 'SHOVEL')
    return knifeLabel(knife || (key === 'SHOVEL' ? 'bx06' : 'bx01'), uk);
  const pistol = sideCatalog[key.toLowerCase()];
  if (pistol) return pistol.name;
  const id = Object.keys(classes).find((k) => classes[k].gun === key);
  return id
    ? primaryName(id)
    : key === 'MELEE'
      ? feedText("HANDS", "РУКИ")
      : feedText("EQUIPMENT", "СПОРЯДЖЕННЯ");
}
function infectionFeedName(a) {
  return String(
    a?.name || (a === player ? $('nickname').value : '') || labelGameModes("PLAYER", "ГРАВЕЦЬ")
  ).slice(0, 40);
}
function addInfectionFeed(victim, source = null) {
  if (!victim) return;
  const name = infectionFeedName(victim),
    attacker = source && source !== victim ? infectionFeedName(source) : null;
  const text = attacker
    ? attacker + labelGameModes(" INFECTED ", " ЗАРАЗИВ ") + name
    : labelGameModes("INFECTED: ", "ЗАРАЖЕНО: ") + name;
  addFeed(text, { infection: true, victim: name, attacker });
}
let infectionFeedRound = null,
  infectionFeedRoster = new Map();
function resetOnlineInfectionFeed(m) {
  infectionFeedRound = m.round ?? 1;
  infectionFeedRoster = new Map();
  if (m.player && m.id != null) infectionFeedRoster.set(m.id, !!m.player.zombie);
}
function syncOnlineInfectionFeed(m) {
  if (modeIndex !== 5 || !Array.isArray(m.players)) return;
  const round = m.round ?? infectionFeedRound,
    changed = round !== infectionFeedRound,
    next = new Map();
  // Індекс джерел потрібен лише у знімках із новим зараженням.
  let byId = null;
  for (const p of m.players) {
    if (p.awaitingDeployment || p.botControlled) continue;
    const infected = !!p.zombie;
    if (!changed && infected && !p.dead && infectionFeedRoster.get(p.id) === false) {
      // Вказуємо джерело лише коли його визначає авторитетна подія.
      const e = m.events?.find((e) => e.type === 'zombieSpawn152' && e.target === p.id),
        source = e?.source != null
          ? (byId ??= new Map(m.players.map(p => [p.id, p]))).get(e.source)
          : null;
      addInfectionFeed(p, source);
    }
    next.set(p.id, infected);
  }
  infectionFeedRound = round;
  infectionFeedRoster = next;
}
function feedRow(f) {
  let r = document.createElement('div'),
    m = f.meta;
  r.className = 'killCombatFeed';
  if (m?.selfDeath || (m?.source != null && m.source === m.target)) {
    const n = document.createElement('span');
    n.className = 'killName';
    n.textContent = m.victim || m.killer || f.s;
    n.style.color = actorUiColor({team: m.victimTeam ?? m.killerTeam, zombie: m.victimZombie ?? m.killerZombie}) || '#fff';
    r.append(n);
    const cause = document.createElement('span');
    cause.className = 'killCause';
    cause.textContent = '— ' + ownDeathReason(m);
    r.append(cause);
    return r;
  }
  if (m?.teamChange288) {
    r.className = 'killCombatFeed teamChangeFeed';
    const n = (label, t, preserveCase = false) => {
      const el = document.createElement('span');
      if (preserveCase) el.dataset.preserveCase = '';
      el.textContent = label;
      if (Number.isInteger(t)) el.style.color = teams[t]?.hex || '#fff';
      r.append(el);
    };
    n(m.name, undefined, true);
    n(feedText("CHANGED TEAM:", "ЗМІНИВ КОМАНДУ:"));
    n(feedText(...teamNames[m.from]), m.from);
    n('→');
    n(feedText(...teamNames[m.to]), m.to);
    return r;
  }
  if (m?.infection) {
    r.className = 'killCombatFeed infectionCombatFeed';
    const addName = (n) => {
      const e = document.createElement('span');
      e.className = 'killName';
      e.textContent = n;
      e.style.color = teamUiColor(1, true);
      r.append(e);
    };
    if (m.attacker) addName(m.attacker);
    const status = document.createElement('span');
    status.className = 'infectionFeedLabel';
    status.style.color = teamUiColor(1, true);
    status.textContent = m.attacker
      ? labelGameModes("INFECTED", "ЗАРАЗИВ")
      : labelGameModes("INFECTED:", "ЗАРАЖЕНО:");
    r.append(status);
    addName(m.victim);
    return r;
  }
  if (!m?.killer || !m?.victim) {
    const message = document.createElement('span');
    message.className = 'killFeedMessage';
    message.textContent = f.s;
    r.append(message);
    return r;
  }
  r.className = 'killCombatFeed';
  const name = (n, t, zombie) => {
    const index = actorUiTeam({team: t, zombie});
    const el = document.createElement('span');
    el.className = 'killName';
    el.style.color = teamUiColor(index, infectedUiMode()) || '#fff';
    el.textContent = (cfg.colorblindTeams === true && Number.isInteger(index) ? teamAccessibilitySymbol(index) + ' ' : '') + n;
    return el;
  };
  r.append(name(m.killer, m.killerTeam, m.killerZombie));
  // Події вже впорядковані за внеском шкоди. У стрічці тільки
  // той, хто добив, і один найвагоміший помічник; статистику не обрізаємо.
  const helper = (Array.isArray(m.assist178) ? m.assist178 : []).find(h => h && typeof h.name === 'string' && h.name);
  if(helper){
    const plus = document.createElement('span');
    plus.className = 'killAssistSeparator';
    plus.textContent = '+';
    r.append(plus, name(helper.name, helper.team ?? m.killerTeam, helper.zombie));
  }
  const item = document.createElement('span');
  item.className = 'killWeapon';
  const key = String(m.weapon || 'UNKNOWN').toUpperCase();
  if (['KNIFE', 'SHOVEL', 'MELEE'].includes(key)) item.dataset.weaponSize = 'melee';
  let src;
  try {
    src = killIcon(key, m.knife, m.finish133, m.special || m.grenadeKind147 || m.kind, m.optic116);
  } catch {}
  if (src) {
    const im = uiElement('img', 'ui-equipmentStrip-im-img');
    im.src = src;
    im.alt = weaponDisplay(key, m.knife, m.special || m.grenadeKind147 || m.kind);
    im.title = im.alt;
    item.append(im);
  } else
    item.append(
      svgIcon(
        'M12 2a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14zm-4 7a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm8 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
        'Elimination'
      )
    );
  r.append(item);
  if (m.head) {
    let h = document.createElement('span');
    h.className = 'killHeadEquipmentStrip';
    h.append(window.createGameIcon('headshot', gameLanguage === 'uk' ? "ВЛУЧАННЯ В ГОЛОВУ" : "HEADSHOT"));
    r.append(h);
  }
  r.append(name(m.victim, m.victimTeam, m.victimZombie));
  return r;
}

// Зберігаємо DOM-вузол кожної події: перебудова списку при кожному вбивстві перезапускає анімації та спричиняє стрибки.
const combatFeedNodes = new Map();
const combatFeedExitMs = 260;
let combatFeedPresentationKey = '';
function resetCombatFeedView() {
  combatFeedNodes.clear();
  combatFeedPresentationKey = '';
  $('feed').replaceChildren();
}
function renderCombatFeed(entries, now = performance.now()) {
  // У порожній стрічці не створюємо Set/масив/ключ оформлення.
  // Вихідні анімації продовжують виконуватися, доки існують вузли.
  if (!entries.length && !combatFeedNodes.size) return;
  const root = $('feed'),
    active = entries.slice(-5),
    activeSet = new Set(active);
  const presentationKey = JSON.stringify([modeIndex, cfg.colorblindTeams, cfg.colorblindPalette, gameLanguage]);
  const appearanceChanged = presentationKey !== combatFeedPresentationKey;
  combatFeedPresentationKey = presentationKey;
  // Найстаріша подія займає рядок 0. При завершенні або переповненні зсувається вгору й згасає, інші плавно займають нові місця.
  let leavingCount = 0;
  for (const [event, record] of combatFeedNodes) {
    if (record.exitAt !== null) {
      if (now >= record.exitAt) {
        record.node.remove();
        combatFeedNodes.delete(event);
      } else leavingCount++;
    } else if (!activeSet.has(event)) {
      record.node.classList.remove('killFeedEntering');
      record.exitAt = now + combatFeedExitMs;
      record.node.style.setProperty('--kill-index', String(Math.min(-1, record.index - 1)));
      record.node.classList.add('killFeedLeaving');
      leavingCount++;
    }
  }
  // Обмежуємо відокремлені анімації при сплеску серверних подій.
  if (leavingCount > 5)
    for (const [event, record] of combatFeedNodes) {
      if (leavingCount <= 5) break;
      if (record.exitAt !== null) {
        record.node.remove();
        combatFeedNodes.delete(event);
        leavingCount--;
      }
    }
  for (let i = 0; i < active.length; i++) {
    const event = active[i];
    let record = combatFeedNodes.get(event);
    if (!record) {
      const node = document.createElement('div');
      node.className = 'killFeedLine killFeedEntering';
      node.style.setProperty('--kill-index', String(i));
      node.append(feedRow(event));
      root.append(node);
      combatFeedNodes.set(event, { node, index: i, exitAt: null, enterAt: now + combatFeedExitMs });
    } else {
      if (now >= record.enterAt) record.node.classList.remove('killFeedEntering');
      if (appearanceChanged) record.node.replaceChildren(feedRow(event));
      if (record.index !== i) {
        record.index = i;
        record.node.style.setProperty('--kill-index', String(i));
      }
    }
  }
}

const modelCache = new Map();

for (const [id, iconName, label] of [
  ['hp', 'health', 'Health'],
  ['armor', 'vest', 'Armor']
]) {
  const value = $(id),
    icon = value.parentElement.querySelector('small');
  icon.classList.add('vitalIcon', id === 'hp' ? 'healthIcon' : 'armorIcon');
  icon.setAttribute('aria-label', label);
  icon.replaceChildren(window.createGameIcon(iconName));
  value.setAttribute('aria-label', label);
}
