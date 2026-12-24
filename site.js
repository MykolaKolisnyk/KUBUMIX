'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const LANGUAGES=window.KUBUMIX_SITE_LOCALES;
  const LOCALE_KEY='kubumix.site.language';
  let locale='en';
  try{const saved=localStorage.getItem(LOCALE_KEY);if(Object.hasOwn(LANGUAGES,saved))locale=saved}catch{}
  const t=(key,params={})=>(LANGUAGES[locale][key]??LANGUAGES.en[key]??key).replace(/\{([a-zA-Z]+)\}/g,(_,name)=>String(params[name]??''));
  const text=(id,key,params)=>{$(id).textContent=t(key,params)};
  function translateStatic(){
    document.documentElement.lang=locale;
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n)});
    for(const attr of ['aria-label','placeholder','alt','content','title'])document.querySelectorAll('[data-i18n-'+attr+']').forEach(el=>el.setAttribute(attr,t(el.getAttribute('data-i18n-'+attr))));
    $('siteLanguage').value=locale;
  }
  function setLocale(value,explicit=false){
    if(!Object.hasOwn(LANGUAGES,value))return;
    locale=value;if(explicit)try{localStorage.setItem(LOCALE_KEY,locale)}catch{}
    translateStatic();
    renderModeLabels();
    renderAuthNotice();
    paintProfileLanguage();
    renderSupportNotice();
    renderNews();
    $('documentLanguage').value=locale;
    if($('documentDialog').open)void showDocument(currentDocument);
    if($('newsDialog').open&&currentNews)openNews(currentNews);
    document.querySelectorAll('input,select,textarea').forEach(el=>el.setCustomValidity?.(''));
    document.dispatchEvent(new CustomEvent('kubumix:site-language-changed',{detail:{locale}}));
  }

  const API='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/account';
  const RANKING=API.replace(/account$/,'ranking');
  const SESSION_KEY='kubumix.site.session';
  const MIN_AGE=16, nowYear=new Date().getUTCFullYear();
  const TOKEN=/^[A-Za-z0-9_-]{43}$/;
  const validImage=(s)=>typeof s==='string' && s.length<=160000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(s);
  const emblems=new Set(['wolf','eagle','bear','fox','skull','lightning','mountain','fortress','dragon','eye','helmet','shovels']);
  let token='', profile=null, mode='login', playAfterAuth=false, loading=false, docCache=null, recoveryToken='';
  try {const cached=sessionStorage.getItem(SESSION_KEY);if(TOKEN.test(cached||''))token=cached}catch{}
  const storeSession=(value)=>{token=TOKEN.test(value||'')?value:'';try{if(token)sessionStorage.setItem(SESSION_KEY,token);else sessionStorage.removeItem(SESSION_KEY)}catch{}};
  const yearSelect=$('birthYear');
  for(let y=nowYear;y>=1900;y--){const opt=document.createElement('option');opt.className='ui-option select-option year-option';opt.value=String(y);opt.textContent=String(y);yearSelect.append(opt)}
  const checkedAge=()=>{const y=Number(yearSelect.value), age=nowYear-y;return Number.isInteger(y)&&y>=1900&&y<=nowYear&&(age>MIN_AGE||(age===MIN_AGE&&$('ageConfirm').checked))};
  yearSelect.addEventListener('change',()=>{const selected=Number(yearSelect.value);$('ageConfirmRow').hidden=selected!==nowYear-MIN_AGE;$('ageConfirm').checked=false;const underage=!!yearSelect.value&&nowYear-selected<MIN_AGE;$('authSubmit').disabled=underage||loading;message(underage?'underage':'',underage)});
  let authNotice={key:'',error:false};
  function renderAuthNotice(){$('authMessage').textContent=authNotice.key?t(authNotice.key):'';$('authMessage').classList.toggle('error',authNotice.error)}
  const message=(key,error=false)=>{authNotice={key,error};renderAuthNotice()};
  const errorKey=(code)=>({invalid_credentials:'invalidCredentials',invalid_email:'invalidEmail',email_not_confirmed:'emailNotConfirmed',account_exists:'accountExists',underage:'underage',weak_password:'weakPassword',rate_limited:'rateLimited',blocked:'blocked',unavailable:'authUnavailable'}[code]||'actionFailed');
  async function request(path,body={},auth='',root=API){
    const headers={'Content-Type':'application/json'};if(auth)headers.Authorization='Bearer '+auth;
    let res,data;
    try{res=await fetch(root+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(18000)});data=await res.json()}catch{throw Object.assign(new Error('unavailable'),{code:'unavailable'})}
    if(!res.ok||data?.error)throw Object.assign(new Error(data?.error||'unavailable'),{code:data?.error||'unavailable',status:res.status});
    return data;
  }
  function renderModeLabels(){
    const reg=mode==='register',reset=mode==='reset';
    text('authTitle',reset?'resetTitle':reg?'registerTitle':'loginTitle');
    text('authSubtitle',reset?'resetSubtitle':reg?'registerSubtitle':'loginSubtitle');
    text('authSubmit',reset?'savePassword':reg?'registerSubmit':'signIn');
    document.querySelectorAll('[data-password]').forEach(b=>b.setAttribute('aria-label',t($(b.dataset.password).type==='password'?'showPassword':'hidePassword')));
  }
  function setMode(next){
    mode=next;
    $('authDialog').dataset.mode=next;
    const panel=$('authForm');if(panel.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)panel.animate([{opacity:.62,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'});
    const reg=next==='register',reset=next==='reset';
    $('loginTab').classList.toggle('active',!reg&&!reset);$('registerTab').classList.toggle('active',reg);
    $('loginTab').setAttribute('aria-pressed',String(!reg&&!reset));$('registerTab').setAttribute('aria-pressed',String(reg));
    $('emailRow').hidden=reset;$('email').required=!reset;$('registerFields').hidden=!(reg||reset);$('birthYearRow').hidden=reset;$('termsRow').hidden=!reg;$('ageConfirmRow').hidden=reset||Number(yearSelect.value)!==nowYear-MIN_AGE;$('forgotPassword').hidden=reg||reset;
    $('password').autocomplete=(reg||reset)?'new-password':'current-password';
    $('password').minLength=(reg||reset)?12:1;
    $('repeatPassword').required=reg||reset;yearSelect.required=reg;$('termsAccepted').required=reg;
    $('authSubmit').disabled=loading||(reg&&!!yearSelect.value&&nowYear-Number(yearSelect.value)<MIN_AGE);
    $('repeatPassword').value='';$('password').value='';$('ageConfirm').checked=false;$('termsAccepted').checked=false;
    document.querySelectorAll('[data-password]').forEach(b=>{const input=$(b.dataset.password);input.type='password';b.classList.remove('revealed');b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',t('showPassword'))});
    $('authForm').querySelectorAll('input,select').forEach(el=>el.setCustomValidity(''));renderModeLabels();message('');
  }
  function openAuth(next='login',forPlay=false){
    playAfterAuth=forPlay;setMode(next);
    if(!$('authDialog').open)$('authDialog').showModal();
    (next==='reset'?$('password'):$('email')).focus({preventScroll:true});
  }
  document.querySelectorAll('[data-auth]').forEach(b=>b.addEventListener('click',()=>openAuth(b.dataset.auth)));
  $('loginTab').addEventListener('click',()=>setMode('login'));$('registerTab').addEventListener('click',()=>setMode('register'));
  $('closeAuth').addEventListener('click',()=>$('authDialog').close());$('authDialog').addEventListener('close',()=>{$('password').value='';$('repeatPassword').value='';message('')});
  document.querySelectorAll('[data-password]').forEach(b=>b.addEventListener('click',()=>{const input=$(b.dataset.password),show=input.type==='password';input.type=show?'text':'password';b.classList.toggle('revealed',show);b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',t(show?'hidePassword':'showPassword'))}));
  for(const form of [$('authForm'),$('supportForm')]){
    form.addEventListener('invalid',event=>{
      const el=event.target,valid=el.validity;if(!valid)return;
      const key=el.id==='termsAccepted'?'termsRequired':el.id==='supportConsent'?'consentRequired':valid.valueMissing?(el.tagName==='SELECT'?'selectRequired':'fieldRequired'):valid.typeMismatch?'invalidEmail':valid.tooShort?(el.id==='supportMessage'?'shortMessage':'weakPassword'):'checkData';
      el.setCustomValidity(t(key));
    },true);
    for(const type of ['input','change'])form.addEventListener(type,event=>event.target.setCustomValidity?.(''));
  }
  function paintProfileLanguage(){
    if(!profile)return;
    text('profileLevel','levelValue',{value:profile.level??'—'});
    if(profile.clanStatus==='loading')text('clanName','loading');
    else if(profile.clanStatus==='error')text('clanName','clanUnavailable');
    else if(!profile.clan)text('clanName','noClan');
    else $('clanName').textContent=profile.clan.name;
    $('clanLevel').textContent=profile.clan&&Number.isInteger(profile.clan.level)?t('clanLevelValue',{value:profile.clan.level}):'';
  }
  function avatar(id,src){$(id).src=validImage(src)?src:'assets/game-head.webp'}
  function paintSession(value){
    if(!value?.profile||!Number.isSafeInteger(Number(value.profile.playerId))||Number(value.profile.playerId)<1){profile=null;return false}
    const p=value.profile,save=value.save||{};
    const id=String(p.playerId);
    profile={id,nickname:typeof save.nickname==='string'&&save.nickname.trim()?save.nickname:typeof p.nickname==='string'&&p.nickname.trim()?p.nickname:'PLAYER_'+id,avatar:save.avatar||p.avatarUrl||'',level:Number.isSafeInteger(Number(p.level))&&Number(p.level)>0?Number(p.level):null};
    $('accountActions').hidden=true;$('accountChip').hidden=false;$('profile').hidden=false;
    $('headerNickname').textContent=profile.nickname;$('headerId').textContent='ID: '+id;
    $('profileNickname').textContent=profile.nickname;$('profileId').textContent='KUBUMIX ID: '+id;
    profile.clanStatus='loading';profile.clan=null;paintProfileLanguage();
    avatar('headerAvatar',profile.avatar);avatar('profileAvatar',profile.avatar);
    $('clanEmblem').hidden=true;
    refreshClan(token,id);return true;
  }
  async function refreshClan(session,id){
    try{
      const data=await request('/api/clans',{action:'mine'},session,RANKING);
      if(session!==token||profile?.id!==id)return;
      if(Number.isSafeInteger(Number(data.playerLevel))&&Number(data.playerLevel)>0)profile.level=Number(data.playerLevel);
      const c=data.clan;profile.clanStatus='ready';profile.clan=c?{name:String(c.name||'')+(c.tag?' ['+c.tag+']':''),level:c.level}:null;paintProfileLanguage();if(!c)return;
      $('clanEmblem').src=emblems.has(c.emblem)?'assets/clans/'+c.emblem+'.webp':validImage(c.emblem)?c.emblem:'assets/clans/wolf.webp';
      $('clanEmblem').hidden=false;
    }catch{if(session===token&&profile?.id===id){profile.clanStatus='error';paintProfileLanguage()}}
  }
  function signedOut(){profile=null;storeSession('');$('accountActions').hidden=false;$('accountChip').hidden=true;$('profile').hidden=true}
  async function restoreSession(){
    if(!token)return false;
    try{const value=await request('/api/session',{},token);if(!paintSession(value)){signedOut();return false}return true}catch(e){if(e.status===401||e.status===403)signedOut();return false}
  }
  async function play(){
    if(!token){openAuth('login',true);return}
    const valid=await restoreSession();
    if(valid){location.href=new URL('play/',location.href).href}
    else if(!token)openAuth('login',true);
    else {openAuth('login',true);message('sessionFailed',true)}
  }
  for(const id of ['playButton','profilePlay'])$(id).addEventListener('click',play);
  $('accountChip').addEventListener('click',()=>{$('profile').scrollIntoView({behavior:'smooth'})});
  $('logout').addEventListener('click',async()=>{
    if(loading)return;loading=true;
    try{if(token)await request('/api/signout',{},token)}catch{}finally{signedOut();loading=false;location.hash='home'}
  });
  $('authForm').addEventListener('submit',async e=>{
    e.preventDefault();if(loading)return;
    const email=$('email').value.trim(),pass=$('password').value,reg=mode==='register',reset=mode==='reset';
    if(reg||reset){
      if(pass.length<12){message('weakPassword',true);return}
      if(pass!==$('repeatPassword').value){message('passwordMismatch',true);return}
      if(reg&&!checkedAge()){message('underage',true);return}
      if(reg&&!$('termsAccepted').checked){message('termsRequired',true);return}
    }
    loading=true;$('authSubmit').disabled=true;message(reset?'resetting':reg?'creatingAccount':'checkingAccount');
    try{
      if(reset){
        if(!recoveryToken){message('recoveryInvalid',true);return}
        await request('/api/site/reset-password',{accessToken:recoveryToken,password:pass});recoveryToken='';signedOut();setMode('login');message('passwordChanged');return;
      }
      const value=await request(reg?'/api/site/register':'/api/site/login',reg?{email,password:pass,birthYear:Number(yearSelect.value),ageConfirmed:checkedAge(),termsAccepted:$('termsAccepted').checked}:{email,password:pass});
      if(value.pendingConfirmation){setMode('login');message('pendingConfirmation');return}
      if(!TOKEN.test(value.token||'')||!value.profile)throw new Error('unavailable');
      storeSession(value.token);if(!paintSession(value)){signedOut();throw new Error('unavailable')}
      $('authDialog').close();if(playAfterAuth)await play();else $('profile').scrollIntoView({behavior:'smooth'});
    }catch(e){message(errorKey(e.code||e.message),true)}
    finally{loading=false;$('authSubmit').disabled=mode==='register'&&!!yearSelect.value&&nowYear-Number(yearSelect.value)<MIN_AGE;$('password').value='';$('repeatPassword').value=''}
  });
  $('forgotPassword').addEventListener('click',async()=>{
    if(loading)return;const input=$('email');if(!input.value||!input.checkValidity()){message('recoveryEmail',true);input.focus();return}
    loading=true;try{await request('/api/site/recover',{email:input.value.trim()});message('recoverySent')}catch(e){message(errorKey(e.code),true)}finally{loading=false}
  });
  // Display existing legal originals in readable sentence case. The source file
  // and its legal wording are unchanged; only capitalization is normalized.
  function legalDisplay(value,code){
    const raw=String(value??'');if(!raw||raw!==raw.toLocaleUpperCase(code))return raw;
    const standalone=(word)=>new RegExp('(?<![\\p{L}\\p{N}])'+word+'(?![\\p{L}\\p{N}])','giu');
    const lower=raw.toLocaleLowerCase(code);
    const first=part=>part.replace(/^(\s*[«„“"'(\[]*)(\p{L})/u,(_,prefix,letter)=>prefix+letter.toLocaleUpperCase(code));
    let result=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(code,{granularity:'sentence'}).segment(lower)].map(x=>first(x.segment)).join(''):lower.replace(/(^|[.!?]\s+)(\p{L})/gu,(_,a,b)=>a+b.toLocaleUpperCase(code));
    result=result.replace(/([.!?]\s+)(\p{L})/gu,(_,prefix,letter)=>prefix+letter.toLocaleUpperCase(code));
    if(code==='uk')result=result.replace(standalone('(?:ви|вас|вам|вами|ваш(?:а|е|і|ого|ому|ій|ої|ою|им|ими|их)?)'),v=>v[0].toUpperCase()+v.slice(1));
    const preserve=['KUBUMIX','ID','IP','URL','HTML','API','GDPR','EU','EEA','DSA','SDK','PC','HTTP','HTTPS','FAQ','DNS','TCP','UDP','ЄС','ЄЕЗ','США','ШІ'];
    for(const word of preserve){
      result=result.replace(standalone(word.toLocaleLowerCase(code)),word);
      if(code==='tr')result=result.replace(standalone(word.toLowerCase()),word);
    }
    result=result.replace(standalone('mykola kol[iı]snyk'),'Mykola Kolisnyk').replace(standalone('микола колісник'),'Микола Колісник');
    if(code==='en')result=result.replace(standalone('i'),'I').replace(standalone('ukrainian'),'Ukrainian').replace(standalone('ukraine'),'Ukraine');
    if(code==='de')result=result.replace(standalone('sie'),'Sie').replace(standalone('ihr(e[nmrs]?)?'),v=>v[0].toUpperCase()+v.slice(1));
    return result;
  }
  let currentDocument='terms';
  async function showDocument(id=currentDocument) {
    const dialog=$('documentDialog');
    if(!dialog.open){$('documentLanguage').value=locale;dialog.showModal()}
    try {
      if(!docCache){const r=await fetch('assets/documents.json?v=20261224-4');if(!r.ok)throw Error('documents');docCache=await r.json()}
      const locale=$('documentLanguage').value;
      const docs=docCache[locale]||docCache.en;
      if(!Array.isArray(docs)||!docs.length)throw Error('documents');
      const d=docs.find(x=>x.id===id)||docs[0];currentDocument=d.id;
      $('documentNav').replaceChildren();
      for(const entry of docs){
        const button=document.createElement('button');button.type='button';button.textContent=legalDisplay(entry.title,locale);button.className='ui-button document-item';
        button.setAttribute('aria-current',String(entry.id===d.id));button.addEventListener('click',()=>showDocument(entry.id));$('documentNav').append(button);
      }
      $('documentTitle').textContent=legalDisplay(d.title,locale);$('documentLead').textContent=legalDisplay(d.lead,locale);$('documentBody').replaceChildren();
      $('documentContent').lang=locale;
      for(const section of d.sections){
        const title=document.createElement('h4'),paragraph=document.createElement('p');title.className='ui-h4 document-section-title';paragraph.className='ui-p document-paragraph';
        title.textContent=legalDisplay(section.title,locale);paragraph.textContent=legalDisplay(section.body,locale);$('documentBody').append(title,paragraph);
      }
      $('documentContent').scrollTop=0;
    }catch{text('documentTitle','documents');$('documentLead').textContent='';text('documentBody','documentFailed')}
  }
  document.querySelectorAll('[data-document]').forEach(b=>b.addEventListener('click',()=>showDocument(b.dataset.document)));
  $('documentLanguage').addEventListener('change',()=>showDocument(currentDocument));
  $('closeDocument').addEventListener('click',()=>$('documentDialog').close());
  const NEWS_PER_PAGE=9;
  let newsEntries=[],newsPage=1,newsState='loading',currentNews=null;
  const displayDate=value=>new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'UTC'}).format(new Date(value)).replace(locale==='uk'?/ р\.$/:/$^/,'р.');
  const newsTranslation=item=>{
    const selected=item?.translations?.[locale]||item?.translations?.en;
    return selected&&typeof selected.title==='string'&&typeof selected.summary==='string'?selected:item;
  };
  function newsNotice(key){const list=$('newsList');list.replaceChildren();const p=document.createElement('p');p.className='ui-p news-empty';p.textContent=t(key);list.append(p);$('newsPagination').hidden=true}

  const validNewsImage=value=>typeof value==='string'&&/^assets\/news\/[a-zA-Z0-9_./-]+\.(webp|png|jpe?g)$/i.test(value)&&!value.includes('..');
  function newsImage(path){const image=document.createElement('img');image.className='ui-img news-image';image.src=path;image.alt='';image.loading='lazy';image.addEventListener('error',()=>image.remove());return image}
  function openNews(item){
    currentNews=item;const copy=newsTranslation(item);const date=$('newsDate');date.dateTime=item.date;date.textContent=displayDate(item.date);$('newsTitle').textContent=copy.title;
    const body=$('newsBody');body.replaceChildren();
    if(validNewsImage(item.image))body.append(newsImage(item.image));
    const paragraphs=typeof copy.body==='string'&&copy.body.trim()?copy.body.trim().split(/\n\s*\n/):[copy.summary];
    for(const paragraph of paragraphs){const p=document.createElement('p');p.className='ui-p news-article-paragraph';p.textContent=paragraph;body.append(p)}
    const dialog=$('newsDialog');if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
  }
  $('closeNews').addEventListener('click',()=>$('newsDialog').close());$('newsDialog').addEventListener('close',()=>{currentNews=null});
  function renderNews(){
    const list=$('newsList'),pagination=$('newsPagination'),pageCount=Math.ceil(newsEntries.length/NEWS_PER_PAGE);
    if(newsState==='loading'){newsNotice('newsLoading');return}if(newsState==='error'){newsNotice('newsFailed');return}if(!pageCount){newsNotice('noNews');return}
    newsPage=Math.max(1,Math.min(pageCount,newsPage));list.replaceChildren();
    for(const item of newsEntries.slice((newsPage-1)*NEWS_PER_PAGE,newsPage*NEWS_PER_PAGE)){
      const copy=newsTranslation(item);const article=document.createElement('article');article.className='ui-article news-card';
      if(validNewsImage(item.image))article.append(newsImage(item.image));
      const content=document.createElement('div');content.className='ui-div news-card-content';
      const date=document.createElement('time');date.className='ui-time news-card-date';date.dateTime=item.date;date.textContent=displayDate(item.date);
      const title=document.createElement('h3');title.className='ui-h3 news-card-title';title.textContent=copy.title;
      const excerpt=document.createElement('p');excerpt.className='ui-p news-card-excerpt';excerpt.textContent=copy.summary;
      const button=document.createElement('button');button.type='button';button.className='ui-button news-read-button';button.textContent=t('read');button.setAttribute('aria-label',t('readTitle',{title:copy.title}));
      const icon=document.createElement('span');icon.className='ui-span news-read-chevron';icon.setAttribute('aria-hidden','true');button.append(icon);button.addEventListener('click',()=>openNews(item));
      content.append(date,title,excerpt,button);article.append(content);list.append(article);
    }
    pagination.hidden=false;pagination.replaceChildren();
    function go(page){if(page<1||page>pageCount||page===newsPage)return;newsPage=page;renderNews();pagination.querySelector('[aria-current="page"]')?.focus({preventScroll:true})}
    function arrow(label,direction,disabled){const button=document.createElement('button');button.type='button';button.className='ui-button news-page-arrow '+direction;button.setAttribute('aria-label',label);button.disabled=disabled;const icon=document.createElement('span');icon.className='ui-span news-page-arrow-icon';icon.setAttribute('aria-hidden','true');button.append(icon);button.addEventListener('click',()=>go(newsPage+(direction==='prev'?-1:1)));return button}
    pagination.append(arrow(t('previousPage'),'prev',newsPage===1));
    const numbers=document.createElement('div');numbers.className='ui-div news-page-numbers';
    for(let page=1;page<=pageCount;page++){const button=document.createElement('button');button.type='button';button.className='ui-button news-page-number';button.textContent=String(page);button.setAttribute('aria-label',t('pageNumber',{value:page}));if(page===newsPage)button.setAttribute('aria-current','page');button.addEventListener('click',()=>go(page));numbers.append(button)}
    pagination.append(numbers,arrow(t('nextPage'),'next',newsPage===pageCount));
    const selected=numbers.querySelector('[aria-current="page"]');if(selected&&numbers.scrollWidth>numbers.clientWidth)numbers.scrollLeft=selected.offsetLeft-numbers.offsetLeft-(numbers.clientWidth-selected.offsetWidth)/2;
  }
  async function loadNews(){
    const list=$('newsList');
    try{const res=await fetch('news.json',{cache:'no-cache'});if(!res.ok)throw Error('news');const raw=await res.json();if(!Array.isArray(raw))throw Error('news');newsEntries=raw.filter(x=>x&&x.published!==false&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.summary==='string'&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Date.parse(x.date))).sort((a,b)=>b.date.localeCompare(a.date));newsPage=1;newsState='ready';renderNews()}
    catch{newsState='error';renderNews()}
  }
  loadNews();
  const supportForm=$('supportForm'),supportButton=$('supportSubmit'),supportStatus=$('supportStatus');
  let supportSending=false,supportNotice={key:'',error:false};
  function renderSupportNotice(){supportStatus.textContent=supportNotice.key?t(supportNotice.key):'';supportStatus.classList.toggle('error',supportNotice.error)}
  function supportMessage(key,error=false){supportNotice={key,error};renderSupportNotice()}

  $('supportMessage').addEventListener('input',()=>{$('supportCounter').textContent=$('supportMessage').value.length+' / 5000'});
  supportForm.addEventListener('submit',async event=>{
    event.preventDefault();if(supportSending)return;
    const email=$('supportEmail').value.trim(),name=$('supportName').value.trim(),topic=$('supportTopic').value,messageText=$('supportMessage').value.trim(),consent=$('supportConsent').checked,website=$('supportWebsite').value;
    if(messageText.length<20){supportMessage('shortMessage',true);return}
    supportSending=true;supportButton.disabled=true;supportMessage('sending');
    try{
      const res=await fetch(API.replace(/account$/,'support'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,name,topic,message:messageText,consent,website}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
      const data=await res.json();
      if(!res.ok||data.ok!==true)throw Object.assign(Error('support'),{code:data.error});
      supportForm.reset();$('supportCounter').textContent='0 / 5000';supportMessage('supportSent');
    }catch(e){supportMessage(e.code==='rate_limited'?'supportRate':e.code==='invalid'?'checkData':e.code==='consent_required'?'consentRequired':'supportFailed',true)}
    finally{supportSending=false;supportButton.disabled=false}
  });
  $('siteLanguage').addEventListener('change',()=>setLocale($('siteLanguage').value,true));
  setLocale(locale);
  // Supabase email links return a short-lived native session in the fragment.
  // Strip the token from the URL before any interaction; keep it solely in memory for reset.
  const fragment=new URLSearchParams(location.hash.replace(/^#/,'')), authType=fragment.get('type');
  if(fragment.has('access_token')||fragment.has('error_description')){
    const u=new URL(location.href);u.hash='';history.replaceState(null,'',u.href);
    if(authType==='recovery'&&fragment.get('access_token')){
      recoveryToken=fragment.get('access_token');openAuth('reset');return;
    }
    if(authType==='signup'||authType==='email'){
      openAuth('login');message('emailConfirmed');return;
    }
    if(fragment.has('error_description')){openAuth('login');message('linkInvalid',true);return;}
  }
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer=new IntersectionObserver(entries=>{for(const item of entries){if(item.isIntersecting){item.target.classList.add('in-view');observer.unobserve(item.target)}}},{threshold:.12});
    document.querySelectorAll('.section-heading,.features article,.support-intro,.support-form,.news-list').forEach(el=>{el.classList.add('reveal');observer.observe(el)});
  }
  const signInRequested=new URL(location.href).searchParams.get('signin')==='1';
  if(signInRequested){
    const url=new URL(location.href);url.searchParams.delete('signin');history.replaceState(null,'',url.href);
    restoreSession().then(ok=>{if(ok)location.replace(new URL('play/',location.href).href);else openAuth('login',true)});
  } else restoreSession();
})();

