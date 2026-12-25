// Реєстр підтримуваних мов та локалізація за мовою сайту.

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
// Вибрана мова сайту успадковується грою; без вибору стандартом є English.
let gameLanguage = 'en';
function setGameLanguage(lang = window.siteSession?.language() || 'en') {
  gameLanguage = gameLanguages.some(([code]) => code === lang) ? lang : 'en';
  document.documentElement.lang = gameLanguage;
}
function localize(s) {
  return window.translateUiText?.(s) ?? s;
}
function gameText(en, uk) {
  return gameLanguage === 'uk' ? uk : en;
}
setGameLanguage();
