// Екран блокування акаунта адміністратором та подання оскарження.
'use strict';
window.accountBanUI = (() => {
  const tr = (en, uk) => document.documentElement.lang === 'uk' ? uk : en;
  const node = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = String(text);
    return e;
  };
  function duration(until) {
    if (!until) return tr("PERMANENT", "БЕЗСТРОКОВО");
    const date = new Date(until);
    return Number.isFinite(+date)
      ? date.toLocaleString(document.documentElement.lang || 'en', { dateStyle: 'medium', timeStyle: 'short' })
      : tr("NOT AVAILABLE", "НЕДОСТУПНО");
  }
  function render(container, options) {
    const card = node('section', 'accountBanCard'),
      hero = node('header', 'accountBanHero'),
      logo = node('img', 'accountBanLogo');
    logo.src = 'game/assets/ui/kubumix-mark.webp';
    logo.alt = 'KUBUMIX';
    logo.width = 64;
    logo.height = 64;
    const title = node('h1', 'accountBanTitle', tr('ACCOUNT BLOCKED', 'АКАУНТ ЗАБЛОКОВАНО'));
    title.id = 'accountTitle';
    hero.append(logo, title);
    const description = node('p', 'accountBanDescription', tr(
      "YOUR KUBUMIX ACCOUNT IS BLOCKED BY AN ADMINISTRATOR. YOU CANNOT SIGN IN UNTIL THE RESTRICTION IS REMOVED",
      "ВАШ АКАУНТ KUBUMIX ЗАБЛОКОВАНО АДМІНІСТРАТОРОМ. ВИ НЕ МОЖЕТЕ УВІЙТИ, ДОКИ БЛОКУВАННЯ НЕ БУДЕ ЗНЯТО"
    ));
    const fields = node('div', 'accountBanFields');
    const row = (name, value) => {
      const r = node('div', 'accountBanRow'), v = node('strong', 'accountBanValue', value);
      r.append(node('span', 'accountBanKey', name), v);
      fields.append(r);
      return v;
    };
    row(tr("BAN TYPE", "ТИП БЛОКУВАННЯ"), tr("ADMINISTRATOR", "АДМІНІСТРАТОР"));
    row(tr("PLAYER ID", "ID ГРАВЦЯ"), options.playerId ?? '—').dataset.noTranslate = '';
    const reason = row(tr("REASON", "ПРИЧИНА"), options.reason || tr("NOT SPECIFIED", "НЕ ЗАЗНАЧЕНО"));
    if (options.reason) reason.dataset.noTranslate = '';
    row(tr("DURATION", "ТЕРМІН БЛОКУВАННЯ"), duration(options.until));
    const hint = node('p', 'accountBanHint', tr(
      "IF YOU BELIEVE THE DECISION IS INCORRECT, YOU CAN APPEAL TO THE ADMINISTRATOR",
      "ЯКЩО ВИ ВВАЖАЄТЕ РІШЕННЯ ПОМИЛКОВИМ, МОЖЕТЕ НАДІСЛАТИ ОСКАРЖЕННЯ АДМІНІСТРАТОРУ"
    ));
    const actions = node('div', 'accountBanActions');
    function button(text, action, primary = false) {
      const b = node('button', primary ? 'accountBanButton accountBanPrimary' : 'accountBanButton', text);
      b.type = 'button';
      b.onclick = () => action(b);
      actions.append(b);
      return b;
    }
    if (options.appeal) button(tr('APPEAL BAN', 'ОСКАРЖИТИ БЛОКУВАННЯ'), options.appeal, true);
    const back = button(tr('RETRY', 'СПРОБУВАТИ ЗНОВУ'), options.back);
    card.append(hero, description, fields, hint, actions);
    container.replaceChildren(card);
    back.focus();
    return card;
  }
  return Object.freeze({ render });
})();
