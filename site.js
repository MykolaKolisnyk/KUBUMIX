'use strict';
(() => {
  const $=id=>document.getElementById(id);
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
  for(let y=nowYear;y>=1900;y--){const opt=document.createElement('option');opt.value=String(y);opt.textContent=String(y);yearSelect.append(opt)}
  const checkedAge=()=>{const y=Number(yearSelect.value), age=nowYear-y;return Number.isInteger(y)&&y>=1900&&y<=nowYear&&(age>MIN_AGE||(age===MIN_AGE&&$('ageConfirm').checked))};
  yearSelect.addEventListener('change',()=>{const selected=Number(yearSelect.value);$('ageConfirmRow').hidden=selected!==nowYear-MIN_AGE;$('ageConfirm').checked=false;const underage=!!yearSelect.value&&nowYear-selected<MIN_AGE;$('authSubmit').disabled=underage||loading;message(underage?'KUBUMIX доступний з 16 років':'',underage)});
  const message=(text,error=false)=>{$('authMessage').textContent=text;$('authMessage').classList.toggle('error',error)};
  const errorText=(code)=>({invalid_credentials:'Неправильний email або пароль.',invalid_email:'Введіть дійсний email.',email_not_confirmed:'Підтвердьте email через лист і увійдіть.',account_exists:'З цим email уже є акаунт. Спробуйте увійти.',underage:'KUBUMIX доступний з 16 років.',weak_password:'Пароль має містити щонайменше 12 символів.',rate_limited:'Забагато спроб. Спробуйте трохи пізніше.',blocked:'Доступ до акаунта обмежено.',unavailable:'Сервіс авторизації тимчасово недоступний. Спробуйте пізніше.'}[code]||'Не вдалося завершити дію. Спробуйте пізніше.');
  async function request(path,body={},auth='',root=API){
    const headers={'Content-Type':'application/json'};if(auth)headers.Authorization='Bearer '+auth;
    let res,data;
    try{res=await fetch(root+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(18000)});data=await res.json()}catch{throw Object.assign(new Error('unavailable'),{code:'unavailable'})}
    if(!res.ok||data?.error)throw Object.assign(new Error(data?.error||'unavailable'),{code:data?.error||'unavailable',status:res.status});
    return data;
  }
  function setMode(next){
    mode=next;
    $('authDialog').dataset.mode=next;
    const panel=$('authForm');if(panel.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)panel.animate([{opacity:.62,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'});
    const reg=next==='register',reset=next==='reset';
    $('loginTab').classList.toggle('active',!reg&&!reset);$('registerTab').classList.toggle('active',reg);
    $('loginTab').setAttribute('aria-pressed',String(!reg&&!reset));$('registerTab').setAttribute('aria-pressed',String(reg));
    $('authTitle').textContent=reset?'Відновлення пароля':reg?'Створіть акаунт':'З поверненням!';
    $('authSubtitle').textContent=reset?'Створіть новий пароль для свого KUBUMIX ID.':reg?'Отримайте свій KUBUMIX ID. Гра доступна з 16 років.':'Увійдіть до свого KUBUMIX ID.';
    $('emailRow').hidden=reset;$('email').required=!reset;$('registerFields').hidden=!(reg||reset);$('birthYearRow').hidden=reset;$('termsRow').hidden=!reg;$('ageConfirmRow').hidden=reset||Number(yearSelect.value)!==nowYear-MIN_AGE;$('forgotPassword').hidden=reg||reset;
    $('password').autocomplete=(reg||reset)?'new-password':'current-password';
    $('password').minLength=(reg||reset)?12:1;
    $('repeatPassword').required=reg||reset;yearSelect.required=reg;$('termsAccepted').required=reg;
    $('authSubmit').textContent=reset?'Зберегти пароль':reg?'Зареєструватися':'Увійти';$('authSubmit').disabled=loading||(reg&&!!yearSelect.value&&nowYear-Number(yearSelect.value)<MIN_AGE);
    $('repeatPassword').value='';$('password').value='';$('ageConfirm').checked=false;$('termsAccepted').checked=false;
    document.querySelectorAll('[data-password]').forEach(b=>{const input=$(b.dataset.password);input.type='password';b.classList.remove('revealed');b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','Показати пароль')});
    message('');
  }
  function openAuth(next='login',forPlay=false){
    playAfterAuth=forPlay;setMode(next);
    if(!$('authDialog').open)$('authDialog').showModal();
    (next==='reset'?$('password'):$('email')).focus({preventScroll:true});
  }
  document.querySelectorAll('[data-auth]').forEach(b=>b.addEventListener('click',()=>openAuth(b.dataset.auth)));
  $('loginTab').addEventListener('click',()=>setMode('login'));$('registerTab').addEventListener('click',()=>setMode('register'));
  $('closeAuth').addEventListener('click',()=>$('authDialog').close());$('authDialog').addEventListener('close',()=>{$('password').value='';$('repeatPassword').value='';message('')});
  document.querySelectorAll('[data-password]').forEach(b=>b.addEventListener('click',()=>{const input=$(b.dataset.password),show=input.type==='password';input.type=show?'text':'password';b.classList.toggle('revealed',show);b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',show?'Сховати пароль':'Показати пароль')}));
  function avatar(id,src){$(id).src=validImage(src)?src:'assets/game-head.webp'}
  function paintSession(value){
    if(!value?.profile||!Number.isSafeInteger(Number(value.profile.playerId))||Number(value.profile.playerId)<1){profile=null;return false}
    const p=value.profile,save=value.save||{};
    const id=String(p.playerId);
    profile={id,nickname:typeof save.nickname==='string'&&save.nickname.trim()?save.nickname:typeof p.nickname==='string'&&p.nickname.trim()?p.nickname:'PLAYER_'+id,avatar:save.avatar||p.avatarUrl||'',level:Number.isSafeInteger(Number(p.level))&&Number(p.level)>0?Number(p.level):null};
    $('accountActions').hidden=true;$('accountChip').hidden=false;$('profile').hidden=false;
    $('headerNickname').textContent=profile.nickname;$('headerId').textContent='ID: '+id;
    $('profileNickname').textContent=profile.nickname;$('profileId').textContent='KUBUMIX ID: '+id;
    $('profileLevel').textContent=profile.level?'Рівень '+profile.level:'Рівень —';
    avatar('headerAvatar',profile.avatar);avatar('profileAvatar',profile.avatar);
    $('clanName').textContent='Завантаження…';$('clanLevel').textContent='';$('clanEmblem').hidden=true;
    refreshClan(token,id);return true;
  }
  async function refreshClan(session,id){
    try{
      const data=await request('/api/clans',{action:'mine'},session,RANKING);
      if(session!==token||profile?.id!==id)return;
      if(Number.isSafeInteger(Number(data.playerLevel))&&Number(data.playerLevel)>0)$('profileLevel').textContent='Рівень '+data.playerLevel;
      const c=data.clan;if(!c){$('clanName').textContent='Не в клані';return}
      $('clanName').textContent=String(c.name||'')+(c.tag?' ['+c.tag+']':'');
      $('clanLevel').textContent=Number.isInteger(c.level)?'Рівень клану '+c.level:'';
      $('clanEmblem').src=emblems.has(c.emblem)?'assets/clans/'+c.emblem+'.webp':validImage(c.emblem)?c.emblem:'assets/clans/wolf.webp';
      $('clanEmblem').hidden=false;
    }catch{if(session===token&&profile?.id===id)$('clanName').textContent='Дані клану недоступні'}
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
    else {openAuth('login',true);message('Не вдалося перевірити сесію. Увійдіть знову.',true)}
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
      if(pass.length<12){message('Пароль має містити щонайменше 12 символів.',true);return}
      if(pass!==$('repeatPassword').value){message('Паролі не збігаються.',true);return}
      if(reg&&!checkedAge()){message('KUBUMIX доступний з 16 років.',true);return}
      if(reg&&!$('termsAccepted').checked){message('Потрібно прийняти документи KUBUMIX.',true);return}
    }
    loading=true;$('authSubmit').disabled=true;message(reset?'Зміна пароля…':reg?'Створення акаунта…':'Перевірка акаунта…');
    try{
      if(reset){
        if(!recoveryToken){message('Посилання відновлення недійсне. Запросіть новий лист.',true);return}
        await request('/api/site/reset-password',{accessToken:recoveryToken,password:pass});recoveryToken='';signedOut();setMode('login');message('Пароль змінено. Увійдіть з новим паролем.');return;
      }
      const value=await request(reg?'/api/site/register':'/api/site/login',reg?{email,password:pass,birthYear:Number(yearSelect.value),ageConfirmed:checkedAge(),termsAccepted:$('termsAccepted').checked}:{email,password:pass});
      if(value.pendingConfirmation){setMode('login');message('Перевірте email і підтвердьте реєстрацію. Після цього увійдіть.');return}
      if(!TOKEN.test(value.token||'')||!value.profile)throw new Error('unavailable');
      storeSession(value.token);if(!paintSession(value)){signedOut();throw new Error('unavailable')}
      $('authDialog').close();if(playAfterAuth)await play();else $('profile').scrollIntoView({behavior:'smooth'});
    }catch(e){message(errorText(e.code||e.message),true)}
    finally{loading=false;$('authSubmit').disabled=mode==='register'&&!!yearSelect.value&&nowYear-Number(yearSelect.value)<MIN_AGE;$('password').value='';$('repeatPassword').value=''}
  });
  $('forgotPassword').addEventListener('click',async()=>{
    if(loading)return;const input=$('email');if(!input.value||!input.checkValidity()){message('Введіть email для відновлення пароля.',true);input.focus();return}
    loading=true;try{await request('/api/site/recover',{email:input.value.trim()});message('Якщо акаунт існує, інструкцію надіслано на email.')}catch(e){message(errorText(e.code),true)}finally{loading=false}
  });
  let currentDocument='terms';
  async function showDocument(id=currentDocument) {
    const dialog=$('documentDialog');
    if(!dialog.open)dialog.showModal();
    try {
      if(!docCache){const r=await fetch('assets/documents.json?v=20261224-4');if(!r.ok)throw Error('documents');docCache=await r.json()}
      const locale=$('documentLanguage').value;
      const docs=docCache[locale]||docCache.uk;
      if(!Array.isArray(docs)||!docs.length)throw Error('documents');
      const d=docs.find(x=>x.id===id)||docs[0];currentDocument=d.id;
      $('documentNav').replaceChildren();
      for(const entry of docs){
        const button=document.createElement('button');button.type='button';button.textContent=entry.title;button.className='document-item';
        button.setAttribute('aria-current',String(entry.id===d.id));button.addEventListener('click',()=>showDocument(entry.id));$('documentNav').append(button);
      }
      $('documentTitle').textContent=d.title;$('documentLead').textContent=d.lead||'';$('documentBody').replaceChildren();
      $('documentContent').lang=locale;
      for(const section of d.sections){
        const title=document.createElement('h4'),paragraph=document.createElement('p');
        title.textContent=section.title;paragraph.textContent=section.body;$('documentBody').append(title,paragraph);
      }
      $('documentContent').scrollTop=0;
    }catch{$('documentTitle').textContent='Документи';$('documentLead').textContent='';$('documentBody').textContent='Не вдалося завантажити документ.'}
  }
  document.querySelectorAll('[data-document]').forEach(b=>b.addEventListener('click',()=>showDocument(b.dataset.document)));
  $('documentLanguage').addEventListener('change',()=>showDocument(currentDocument));
  $('closeDocument').addEventListener('click',()=>$('documentDialog').close());
  const NEWS_PER_PAGE=9;
  let newsEntries=[],newsPage=1;
  const displayDate=value=>new Intl.DateTimeFormat('uk-UA',{dateStyle:'long',timeZone:'UTC'}).format(new Date(value)).replace(' р.','р.');
  const validNewsImage=value=>typeof value==='string'&&/^assets\/news\/[a-zA-Z0-9_./-]+\.(webp|png|jpe?g)$/i.test(value)&&!value.includes('..');
  function newsImage(path){const image=document.createElement('img');image.src=path;image.alt='';image.loading='lazy';image.addEventListener('error',()=>image.remove());return image}
  function openNews(item){
    const date=$('newsDate');date.dateTime=item.date;date.textContent=displayDate(item.date);$('newsTitle').textContent=item.title;
    const body=$('newsBody');body.replaceChildren();
    if(validNewsImage(item.image))body.append(newsImage(item.image));
    const paragraphs=typeof item.body==='string'&&item.body.trim()?item.body.trim().split(/\n\s*\n/):[item.summary];
    for(const paragraph of paragraphs){const p=document.createElement('p');p.textContent=paragraph;body.append(p)}
    const dialog=$('newsDialog');if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
  }
  $('closeNews').addEventListener('click',()=>$('newsDialog').close());
  function renderNews(){
    const list=$('newsList'),pagination=$('newsPagination'),pageCount=Math.ceil(newsEntries.length/NEWS_PER_PAGE);
    if(!pageCount){list.replaceChildren();const empty=document.createElement('p');empty.className='news-empty';empty.textContent='Поки що новин немає.';list.append(empty);pagination.hidden=true;return}
    newsPage=Math.max(1,Math.min(pageCount,newsPage));list.replaceChildren();
    for(const item of newsEntries.slice((newsPage-1)*NEWS_PER_PAGE,newsPage*NEWS_PER_PAGE)){
      const article=document.createElement('article');article.className='news-card';
      if(validNewsImage(item.image))article.append(newsImage(item.image));
      const content=document.createElement('div');content.className='news-card-content';
      const date=document.createElement('time');date.dateTime=item.date;date.textContent=displayDate(item.date);
      const title=document.createElement('h3');title.textContent=item.title;
      const excerpt=document.createElement('p');excerpt.textContent=item.summary;
      const button=document.createElement('button');button.type='button';button.className='news-read-button';button.textContent='Читати';button.setAttribute('aria-label','Читати: '+item.title);
      const icon=document.createElement('span');icon.className='news-read-chevron';icon.setAttribute('aria-hidden','true');button.append(icon);button.addEventListener('click',()=>openNews(item));
      content.append(date,title,excerpt,button);article.append(content);list.append(article);
    }
    pagination.hidden=false;pagination.replaceChildren();
    function go(page){if(page<1||page>pageCount||page===newsPage)return;newsPage=page;renderNews();pagination.querySelector('[aria-current="page"]')?.focus({preventScroll:true})}
    function arrow(label,direction,disabled){const button=document.createElement('button');button.type='button';button.className='news-page-arrow '+direction;button.setAttribute('aria-label',label);button.disabled=disabled;const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');button.append(icon);button.addEventListener('click',()=>go(newsPage+(direction==='prev'?-1:1)));return button}
    pagination.append(arrow('Попередня сторінка','prev',newsPage===1));
    const numbers=document.createElement('div');numbers.className='news-page-numbers';
    for(let page=1;page<=pageCount;page++){const button=document.createElement('button');button.type='button';button.className='news-page-number';button.textContent=String(page);button.setAttribute('aria-label','Сторінка '+page);if(page===newsPage)button.setAttribute('aria-current','page');button.addEventListener('click',()=>go(page));numbers.append(button)}
    pagination.append(numbers,arrow('Наступна сторінка','next',newsPage===pageCount));
    const selected=numbers.querySelector('[aria-current="page"]');if(selected&&numbers.scrollWidth>numbers.clientWidth)numbers.scrollLeft=selected.offsetLeft-numbers.offsetLeft-(numbers.clientWidth-selected.offsetWidth)/2;
  }
  async function loadNews(){
    const list=$('newsList');
    try{const res=await fetch('news.json',{cache:'no-cache'});if(!res.ok)throw Error('news');const raw=await res.json();if(!Array.isArray(raw))throw Error('news');newsEntries=raw.filter(x=>x&&x.published!==false&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.summary==='string'&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Date.parse(x.date))).sort((a,b)=>b.date.localeCompare(a.date));newsPage=1;renderNews()}
    catch{list.innerHTML='<p class="news-empty">Не вдалося завантажити новини. Спробуйте пізніше.</p>';$('newsPagination').hidden=true}
  }
  loadNews();
  const supportForm=$('supportForm'),supportButton=$('supportSubmit'),supportStatus=$('supportStatus');
  let supportSending=false;
  $('supportMessage').addEventListener('input',()=>{$('supportCounter').textContent=$('supportMessage').value.length+' / 5000'});
  supportForm.addEventListener('submit',async event=>{
    event.preventDefault();if(supportSending)return;
    const email=$('supportEmail').value.trim(),name=$('supportName').value.trim(),topic=$('supportTopic').value,messageText=$('supportMessage').value.trim(),consent=$('supportConsent').checked,website=$('supportWebsite').value;
    if(messageText.length<20){supportStatus.textContent='Введіть щонайменше 20 символів.';supportStatus.classList.add('error');return}
    supportSending=true;supportButton.disabled=true;supportStatus.classList.remove('error');supportStatus.textContent='Надсилання звернення…';
    try{
      const res=await fetch(API.replace(/account$/,'support'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,name,topic,message:messageText,consent,website}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
      const data=await res.json();
      if(!res.ok||data.ok!==true)throw Object.assign(Error('support'),{code:data.error});
      supportForm.reset();$('supportCounter').textContent='0 / 5000';supportStatus.textContent='Повідомлення надіслано. Відповідь надійде на Ваш email.';
    }catch(e){supportStatus.classList.add('error');supportStatus.textContent=e.code==='rate_limited'?'Забагато звернень. Спробуйте пізніше.':e.code==='invalid'?'Перевірте введені дані.':e.code==='consent_required'?'Потрібна згода на обробку звернення.':'Не вдалося надіслати. Напишіть напряму на kubumix.support@gmail.com.'}
    finally{supportSending=false;supportButton.disabled=false}
  });
  // Supabase email links return a short-lived native session in the fragment.
  // Strip the token from the URL before any interaction; keep it solely in memory for reset.
  const fragment=new URLSearchParams(location.hash.replace(/^#/,'')), authType=fragment.get('type');
  if(fragment.has('access_token')||fragment.has('error_description')){
    const u=new URL(location.href);u.hash='';history.replaceState(null,'',u.href);
    if(authType==='recovery'&&fragment.get('access_token')){
      recoveryToken=fragment.get('access_token');openAuth('reset');return;
    }
    if(authType==='signup'||authType==='email'){
      openAuth('login');message('Email підтверджено. Увійдіть до KUBUMIX.');return;
    }
    if(fragment.has('error_description')){openAuth('login');message('Посилання недійсне або його строк минув.',true);return;}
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

