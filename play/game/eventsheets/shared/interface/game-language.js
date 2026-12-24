// Реєстр мов, збереження вибраної мови та локалізація.

'use strict';

// Єдиний формат повної дати для профілю і сповіщень.
function formatGameDate(date, language) {
  if (!Number.isFinite(date.getTime())) return '—';
  const options = { day: '2-digit', month: 'long', year: 'numeric' };
  if (language === 'uk') {
    const parts = new Intl.DateTimeFormat('uk-UA', options).formatToParts(date);
    const part = type => parts.find(item => item.type === type)?.value;
    return part('day') + ' ' + part('month') + ' ' + part('year') + 'р.';
  }
  return date.toLocaleDateString(language === 'en' ? 'en-GB' : language, options);
}

function formatGameTime(date, language) {
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language === 'uk' ? 'uk-UA' : language, {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date);
  return parts.find(p => p.type === 'hour').value + ':' + parts.find(p => p.type === 'minute').value;
}

// Єдиний реєстр мов гри: англійська є основною для нових профілів.
const gameLanguages = Object.freeze([
  ['en', 'ENGLISH'],
  ['uk', "УКРАЇНСЬКА"],
  ['pl', 'POLSKI'],
  ['de', 'DEUTSCH'],
  ['es', 'ESPAÑOL'],
  ['pt-BR', 'PORTUGUÊS (BRASIL)'],
  ['fr', 'FRANÇAIS'],
  ['tr', 'TÜRKÇE'],
  ['it', 'ITALIANO'],
  ['id', 'BAHASA INDONESIA'],
  ['cs', 'ČEŠTINA'],
  ['ro', 'ROMÂNĂ']
]);
// Під час першого запуску використовуємо English, незалежно від мови браузера.
let gameLanguage = 'en';
try {
  const saved = accountStore.getItem('language');
  if (gameLanguages.some(([code]) => code === saved)) gameLanguage = saved;
} catch {}
// Зберігаємо лише перевірений код мови.
function setGameLanguage(lang = gameLanguage) {
  gameLanguage = gameLanguages.some(([code]) => code === lang) ? lang : 'en';
  document.documentElement.lang = gameLanguage;
  try {
    accountStore.setItem('language', gameLanguage);
  } catch {}
}
function localize(s) {
  return window.translateUiText?.(s) ?? s;
}
function gameText(en, uk) {
  return gameLanguage === 'uk' ? uk : en;
}
setGameLanguage();
