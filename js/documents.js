'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const LANGUAGES=window.KUBUMIX_SITE_LOCALES;
  const LOCALE_KEY='kubumix.site.language';
  const extra={
    en:['The official KUBUMIX documents. Read them before registering and return to them at any time.','All documents','Open document'],
    uk:['Офіційні документи KUBUMIX. Ознайомтеся з ними перед реєстрацією та повертайтеся до них у будь-який час.','Усі документи','Відкрити документ'],
    cs:['Oficiální dokumenty KUBUMIX. Přečtěte si je před registrací a kdykoli se k nim vraťte.','Všechny dokumenty','Otevřít dokument'],
    de:['Die offiziellen KUBUMIX-Dokumente. Lesen Sie sie vor der Registrierung und rufen Sie sie jederzeit erneut auf.','Alle Dokumente','Dokument öffnen'],
    es:['Documentos oficiales de KUBUMIX. Léalos antes de registrarse y consúltelos en cualquier momento.','Todos los documentos','Abrir documento'],
    fr:['Les documents officiels de KUBUMIX. Lisez-les avant de vous inscrire et consultez-les à tout moment.','Tous les documents','Ouvrir le document'],
    id:['Dokumen resmi KUBUMIX. Silakan baca sebelum mendaftar dan akses kembali kapan saja.','Semua dokumen','Buka dokumen'],
    it:['I documenti ufficiali di KUBUMIX. Li legga prima di registrarsi e li consulti in qualsiasi momento.','Tutti i documenti','Apri documento'],
    pl:['Oficjalne dokumenty KUBUMIX. Proszę zapoznać się z nimi przed rejestracją. Są dostępne w każdej chwili.','Wszystkie dokumenty','Otwórz dokument'],
    'pt-BR':['Documentos oficiais do KUBUMIX. Leia-os antes de se cadastrar e consulte-os a qualquer momento.','Todos os documentos','Abrir documento'],
    ro:['Documentele oficiale KUBUMIX. Citiți-le înainte de înregistrare și consultați-le oricând.','Toate documentele','Deschide documentul'],
    tr:['Resmi KUBUMIX belgeleri. Kayıt olmadan önce okuyun ve dilediğiniz zaman tekrar inceleyin.','Tüm belgeler','Belgeyi aç']
  };
  const extraKeys=['documentsIntro','allDocuments','openDocument'];
  let locale='en';
  try{const saved=localStorage.getItem(LOCALE_KEY);if(Object.hasOwn(LANGUAGES,saved))locale=saved}catch{}
  const t=(key,params={})=>{const index=extraKeys.indexOf(key);return (index>=0?extra[locale][index]:LANGUAGES[locale][key]??LANGUAGES.en[key]??key).replace(/\{([a-zA-Z]+)\}/g,(_,name)=>String(params[name]??''))};
  const accountHeader=window.createKUBUMIXAccountHeader({translate:t,assetBase:'assets/'});
  const documentIds=['terms','rules','privacy','rights','safety'];
  const wanted=new URLSearchParams(location.search).get('doc');
  const docId=documentIds.includes(wanted)?wanted:null;
  if(docId)for(const link of document.querySelectorAll('.account-actions a[href*="auth="]')){const target=new URL(link.href);target.searchParams.set('return','documents');target.searchParams.set('doc',docId);link.href=target.href}
  const canonical=document.querySelector('link[rel=canonical]')||document.head.appendChild(Object.assign(document.createElement('link'),{rel:'canonical'}));
  canonical.href='https://mykolakolisnyk.github.io/KUBUMIX/documents.html'+(docId?'?doc='+encodeURIComponent(docId):'');
  let pack=null;
  try{
    const embedded=JSON.parse($('documentsData').textContent);
    for(const code of Object.keys(LANGUAGES)){
      if(!Array.isArray(embedded[code])||embedded[code].length!==documentIds.length||!documentIds.every(id=>embedded[code].some(d=>d.id===id)))throw Error('documents locale');
    }
    pack=embedded;
  }catch{}
  const svgNS='http://www.w3.org/2000/svg';
  function node(tag,cls,text=''){
    const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
  }
  function icon(cls,shape){
    const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('class','icon '+cls);svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width',cls.includes('documents-tile-icon')?'2':'1.7');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
    const p=document.createElementNS(svgNS,'path');p.setAttribute('class','icon-path');p.setAttribute('d',shape);svg.append(p);return svg;
  }
  function localize(){
    document.documentElement.lang=locale;
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n)});
    for(const attr of ['aria-label','content'])document.querySelectorAll('[data-i18n-'+attr+']').forEach(el=>el.setAttribute(attr,t(el.getAttribute('data-i18n-'+attr))));
    $('siteLanguage').value=locale;
  }
   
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
      if(word==='EU'&&(code==='ro'||code==='pt-BR'))continue;
      result=result.replace(standalone(word.toLocaleLowerCase(code)),word);
      if(code==='tr')result=result.replace(standalone(word.toLowerCase()),word);
    }
    result=result.replace(standalone('mykola kol[iı]snyk'),'Mykola Kolisnyk').replace(standalone('микола колісник'),'Микола Колісник');
    if(code==='en')result=result.replace(standalone('i'),'I').replace(standalone('ukrainian'),'Ukrainian').replace(standalone('ukraine'),'Ukraine');
    if(code==='de')result=result.replace(standalone('sie'),'Sie').replace(standalone('ihr(e[nmrs]?)?'),v=>v[0].toUpperCase()+v.slice(1));
    const copyright=raw.match(/^© 2026 KUBUMIX\. (?:MYKOLA KOLISNYK|МИКОЛА КОЛІСНИК)\./u);
    if(copyright)result=result.replace(/^© 2026 KUBUMIX\.\s*[^.]+\./u,copyright[0]);
    return result;
  }
  const documentIconPaths={
    terms:'M5 3H14L19 8V21H5Z M14 3V8H19 M8 12H16 M8 16H16',
    rules:'M4 3H20V21H4Z M7 8L8.5 9.5L11 6.5 M13 8H17 M7 15L8.5 16.5L11 13.5 M13 15H17',
    privacy:'M7 11V7A5 5 0 0 1 17 7V11 M4 11H20V21H4Z M12 14V18',
    rights:'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3Z M15.5 8.5C14.6 7.6 13.4 7 12 7A5 5 0 0 0 12 17C13.4 17 14.6 16.4 15.5 15.5',
    safety:'M4 3H20V14L12 21L4 14Z M8 12L11 15L16 9'
  };
  function makeTile(item,index){
    const title=legalDisplay(item.title,locale),lead=legalDisplay(item.lead,locale);
    const link=node('a','link link-documents-tile');link.href='?doc='+encodeURIComponent(item.id);
    const top=node('div','documents-tile-top');
    top.append(node('span','text-documents-tile-index',String(index+1).padStart(2,'0')),icon('documents-tile-icon icon-document-'+item.id,documentIconPaths[item.id]));
    const heading=node('h2','text-documents-tile-title',title);
    const text=node('p','text-documents-tile-description',lead);
    const action=node('div','documents-tile-action');
    action.append(node('span','text-documents-tile-action',t('openDocument')),icon('documents-tile-arrow','M5 12h14 M13 6l6 6-6 6'));
    link.append(top,heading,text,action);
    return link;
  }
  function render(){
    const main=$('documentsMain'),heading=$('documentsPageHeading'),overview=$('documentsOverview'),grid=$('documentsGrid'),article=$('documentArticle'),status=$('documentsStatus');
    main.classList.toggle('document-reading',!!docId);
    heading.hidden=true;overview.hidden=true;article.hidden=true;status.hidden=true;
    grid.replaceChildren();article.replaceChildren();
    const records=pack?.[locale]||pack?.en;
    if(!Array.isArray(records)){status.textContent=t('documentFailed');status.hidden=false;return}
    $('documentsBreadcrumb').hidden=!docId;
    if(!docId){
      $('documentsPageTitle').textContent=t('documents');
      $('documentsPageIntro').textContent=t('documentsIntro');$('documentsPageIntro').hidden=false;
      document.title=t('documents')+' | KUBUMIX';
      records.forEach((record,i)=>grid.append(makeTile(record,i)));
      heading.hidden=false;overview.hidden=false;return;
    }
    const item=records.find(record=>record.id===docId);
    if(!item){status.textContent=t('documentFailed');status.hidden=false;return}
    const title=legalDisplay(item.title,locale),lead=legalDisplay(item.lead,locale);
    $('documentsPageTitle').textContent=title;
    $('documentsPageIntro').textContent=lead;$('documentsPageIntro').hidden=!lead;
    document.title=title+' | KUBUMIX';
    document.querySelector('meta[name=description]').setAttribute('content',lead);
    for(const part of item.sections){
      const section=node('section','document-page-section');
      section.append(node('h2','text-document-section-title',legalDisplay(part.title,locale)),node('p','text-document-paragraph',legalDisplay(part.body,locale)));
      article.append(section);
    }
    article.lang=locale;heading.hidden=false;article.hidden=false;
  }
  function setLocale(code,explicit=false){
    if(!Object.hasOwn(LANGUAGES,code))return;
    locale=code;
    if(explicit)try{localStorage.setItem(LOCALE_KEY,locale)}catch{}
    localize();render();accountHeader.repaint();
    document.dispatchEvent(new CustomEvent('kubumix:site-language-changed',{detail:{locale}}));
  }
  $('siteLanguage').addEventListener('change',()=>setLocale($('siteLanguage').value,true));
  setLocale(locale);
  const browserSession=window.KUBUMIXBrowserSession;
  const root='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/';
  let activeToken='',loadSequence=0,leaving=false,profileRequest=null;
  async function request(service,path,token,body={}){
    const res=await fetch(root+service+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(18000)});
    const result=await res.json();if(!res.ok||result?.error)throw Object.assign(new Error('request_failed'),{status:res.status});return result;
  }
  async function restoreAccount(force=false){
    if(leaving)return;const token=browserSession.read();
    if(!token){activeToken='';accountHeader.hide();return}
    if(!force&&accountHeader.restore(token)){activeToken=token;return}
    if(profileRequest?.token===token)return profileRequest.promise;
    const seq=++loadSequence,entry={token,promise:null};profileRequest=entry;
    entry.promise=(async()=>{
      try{
        const value=await request('account','/api/session',token);
        if(seq!==loadSequence||browserSession.read()!==token)return;
        if(!accountHeader.show(value,token,s=>request('ranking','/api/clans',s,{action:'mine'}))){browserSession.clear();accountHeader.hide();return}
        activeToken=token;
      }catch(e){if(seq!==loadSequence)return;if((e.status===401||e.status===403)&&browserSession.read()===token){browserSession.clear();activeToken='';accountHeader.hide()}else if($('accountProfile').hidden)accountHeader.hide()}
      finally{if(profileRequest===entry)profileRequest=null}
    })();
    return entry.promise;
  }
  $('logout').addEventListener('click',async()=>{if(leaving)return;leaving=true;++loadSequence;const token=activeToken||browserSession.read();try{if(token)await request('account','/api/signout',token)}catch{}finally{browserSession.clear();activeToken='';accountHeader.hide();leaving=false}});
  window.addEventListener('storage',event=>{if(event.key===browserSession.key)void restoreAccount();else if(event.key===browserSession.profileKey&&browserSession.read()){if(event.newValue)accountHeader.restore(browserSession.read());else if(!browserSession.readProfile())void restoreAccount(true)}});
  window.addEventListener('pageshow',event=>{if(event.persisted)void restoreAccount()});
  void restoreAccount();


})();
