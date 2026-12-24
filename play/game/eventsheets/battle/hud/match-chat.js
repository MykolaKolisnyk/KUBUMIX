// Чат матчу: фільтр, оформлення, канали, ввід та локальні налаштування.

'use strict';

let serverRound = 1,
  serverRoster = [],
  chatLocalGate = chatModeration.gate(),
  chatIncoming = new Map(),
  chatIncomingTimes = [];
let chatPreference = true,
  chatEnabled = false;
try {
  const saved = accountStore.getItem('show_chat');
  if (saved !== null) chatPreference = saved === '1';
} catch {}
function applyChatPreference() {
  const next = chatPreference,
    changed = chatEnabled !== next;
  chatEnabled = next;
  $('matchChat').classList.toggle('matchChatDisabled', !chatEnabled);
  if (!chatEnabled) {
    $('chatInput').value = '';
    if (state === 'chat') closeChat();
    if (changed) resetMatchChat();
  }
  for (const input of document.querySelectorAll('[data-chat-switch]')) {
    input.checked = chatEnabled;
    input.disabled = false;
  }
}
function setChatEnabled(enabled) {
  chatPreference = !!enabled;
  try {
    accountStore.setItem('show_chat', chatPreference ? '1' : '0');
  } catch {}
  applyChatPreference();
}
applyChatPreference();

function resetMatchChat() {
  const log = $('chatLog');
  for (const row of log.children) clearTimeout(row._fade);
  log.replaceChildren();
  log.scrollTop = 0;
  chatLocalGate = chatModeration.gate();
  chatIncoming.clear();
  chatIncomingTimes.length = 0;
}
function scrollChat() {
  const log = $('chatLog'),
    editing = $('matchChat').classList.contains('editing');
  const visible = [...log.children].filter((row) => !row.classList.contains('old')).slice(-7),
    keep = new Set(visible);
  for (const row of log.children) row.classList.toggle('matchChatOverflow', !keep.has(row));
  if (editing) {
    log.scrollTop = log.scrollHeight;
    return;
  }

  if (log.clientHeight > 0)
    while (visible.length > 1 && log.getBoundingClientRect().top < 4)
      visible.shift().classList.add('matchChatOverflow');
  log.scrollTop = 0;
}

function chatLimitNotice(wait) {
  const seconds = Math.max(1, Math.ceil(wait / 1000));
  matchChatWarning(
    chatSeconds(
      "ANTI-SPAM: NEXT MESSAGE IN {seconds}S.",
      "АНТИСПАМ: НАСТУПНЕ ПОВІДОМЛЕННЯ ЧЕРЕЗ {seconds}С.",
      seconds
    )
  );
}
function chatText(en, uk) {
  return localizedGameText(en, uk);
}
function chatSeconds(en, uk, seconds) {
  return chatText(en, uk).replace(/\{seconds\}/g, () => String(seconds));
}
function chatFilterNotice(result) {
  if (result.reason === 'rate') return chatLimitNotice(result.waitMs);
  const uk = gameLanguage === 'uk',
    secs = Math.max(1, Math.ceil((Number(result.waitMs) || 30000) / 1000));
  const messages = {
    muted: ["CHAT TEMPORARILY MUTED ({seconds}S).", "ЧАТ ТИМЧАСОВО ЗАБЛОКОВАНО ({seconds}С)."],
    duplicate: ["PLEASE DO NOT REPEAT MESSAGES.", "НЕ ПОВТОРЮЙТЕ ОДНАКОВІ ПОВІДОМЛЕННЯ."],
    spam: ["SPAM IS NOT ALLOWED.", "СПАМ ЗАБОРОНЕНО."],
    length: ["MESSAGE IS TOO LONG.", "ПОВІДОМЛЕННЯ ЗАДОВГЕ."],
    links: ["LINKS AND PERSONAL CONTACT DETAILS ARE NOT ALLOWED.", "ПОСИЛАННЯ Й КОНТАКТНІ ДАНІ ЗАБОРОНЕНО."],
    empty: ["ENTER A MESSAGE.", "ВВЕДІТЬ ПОВІДОМЛЕННЯ."]
  };
  const pair = messages[result.reason] || [
    "SUCH MESSAGES ARE NOT ALLOWED IN CHAT. PLEASE FOLLOW THE CHAT RULES.",
    "ТАКІ ВИСЛОВЛЮВАННЯ В ЧАТІ ЗАБОРОНЕНІ. ДОТРИМУЙТЕСЯ ПРАВИЛ СПІЛКУВАННЯ."
  ];
  matchChatWarning(chatSeconds(pair[0], pair[1], secs));
}
function matchChatWarning(message) {
  if (!chatEnabled) return;
  chatLine('', message, 'system', 0, null, true);
}
function chatSubmitAllowed(value) {
  if (!chatEnabled) return null;
  const result = chatModeration.submit(chatLocalGate, value, performance.now());
  if (!result.ok) {
    const input = $('chatInput'),
      content = chatModeration.inspect(value);
    // Зберігаємо безпечні чернетки під час затримки, відхилений вміст видаляємо негайно.
    if (!content.ok || !['rate', 'muted'].includes(result.reason)) input.value = '';
    const feedback = result.reason === 'rate' && !content.ok ? content : result;
    chatFilterNotice(feedback);
    if (state === 'chat') input.focus();
    return null;
  }
  return result.text;
}
function acceptIncomingChat(m) {
  const actor = typeof m.actor === 'string' ? m.actor.slice(0, 100) : String(m.name || 'Player').slice(0, 48),
    now = performance.now();
  chatIncomingTimes = chatIncomingTimes.filter((t) => now - t < 15000);
  if (chatIncomingTimes.length >= 40) return false;
  if (!chatIncoming.has(actor)) {
    if (chatIncoming.size >= 64) chatIncoming.delete(chatIncoming.keys().next().value);
    chatIncoming.set(actor, chatModeration.gate());
  }
  const result = chatModeration.submit(chatIncoming.get(actor), m.text, now);
  if (!result.ok) return false;
  chatIncomingTimes.push(now);
  return true;
}
let chatLayoutFrame = 0;
function scheduleChatLayout() {
  if (chatLayoutFrame || $('matchChat').classList.contains('editing')) return;
  chatLayoutFrame = requestAnimationFrame(() => {
    chatLayoutFrame = 0;
    if (!$('matchChat').classList.contains('editing')) scrollChat();
  });
}
window.addEventListener('resize', scheduleChatLayout);
new MutationObserver(scheduleChatLayout).observe($('chatLog'), { subtree: true, childList: true });
document.fonts?.ready.then(scheduleChatLayout);
function chatActorIsBot(id) {
  return String(id || '').startsWith('botControlled-') ||
    (!!id && serverRoster.some((p) => p.id === id && (p.botControlled || p.bot === true)));
}
function chatLine(name, value, channel = 'system', team = 0, roleMessage = null, isLocalChatWarning = false) {
  if (!chatEnabled) return;
  // Боти ніколи не є авторами чату, включно з онлайн-AI. Перевіряємо це до модерації та роботи з DOM.
  if (netActive && chatActorIsBot(roleMessage?.actor)) return;
  if (!netActive && channel !== 'system' && !roleMessage?.self) return;
  // Лише локально сформовані фіксовані системні попередження обходять фільтр тексту користувачів.
  if (isLocalChatWarning) {
    channel = 'system';
  } else {
    const moderation = chatModeration.inspect(value);
    if (!moderation.ok) return;
    value = moderation.text;
  }
  channel = ['all', 'team', 'system'].includes(channel) ? channel : 'all';
  const log = $('chatLog'),
    row = document.createElement('div'),
    a = uiElement('b', 'ui-serverTools-chatLine-a-b'),
    b = uiElement('span', 'ui-serverTools-chatLine-b-span');
  if (roleMessage?.actor) row.dataset.actor=roleMessage.actor;
  row.className = 'chatline ' + channel + (isLocalChatWarning ? ' matchChatWarning' : '');
  a.style.color = isLocalChatWarning ? '#ffc071' : channel === 'system' ? '#d9b275' : teamUiColor(team, infectedUiMode()) || '#fff';
  const message = value.trim().slice(0, 280),
    displayName =
      channel === 'system'
        ? ''
        : chatModeration.label(String(name ?? ''), gameLanguage === 'uk' ? 'Гравець' : 'Player', 32);
  a.textContent =
    channel === 'system'
      ? chatText("SYSTEM", "СИСТЕМА")
      : (channel === 'team' ? chatText("[TEAM]", "[КОМАНДА]") + ' ' : '') + displayName;
  if (message.length > 40 && !/\s/.test(message)) b.classList.add('matchChatUnbrokenText');
  b.textContent =
    ': ' +
    (channel === 'system' && !isLocalChatWarning && window.translateUiText
      ? window.translateUiText(message)
      : message);
  if (channel !== 'system') {
    a.dataset.preserveCase = '';
    b.dataset.preserveCase = '';
    const self = roleMessage?.self === true || !!(netActive && roleMessage?.actor === myId);
    const actor = self
      ? player
      : netActive
        ? serverRoster.find((p) => p.id === roleMessage?.actor) || {
            id: roleMessage?.actor,
            level142: roleMessage?.level142,
            reportProof: roleMessage?.proof
          }
        : bots.find((p) => p.name === name);
    const bot = !self && (!netActive || actor?.botControlled);
    const identity = document.createElement('span');
    identity.className = 'matchChatIdentity';
    if (channel === 'team') {
      const tag = document.createElement('span');
      tag.className = 'matchChatTeam';
      tag.textContent = chatText("[TEAM]", "[КОМАНДА]");
      tag.style.color = a.style.color;
      identity.append(tag);
    }
    a.textContent = displayName;
    // Спочатку нік кольором команди, потім рівень у квадратних дужках.
    a.textContent = displayName.replace(/:\s*$/, '');
    const level = document.createElement('span');
    level.className = 'matchChatLevel';
    level.textContent = '[' + window.getMatchPlayerLevel(actor, self, bot) + ']:';
    level.style.color = a.style.color;
    identity.append(a, level);
    if (
      (self ? shopEconomy.premium.active : Number(roleMessage?.premiumUntil) > Date.now()) &&
      window.makePremiumCrown
    )
      identity.append(window.makePremiumCrown());
    b.textContent = ' ' + message;
    row.append(identity, b);
  } else row.append(a, b);
  const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 12;
  // Об'єднуємо послідовні локальні попередження, щоб часті кліки не переповнювали журнал.
  if (isLocalChatWarning && log.lastElementChild?.classList.contains('matchChatWarning')) {
    clearTimeout(log.lastElementChild._fade);
    log.lastElementChild.remove();
  }
  log.append(row);
  while (log.children.length > 60) {
    const first = log.firstChild;
    clearTimeout(first._fade);
    first.remove();
  }
  if (isLocalChatWarning || follow || !$('matchChat').classList.contains('editing')) scrollChat();
  row._fade = setTimeout(() => {
    if (!row.isConnected) return;
    row.classList.add('old');
    if (!$('matchChat').classList.contains('editing')) scrollChat();
  }, 18000);
}

function setChatChannel(channel) {
  channel = channel === 'team' ? 'team' : 'all';
  $('chatChannel').value = channel;
  $('matchChat').dataset.channel = channel;
  const uk = gameLanguage === 'uk';
  $('chatChannelLabel').textContent = channel === 'team' ? (uk ? 'КОМАНДА' : 'TEAM') : uk ? 'УСІМ' : 'ALL';
  $('chatChannelLabel').setAttribute('aria-pressed', String(channel === 'team'));
  $('chatChannelLabel').title = uk ? "ЗМІНИТИ КАНАЛ" : "SWITCH CHANNEL";
  $('chatInput').placeholder = uk ? "ENTER — УСІМ, T — КОМАНДІ" : "ENTER — ALL, T — TEAM";
  $('chatForm').querySelector('button[type=submit]').textContent = uk ? "НАДІСЛАТИ" : "SEND";
}
$('chatChannelLabel').onclick = () => {
  setChatChannel($('chatChannel').value === 'team' ? 'all' : 'team');
  $('chatInput').focus();
};
function openChat(channel) {
  if (!chatEnabled || !netActive || state !== 'play') return;
  state = 'chat';
  sendIdle();
  keys = {};
  mouse = [false, false];
  release();
  $('board').hidden = true;
  $('matchChat').classList.add('editing');
  $('chatForm').hidden = false;
  setChatChannel(channel);
  scrollChat();
  $('chatInput').focus();
}
function closeChat() {
  if (state !== 'chat') return;
  $('chatForm').hidden = true;
  $('matchChat').classList.remove('editing');
  scrollChat();
  $('chatInput').blur();
  keys = {};
  mouse = [false, false];
  pressedKeyboardBindings.clear();
  state = 'play';
  lock();
}
$('chatForm').onsubmit = (e) => {
  e.preventDefault();
  let raw = $('chatInput').value;
  if (!raw.trim()) {
    closeChat();
    return;
  }
  const value = chatSubmitAllowed(raw);
  if (!value) return;
  send({ type: 'chat', text: value, channel: $('chatChannel').value });
  $('chatInput').value = '';
  closeChat();
};
document.addEventListener(
  'keydown',
  (e) => {
    if (state === 'chat' && e.code === 'Enter' && e.repeat) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (state === 'chat' && e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeChat();
    } else if (
      !window.isBattleSettingsOpen?.() &&
      chatEnabled &&
      state === 'play' &&
      netActive &&
      !e.repeat &&
      ['Enter', 'KeyT'].includes(e.code)
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openChat(e.code === 'KeyT' ? 'team' : 'all');
    }
  },
  true
);
