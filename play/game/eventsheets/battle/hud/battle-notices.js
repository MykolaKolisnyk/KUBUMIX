// Бойові сповіщення та стрічка подій.

'use strict';

function legacyChatNotice(text) {
  if (typeof text !== 'string') return false;
  return (
    /^(?:Зачекайте \d+ с перед наступним повідомленням|Wait \d+s before sending another message|Антиспам: наступне повідомлення через \d+ с\.|Anti-spam: next message in \d+s\.|Чат тимчасово заблоковано \(\d+ с\)\.|Chat temporarily muted \(\d+s\)\.)$/.test(
      text
    ) ||
    [
      "PLEASE DO NOT REPEAT MESSAGES.",
      "НЕ ПОВТОРЮЙТЕ ОДНАКОВІ ПОВІДОМЛЕННЯ.",
      "SPAM IS NOT ALLOWED.",
      "СПАМ ЗАБОРОНЕНО.",
      "MESSAGE IS TOO LONG.",
      "ПОВІДОМЛЕННЯ ЗАДОВГЕ.",
      "LINKS AND PERSONAL CONTACT DETAILS ARE NOT ALLOWED.",
      "ПОСИЛАННЯ Й КОНТАКТНІ ДАНІ ЗАБОРОНЕНО.",
      "MESSAGE BLOCKED BY CHAT SAFETY FILTER.",
      "ПОВІДОМЛЕННЯ ЗАБЛОКОВАНО ФІЛЬТРОМ ЧАТУ.",
      "SUCH MESSAGES ARE NOT ALLOWED IN CHAT. PLEASE FOLLOW THE CHAT RULES.",
      "ТАКІ ВИСЛОВЛЮВАННЯ В ЧАТІ ЗАБОРОНЕНІ. ДОТРИМУЙТЕСЯ ПРАВИЛ СПІЛКУВАННЯ."
    ].includes(text)
  );
}
const battleNoticeQueue = [];
function renderBattleNotices() {
  const panel = $('notice');
  if (!panel) return;
  panel.replaceChildren(...battleNoticeQueue.map(({text}) => {
    const row = document.createElement('div');
    row.className = 'battleNoticeRow';
    row.textContent = text;
    return row;
  }));
}
function clearBattleNotices() {
  battleNoticeQueue.length = 0;
  renderBattleNotices();
  if (typeof hideCombatFeedback === 'function') hideCombatFeedback();
}
function tickBattleNotices() {
  const now = performance.now();
  if (state === 'menu' || $('hud').classList.contains('spectating')) {
    if (battleNoticeQueue.length || (typeof combatFeedback !== 'undefined' && !combatFeedback.hidden)) clearBattleNotices();
    return;
  }
  const active = battleNoticeQueue.filter(item => item.until > now);
  if (active.length === battleNoticeQueue.length) return;
  battleNoticeQueue.splice(0, battleNoticeQueue.length, ...active);
  renderBattleNotices();
}
function notice(text, sec = 2) {
  if (legacyChatNotice(text)) {
    if (typeof matchChatWarning === 'function') matchChatWarning(text);
    else if (typeof chatLine === 'function') chatLine('', text, 'system');
    return;
  }
  // Кожна подія має власний час показу, а повтор не створює дубліката.
  if (!text || state === 'menu' || $('hud').classList.contains('spectating')) return;
  text = String(text).replace(/[.。]+$/, '');
  const until = performance.now() + Math.max(0.1, Number(sec) || 2) * 1000;
  const existing = battleNoticeQueue.find(item => item.text === text);
  if (existing) {
    existing.until = until;
    return;
  }
  battleNoticeQueue.push({text, until});
  if (battleNoticeQueue.length > 3) battleNoticeQueue.shift();
  renderBattleNotices();
}
// Спільний цикл для онлайн та ботів: без створення нового масиву на кожному кроці.
function tickCombatFeed(dt) {
  let live = 0;
  for (const event of feed) {
    event.t -= dt;
    if (event.t > 0) feed[live++] = event;
  }
  feed.length = live;
}

function addFeed(s, meta) {
  feed.push({ s, t: 5, meta });
  if (feed.length > 5) feed.shift();
}
