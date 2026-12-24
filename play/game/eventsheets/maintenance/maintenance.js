// Клієнтський режим технічних робіт: лише читання серверного стану, блокування нових боїв і відображення таймера в меню.
// Режим технічних робіт. Таймер не має права змінювати серверний статус.
'use strict';
(() => {
  const endpoint = 'https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/maintenance';
  const relay = 'https://kubumix-server.onrender.com/maintenance.json';
  let status = null, offset = 0, pending = null, layer = null, timer = null, message = null;
  let previousInert = [];
  const tr = (en, uk) => window.translateUiText?.(en) ?? (document.documentElement.lang === 'uk' ? uk : en);
  const valid = v => v && typeof v.enabled === 'boolean' && Number.isSafeInteger(v.revision) && v.revision >= 0 &&
    (!v.enabled || Number.isFinite(Date.parse(v.ends_at))) && typeof v.message === 'string';
  const menuVisible = () => {
    const boot = document.getElementById('bootScreen'), gate = document.getElementById('accountGate');
    return typeof state !== 'undefined' && state === 'menu' &&
      !boot?.hasAttribute('data-initial-load') && (!gate || gate.hidden) &&
      !document.documentElement.hasAttribute('data-session-start');
  };
  function make(tag, cls, text) {
    const n = document.createElement(tag); if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  const setText=(n,s)=>{if(n.textContent!==s)n.textContent=s;};
  // Створює діалог один раз і оновлює текст, повідомлення та час до орієнтовного завершення.
  function render() {
    if (!layer) {
      layer = make('section','maintenanceOverlay');
      layer.id = 'gameMaintenanceScreen'; layer.hidden = true;
      layer.setAttribute('role','dialog'); layer.setAttribute('aria-modal','true');
      layer.setAttribute('aria-labelledby','maintenanceHeading'); layer.tabIndex = -1;
      layer.dataset.noTranslate = '';
      const card = make('div','maintenanceCard'), icon = make('span','maintenanceIcon');
      icon.setAttribute('aria-hidden','true');
      const heading=make('h1','', ''); heading.id='maintenanceHeading';
      const description=make('p','maintenanceDescription');
      message=make('p','maintenanceMessage'); message.hidden=true;
      const caption=make('p','maintenanceCaption');
      timer=make('div','maintenanceTimer'); timer.setAttribute('role','timer');timer.setAttribute('aria-live','off');
      const titleRow=make('div','maintenanceHeader'); titleRow.append(icon,heading);
      const timeBox=make('div','maintenanceTimeBox'); timeBox.append(caption,timer);
      card.append(titleRow,description,message,timeBox);
      layer.append(card); document.body.append(layer);
    }
    const [heading,desc,caption] = [layer.querySelector('h1'),layer.querySelector('.maintenanceDescription'),layer.querySelector('.maintenanceCaption')];
    // Перечитуємо перекладені рядки, поки словники локалізації завершують завантаження.
    setText(heading,tr("TECHNICAL MAINTENANCE","ТЕХНІЧНІ РОБОТИ"));
    setText(desc,tr("KUBUMIX IS UNDERGOING MAINTENANCE. THE GAME WILL BE AVAILABLE WHEN WORK IS COMPLETED.","ТРИВАЄ ТЕХНІЧНЕ ОБСЛУГОВУВАННЯ KUBUMIX. ГРА СТАНЕ ДОСТУПНОЮ ПІСЛЯ ЗАВЕРШЕННЯ РОБІТ."));
    setText(caption,tr("ESTIMATED COMPLETION","ОРІЄНТОВНЕ ЗАВЕРШЕННЯ"));
    const seconds=Math.max(0,Math.ceil((Date.parse(status.ends_at)-(Date.now()+offset))/1000));
    setText(timer,[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':'));
    // Вибирає переклад за мовою гри; якщо переклад пропущено, показує англійський.
    // Старе повідомлення без мовного словника показуємо лише українською.
    const locale = document.documentElement.lang || 'en';
    const localized = status.translations?.[locale] || status.translations?.en ||
      (locale === 'uk' && !Object.keys(status.translations || {}).length ? status.message : '');
    setText(message,localized); message.hidden=!localized;
  }
  // Показує екран тільки в меню, не перериваючи активний матч; повертає доступ після вимкнення робіт.
  function sync() {
    const show = !!status?.enabled && menuVisible();
    if (show) {
      render();
      if (layer.hidden) {
        window.gameLoading?.endMatch();
        layer.hidden=false;
        previousInert=[];
        for(const n of Array.from(document.body.children)) {
          if(n===layer || ['SCRIPT','STYLE','LINK'].includes(n.tagName)) continue;
          previousInert.push([n,n.inert]); n.inert=true;
        }
        layer.focus({preventScroll:true});
      }
    } else if(layer && !layer.hidden) {
      layer.hidden=true;
      for(const [n,was] of previousInert) n.inert=was;
      previousInert=[];
    }
  }
  // Приймає лише валідний стан з нестарішою ревізією та синхронізує серверний час.
  function apply(v) {
    if (!valid(v) || (status && v.revision < status.revision)) return false;
    if(Number.isFinite(v.server_now)) offset=v.server_now-Date.now();
    const {enabled,ends_at,message,revision,updated_at}=v;
    // Резервний relay може ще не надсилати переклади; не втрачаємо їх для тієї самої ревізії.
    const translations = v.translations && typeof v.translations === 'object' && !Array.isArray(v.translations)
      ? Object.fromEntries(Object.entries(v.translations).filter(([key, value]) =>
        ['uk','en','pl','de','es','pt-BR','fr','tr','it','id','cs','ro'].includes(key) && typeof value === 'string' && value.trim()))
      : status?.revision === revision ? status.translations : undefined;
    status={enabled,ends_at,message,revision,updated_at,translations};
    sync(); return true;
  }
  async function get(url) {
    const controller=new AbortController(), t=setTimeout(()=>controller.abort(),2800);
    try {
      const r=await fetch(url,{cache:'no-store',credentials:'omit',signal:controller.signal});
      if(!r.ok) throw Error('status unavailable');
      const v=await r.json(); if(!valid(v)) throw Error('invalid status');
      return v;
    } finally {clearTimeout(t);}
  }
  // Завантажує актуальний стан із сервера або резервного джерела, об’єднуючи паралельні запити.
  function refresh(direct=false) {
    if(pending) return direct ? pending.then(()=>refresh(true)) : pending;
    pending=(async()=>{
      try {
        let result=direct?await get(endpoint):await get(relay).catch(()=>get(endpoint));
        // Поки relay не передає словник, читаємо його лише для нової ревізії активних робіт.
        if (!direct && result.enabled && !result.translations &&
           (status?.revision !== result.revision || status?.translations === undefined)) {
          const localized = await get(endpoint).catch(()=>null);
          if (localized && localized.revision >= result.revision) result=localized;
        }
        apply(result); return status;
      } catch { return status; }
      finally { pending=null; }
    })();
    return pending;
  }
  // Блокує початок нового матчу під час активних робіт. Нуль таймера не вимикає режим.
  function allowNewMatch() { if(!status?.enabled) return true; sync(); return false; }
  // Відмова ретранслятора містить авторитетний знімок; пряме читання підтримує старі ретранслятори.
  function rejectJoin(v) { if(v) apply(v); void refresh(true); sync(); }
  document.addEventListener('keydown',e=>{
    if(layer && !layer.hidden){ e.preventDefault();e.stopImmediatePropagation(); }
  },true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();void refresh();}});
  window.addEventListener('online',()=>void refresh());
  setInterval(()=>{if(layer && !layer.hidden || status?.enabled) sync();},250);
  setInterval(()=>void refresh(),2500);
  window.gameMaintenance=Object.freeze({refresh,apply,sync,allowNewMatch,rejectJoin,get status(){return status?{...status}:null;},get now(){return Date.now()+offset;}});
  void refresh();
})();
