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
  const t=(key)=>{const index=extraKeys.indexOf(key);return index>=0?extra[locale][index]:LANGUAGES[locale][key]??LANGUAGES.en[key]??key};
  const documentIds=['terms','rules','privacy','rights','safety'];
  const wanted=new URLSearchParams(location.search).get('doc');
  const docId=documentIds.includes(wanted)?wanted:null;
  const canonical=document.querySelector('link[rel=canonical]')||document.head.appendChild(Object.assign(document.createElement('link'),{rel:'canonical'}));
  canonical.href='https://mykolakolisnyk.github.io/KUBUMIX/documents/'+(docId?'?doc='+encodeURIComponent(docId):'');
  let pack=null,state='loading';
  const svgNS='http://www.w3.org/2000/svg';
  function node(tag,cls,text=''){
    const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
  }
  function icon(cls,shape){
    const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('class','icon '+cls);svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
    const p=document.createElementNS(svgNS,'path');p.setAttribute('class','icon-path');p.setAttribute('d',shape);svg.append(p);return svg;
  }
  function localize(){
    document.documentElement.lang=locale;
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n)});
    for(const attr of ['aria-label','content'])document.querySelectorAll('[data-i18n-'+attr+']').forEach(el=>el.setAttribute(attr,t(el.getAttribute('data-i18n-'+attr))));
    $('siteLanguage').value=locale;
  }
  // Display only: the original legal source remains byte-for-byte unchanged.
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
    return result;
  }
  const documentIconPaths={
    terms:'M5 3h9l5 5v13H5z M14 3v5h5 M8 11h8 M8 14h5 M8 17h2l1-1 2 2 3-3',
    rules:'M8 5h12v16H4V5h4 M9 3h6v4H9z M7 11l1 1 2-2 M12 11h5 M7 16l1 1 2-2 M12 16h5',
    privacy:'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
    rights:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M15.5 8.5a5 5 0 1 0 0 7',
    safety:'M12 3l8 3v6c0 5-3.5 8.2-8 10-4.5-1.8-8-5-8-10V6z M12 8v8 M8 12h8'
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
    const main=$('documentsMain'),grid=$('documentsGrid'),article=$('documentArticle'),status=$('documentsStatus');
    main.classList.toggle('document-reading',!!docId);$('documentsBreadcrumb').hidden=!docId;
    $('documentsOverview').hidden=!!docId;article.hidden=true;
    grid.replaceChildren();article.replaceChildren();
    $('documentsPageTitle').textContent=t('documents');
    document.title=t('documents')+' | KUBUMIX';
    $('documentsPageIntro').textContent=docId?'':t('documentsIntro');
    $('documentsPageIntro').hidden=!!docId;
    if(state!=='ready'){status.hidden=false;status.textContent=t(state==='error'?'documentFailed':'loading');return}
    const records=pack[locale]||pack.en;
    if(!Array.isArray(records)||records.length!==5){status.hidden=false;status.textContent=t('documentFailed');return}
    status.hidden=true;
    if(!docId){
      records.forEach((record,i)=>grid.append(makeTile(record,i)));return;
    }
    const item=records.find(record=>record.id===docId);
    if(!item){status.hidden=false;status.textContent=t('documentFailed');return}
    $('documentsPageTitle').textContent=legalDisplay(item.title,locale);
    $('documentsPageIntro').textContent=legalDisplay(item.lead,locale);$('documentsPageIntro').hidden=!item.lead;
    document.title=legalDisplay(item.title,locale)+' | KUBUMIX';
    document.querySelector('meta[name=description]').setAttribute('content',legalDisplay(item.lead,locale));
    for(const part of item.sections){
      const section=node('section','document-page-section');
      section.append(node('h2','text-document-section-title',legalDisplay(part.title,locale)),node('p','text-document-paragraph',legalDisplay(part.body,locale)));
      article.append(section);
    }
    article.lang=locale;article.hidden=false;
  }
  function setLocale(code,explicit=false){
    if(!Object.hasOwn(LANGUAGES,code))return;
    locale=code;
    if(explicit)try{localStorage.setItem(LOCALE_KEY,locale)}catch{}
    localize();render();
    document.dispatchEvent(new CustomEvent('kubumix:site-language-changed',{detail:{locale}}));
  }
  $('siteLanguage').addEventListener('change',()=>setLocale($('siteLanguage').value,true));
  setLocale(locale);
  (async()=>{
    try{
      const response=await fetch('../assets/documents.json?v=20261224-14');
      if(!response.ok)throw Error('documents');pack=await response.json();
      for(const code of Object.keys(LANGUAGES)){
        if(!Array.isArray(pack[code])||!documentIds.every(id=>pack[code].some(d=>d.id===id)))throw Error('documents locale');
      }
      state='ready';
    }catch{state='error'}
    render();
  })();
})();
