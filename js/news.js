'use strict';
(() => {
  const list = document.getElementById('newsList');
  if (!list) return;
  const center = document.body.dataset.newsView === 'center';
  const locales = window.KUBUMIX_SITE_LOCALES || {en:{},uk:{}};
  const key = 'kubumix.site.language';
  let locale = 'en';
  try { const saved=localStorage.getItem(key); if(Object.hasOwn(locales,saved)) locale=saved; } catch {}
  const fallback = {
    en:{newsViewAll:'View all news',newsCenterTitle:'News center',newsCenterIntro:'Announcements, updates and news from KUBUMIX.',newsCategoryAnnouncement:'Announcement',newsCategoryUpdate:'Update',newsCategoryNews:'News',newsReadArticle:'Read article',newsPreviousArticle:'Previous article',newsNextArticle:'Next article',newsLoading:'Loading news',newsEmpty:'No published news yet.',newsLoadError:'Could not load the news.',newsRetry:'Try again',newsBackHome:'Back to home',newsCloseArticle:'Close article',newsPhoto:'Article photo',newsLatest:'Latest announcement',newsArticleUnavailable:'This article is unavailable.'},
    uk:{newsViewAll:'Усі новини',newsCenterTitle:'Центр новин',newsCenterIntro:'Оголошення, оновлення та новини KUBUMIX.',newsCategoryAnnouncement:'Оголошення',newsCategoryUpdate:'Оновлення',newsCategoryNews:'Новини',newsReadArticle:'Читати статтю',newsPreviousArticle:'Попередня стаття',newsNextArticle:'Наступна стаття',newsLoading:'Завантаження новин',newsEmpty:'Опублікованих новин поки немає.',newsLoadError:'Не вдалося завантажити новини.',newsRetry:'Спробувати ще раз',newsBackHome:'На головну',newsCloseArticle:'Закрити статтю',newsPhoto:'Фото статті',newsLatest:'Останнє оголошення',newsArticleUnavailable:'Ця стаття недоступна.'}
  };
  const t=(id)=>locales[locale]?.[id] ?? fallback[locale]?.[id] ?? locales.en?.[id] ?? fallback.en[id] ?? id;
  const $=id=>document.getElementById(id);
  const node=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  const svg=(path)=>{const e=document.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('class','icon');e.setAttribute('viewBox','0 0 24 24');e.setAttribute('fill','none');e.setAttribute('stroke','currentColor');e.setAttribute('stroke-width','1.8');e.setAttribute('stroke-linecap','round');e.setAttribute('stroke-linejoin','round');e.setAttribute('aria-hidden','true');const p=document.createElementNS(e.namespaceURI,'path');p.setAttribute('d',path);e.append(p);return e;};
  const imagePath=value=>typeof value==='string' && /^assets\/news\/[a-zA-Z0-9_./-]+\.(webp|png|jpe?g)$/i.test(value) && !value.includes('..');
  const image=(path,cls,alt='')=>{const e=node('img',cls);e.src=path;e.alt=alt;e.loading='lazy';e.decoding='async';return e;};
  const dateObject=value=>new Date(value+'T00:00:00Z');
  const dateText=value=>new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'UTC'}).format(dateObject(value)).replace(locale==='uk'?/ р\.$/:/$^/,'р.');
  const monthText=value=>new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(dateObject(value));
  const categoryKey=value=>({announcement:'newsCategoryAnnouncement',update:'newsCategoryUpdate'})[value]||'newsCategoryNews';
  let entries=[],state='loading',activeId='',lastTrigger=null,requestId=0,dialog=null,ignoreHistory=false;
  const normalized=raw=>{
    if(!Array.isArray(raw))throw Error('news');
    const seen=new Set();
    return raw.filter(x=>{
      if(!x||x.published===false||typeof x.id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(x.id)||seen.has(x.id)||typeof x.title!=='string'||typeof x.summary!=='string'||typeof x.body!=='string'||typeof x.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(dateObject(x.date).getTime())||dateObject(x.date).toISOString().slice(0,10)!==x.date)return false;
      seen.add(x.id);return true;
    }).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  };
  const copy=item=>{const localized=item.translations?.[locale];return {title:typeof localized?.title==='string'?localized.title:item.title,summary:typeof localized?.summary==='string'?localized.summary:item.summary,body:typeof localized?.body==='string'?localized.body:item.body};};
  function metadata(item){
    const meta=node('div','news-item-meta');
    const cat=node('span','news-category',t(categoryKey(item.category)));cat.dataset.category=item.category==='update'?'update':'announcement';
    const when=node('time','news-item-date',dateText(item.date));when.dateTime=item.date;meta.append(cat,when);return meta;
  }
  function cover(item,cls){
    const holder=node('div',cls);
    if(imagePath(item.cover)||imagePath(item.image)){
      const art=image(imagePath(item.cover)?item.cover:item.image,'news-cover-image');
      art.addEventListener('error',()=>{art.remove();holder.classList.add('news-cover-fallback');holder.append(image('assets/game-logo.webp','news-cover-logo','KUBUMIX'))},{once:true});holder.append(art);
    }else{holder.classList.add('news-cover-fallback');holder.append(image('assets/game-logo.webp','news-cover-logo','KUBUMIX'))}
    return holder;
  }
  function card(item){
    const data=copy(item),article=node('article','news-center-card');
    const link=node('a','news-center-card-link');link.href='news.html?article='+encodeURIComponent(item.id);link.dataset.articleId=item.id;
    const content=node('div','news-center-card-content');content.append(metadata(item),node('h3','news-center-card-title',data.title),node('p','news-center-card-summary',data.summary));
    const read=node('span','news-center-card-read',t('newsReadArticle'));read.append(svg('m9 6 6 6-6 6'));content.append(read);link.append(cover(item,'news-card-cover'),content);article.append(link);
    link.addEventListener('click',event=>{if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();lastTrigger=link;openArticle(item.id,true)});
    return article;
  }
  function showStatus(message,retry=false){
    const anchor=node('div','news-state');anchor.setAttribute('role','status');anchor.append(node('p','news-state-text',message));
    if(retry){const button=node('button','button button-secondary news-retry',t('newsRetry'));button.type='button';button.addEventListener('click',load);anchor.append(button)}list.append(anchor);
  }
  function render(){
    list.replaceChildren();list.setAttribute('aria-busy',String(state==='loading'));
    if(state==='loading'){
      const box=node('div','news-state news-state-loading');box.setAttribute('role','status');box.setAttribute('aria-label',t('newsLoading'));
      const spinner=node('div','news-spinner');spinner.setAttribute('aria-hidden','true');spinner.append(image('assets/game-head.webp','news-spinner-head'),node('span','news-spinner-ring'));box.append(spinner);list.append(box);return;
    }
    if(state==='error'){showStatus(t('newsLoadError'),true);return;}
    if(!entries.length){showStatus(t('newsEmpty'));return;}
    if(!center){list.append(card(entries[0]));return;}
    let section=null,month='';
    for(const item of entries){
      const next=item.date.slice(0,7);
      if(next!==month){month=next;section=node('section','news-month-group');const heading=node('h2','news-month-title',monthText(item.date));const group=node('div','news-month-cards');section.append(heading,group);list.append(section);section=group;}
      section.append(card(item));
    }
  }
  function makeDialog(){
    const d=node('dialog','dialog-base news-article-dialog');d.id='newsArticleDialog';d.setAttribute('aria-labelledby','newsArticleTitle');
    const top=node('div','news-article-topbar');const brand=node('span','news-article-brand','KUBUMIX');
    const close=node('button','button-control button-close news-article-close');close.type='button';close.append(svg('M6 6 18 18M18 6 6 18'));close.addEventListener('click',()=>d.close());top.append(brand,close);
    const article=node('article','news-article-content');article.id='newsArticleContent';
    const nav=node('nav','news-article-navigation');const prev=node('button','button button-secondary news-article-prev');const next=node('button','button button-secondary news-article-next');prev.type=next.type='button';nav.append(prev,next);
    const go=offset=>{const i=entries.findIndex(x=>x.id===activeId)+offset;if(entries[i])openArticle(entries[i].id,false)};
    prev.addEventListener('click',()=>go(-1));next.addEventListener('click',()=>go(1));
    d.append(top,article,nav);document.body.append(d);
    let pointerOutside=false;
    const outside=event=>{const r=d.getBoundingClientRect();return event.target===d&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)};
    d.addEventListener('pointerdown',event=>{pointerOutside=outside(event)});
    d.addEventListener('pointerup',event=>{if(pointerOutside&&outside(event))d.close();pointerOutside=false});
    d.addEventListener('close',()=>{activeId='';article.replaceChildren();if(center&&!ignoreHistory)setArticleUrl('',false);ignoreHistory=false;if(lastTrigger?.isConnected)lastTrigger.focus({preventScroll:true});else list.querySelector('a')?.focus({preventScroll:true});lastTrigger=null});
    d.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;if(event.key==='ArrowLeft'){event.preventDefault();go(-1)}else if(event.key==='ArrowRight'){event.preventDefault();go(1)}});
    return {d,article,prev,next,close};
  }
  function setArticleUrl(id,push=false){
    const url=new URL(location.href);
    if(id)url.searchParams.set('article',id);else url.searchParams.delete('article');
    if(url.href!==location.href)history[push?'pushState':'replaceState'](null,'',url);
  }
  function openArticle(id,push=false,updateHistory=true){
    const item=entries.find(x=>x.id===id);if(!item)return false;
    if(!dialog)dialog=makeDialog();
    const {d,article,prev,next,close}=dialog;
    const data=copy(item);activeId=id;
    close.setAttribute('aria-label',t('newsCloseArticle'));close.title=t('newsCloseArticle');
    article.replaceChildren();article.append(cover(item,'news-article-cover'));
    const content=node('div','news-article-reading');const heading=node('h1','news-article-title',data.title);heading.id='newsArticleTitle';content.append(metadata(item),heading);
    if(data.summary.trim())content.append(node('p','news-article-lead',data.summary));
    for(const paragraph of data.body.split(/\n\s*\n/).filter(x=>x.trim()))content.append(node('p','news-article-paragraph',paragraph.trim()));
    const photos=[...new Set(Array.isArray(item.images)?item.images.filter(imagePath):[])].filter(path=>path!==item.cover);
    if(photos.length){const gallery=node('div','news-article-gallery');for(const path of photos){const photo=image(path,'news-article-photo',t('newsPhoto'));photo.addEventListener('error',()=>photo.remove(),{once:true});gallery.append(photo)}content.append(gallery)}
    article.append(content);
    const i=entries.indexOf(item);
    prev.replaceChildren(svg('m15 6-6 6 6 6'),node('span','',t('newsPreviousArticle')));next.replaceChildren(node('span','',t('newsNextArticle')),svg('m9 6 6 6-6 6'));
    prev.disabled=i===0;next.disabled=i===entries.length-1;
    if(!d.open){d.showModal();close.focus({preventScroll:true});}
    d.scrollTop=0;
    if(center&&updateHistory)setArticleUrl(id,push);
    return true;
  }
  function applyRoute(){
    if(!center||state!=='ready')return;
    const id=new URLSearchParams(location.search).get('article');
    if(id){if(!openArticle(id,false,false)){const notice=node('p','news-unavailable',t('newsArticleUnavailable'));notice.setAttribute('role','status');list.prepend(notice)}}
    else if(dialog?.d.open){ignoreHistory=true;dialog.d.close();}
  }
  async function load(){
    const current=++requestId;state='loading';render();
    try{const res=await fetch('news.json',{cache:'no-cache'});if(!res.ok)throw Error('news');const data=normalized(await res.json());if(current!==requestId)return;entries=data;state='ready';render();applyRoute();}
    catch{if(current!==requestId)return;state='error';render();}
  }
  function updateLanguage(code){
    if(!Object.hasOwn(locales,code))return;locale=code;render();
    if(activeId&&dialog?.d.open)openArticle(activeId,false,false);
  }
  document.addEventListener('kubumix:site-language-changed',event=>updateLanguage(event.detail?.locale||document.documentElement.lang));
  document.addEventListener('kubumix:reset-transient',()=>{if(dialog?.d.open)dialog.d.close()});
  window.addEventListener('popstate',applyRoute);
  function setupCenter(){
    if(!center)return;
    const accountHeader=window.createKUBUMIXAccountHeader({translate:t,assetBase:'assets/'});
    const localize=()=>{document.documentElement.lang=locale;document.querySelectorAll('[data-i18n]').forEach(e=>e.textContent=t(e.dataset.i18n));for(const attr of ['aria-label','content','title'])document.querySelectorAll('[data-i18n-'+attr+']').forEach(e=>e.setAttribute(attr,t(e.getAttribute('data-i18n-'+attr))));$('siteLanguage').value=locale;document.title=t('newsCenterTitle')+' | KUBUMIX';accountHeader.repaint();};
    $('siteLanguage').addEventListener('change',()=>{const code=$('siteLanguage').value;if(!Object.hasOwn(locales,code))return;locale=code;try{localStorage.setItem(key,locale)}catch{}localize();document.dispatchEvent(new CustomEvent('kubumix:site-language-changed',{detail:{locale}}));});
    localize();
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
  }
  setupCenter();
  load();
})();
