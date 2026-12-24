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
  const pageSize=3;
  let entries=[],state='loading',activeId='',lastTrigger=null,requestId=0,dialog=null,ignoreHistory=false,discussionRefresh=null,renderedPage=0;
  const normalized=raw=>{
    if(!Array.isArray(raw))throw Error('news');
    const seen=new Set();
    return raw.filter(x=>{
      if(!x||x.published===false||typeof x.id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(x.id)||seen.has(x.id)||typeof x.title!=='string'||typeof x.summary!=='string'||typeof x.body!=='string'||typeof x.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(dateObject(x.date).getTime())||dateObject(x.date).toISOString().slice(0,10)!==x.date)return false;
      seen.add(x.id);return true;
    }).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  };
  const copy=item=>{const localized=item.translations?.[locale];return {title:typeof localized?.title==='string'?localized.title:item.title,summary:typeof localized?.summary==='string'?localized.summary:item.summary,body:typeof localized?.body==='string'?localized.body:item.body};};
  const pageCount=()=>Math.max(1,Math.ceil(entries.length/pageSize));
  const pageHref=page=>'news.html'+(page>1?'?page='+page:'');
  const pageLabel=page=>t('pageNumber').replace('{value}',String(page));
  function routePage(){
    const route=new URLSearchParams(location.search),article=route.get('article');
    const articleIndex=article?entries.findIndex(item=>item.id===article):-1;
    if(articleIndex>=0)return Math.floor(articleIndex/pageSize)+1;
    const raw=route.get('page');
    return raw&&/^[1-9][0-9]*$/.test(raw)?Math.min(Number(raw),pageCount()):1;
  }
  const pageEntries=page=>entries.slice((page-1)*pageSize,page*pageSize);
  function normalizePage(){
    if(!center||state!=='ready')return;
    const url=new URL(location.href);
    if(url.searchParams.has('article'))return;
    const current=routePage();
    if(current>1)url.searchParams.set('page',String(current));else url.searchParams.delete('page');
    if(url.href!==location.href)history.replaceState(null,'',url);
  }
  function pagination(page){
    const total=pageCount();
    if(total<=1)return null;
    const nav=node('nav','news-pagination');nav.setAttribute('aria-label',t('newsCenterTitle')+' — '+pageLabel(page)+' / '+total);
    const link=(number,label,shape)=>{
      const enabled=number>=1&&number<=total;
      const el=node(enabled?'a':'span','news-page-link'+(shape?' news-page-arrow':''));
      if(enabled)el.href=pageHref(number);else el.setAttribute('aria-disabled','true');
      el.setAttribute('aria-label',label);el.title=label;
      if(shape)el.append(svg(shape));else el.textContent=String(number);
      return el;
    };
    nav.append(link(page-1,t('previousPage'),'m15 18-6-6 6-6'));
    let previous=0;
    const first=Math.max(1,Math.min(page-2,total-4)),last=Math.min(total,first+4);
    const numbers=total<=7?Array.from({length:total},(_,index)=>index+1):[...new Set([1,total,...Array.from({length:last-first+1},(_,index)=>first+index)])].sort((a,b)=>a-b);
    for(const number of numbers){
      if(previous&&number-previous>1){const gap=node('span','news-page-gap','…');gap.setAttribute('aria-hidden','true');nav.append(gap)}
      if(number===page){const current=node('span','news-page-link news-page-current',String(page));current.setAttribute('aria-current','page');current.setAttribute('aria-label',pageLabel(page));nav.append(current)}
      else{const el=link(number,pageLabel(number));if(number<first||number>last)el.classList.add('news-page-wide');nav.append(el)}
      previous=number;
    }
    nav.append(link(page+1,t('nextPage'),'m9 6 6 6-6 6'));
    return nav;
  }
  function syncNewsMetadata(){
    if(!center)return;
    const seo=window.KUBUMIXMetadata;
    if(!seo)return;
    const route=new URLSearchParams(location.search),id=route.get('article');
    if((route.has('article')||route.has('page'))&&state!=='ready')return;
    const item=entries.find(value=>value.id===id);
    const page=routePage(),path=pageHref(page);
    const title=t('newsCenterTitle')+(page>1?' — '+pageLabel(page):'')+' | KUBUMIX',description=t('newsCenterIntro');
    if(item){
      const contents=copy(item);
      const path='news.html?article='+encodeURIComponent(item.id);
      const image=imagePath(item.cover)?item.cover:imagePath(item.image)?item.image:'assets/game-background.webp';
      const articleTitle=/kubumix/i.test(contents.title)?contents.title:contents.title+' | KUBUMIX';
      seo.update({path,title:articleTitle,description:contents.summary,image,type:'article',published:item.date,data:{
        '@type':'BlogPosting',headline:contents.title,description:contents.summary,datePublished:item.date,
        image:seo.absolute(image),url:seo.absolute(path),mainEntityOfPage:seo.absolute(path),inLanguage:locale,
        author:{'@type':'Person',name:'Mykola Kolisnyk'}
      }});
      return;
    }
    const missing=route.has('article');
    seo.update({path,title,description,index:!missing,data:missing?null:{
      '@type':'CollectionPage',name:title,description,url:seo.absolute(path),inLanguage:locale,
      mainEntity:{'@type':'ItemList',itemListElement:pageEntries(page).map((entry,index)=>({'@type':'ListItem',position:(page-1)*pageSize+index+1,name:copy(entry).title,url:seo.absolute('news.html?article='+encodeURIComponent(entry.id))}))}
    }});
  }
  function metadata(item){
    const meta=node('div','news-item-meta');
    const cat=node('span','news-category',t(categoryKey(item.category)));cat.dataset.category=item.category==='update'?'update':'announcement';
    const when=node('time','news-item-date',dateText(item.date));when.dateTime=item.date;meta.append(cat,when);return meta;
  }
  function cover(item,cls){
    const holder=node('div',cls);
    const original=imagePath(item.cover)?item.cover:imagePath(item.image)?item.image:'';
    const thumbnail=cls==='news-card-cover'&&imagePath(item.thumbnail)?item.thumbnail:'';
    const placeholder=()=>{holder.classList.add('news-cover-fallback');holder.append(image('assets/site-logo.webp','news-cover-logo','KUBUMIX'))};
    function attach(path){
      const art=image(path,'news-cover-image');
      art.addEventListener('error',()=>{art.remove();if(path!==original&&original)attach(original);else placeholder()},{once:true});
      holder.append(art);
    }
    if(thumbnail||original)attach(thumbnail||original);else placeholder();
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
      const spinner=node('div','news-spinner');spinner.setAttribute('aria-hidden','true');spinner.append(image('assets/site-head.webp','news-spinner-head'),node('span','news-spinner-ring'));box.append(spinner);list.append(box);return;
    }
    if(state==='error'){showStatus(t('newsLoadError'),true);return;}
    if(!entries.length){showStatus(t('newsEmpty'));return;}
    if(!center){list.append(card(entries[0]));return;}
    const page=routePage();renderedPage=page;
    let section=null,month='';
    for(const item of pageEntries(page)){
      const next=item.date.slice(0,7);
      if(next!==month){month=next;section=node('section','news-month-group');const heading=node('h2','news-month-title',monthText(item.date));const group=node('div','news-month-cards');section.append(heading,group);list.append(section);section=group;}
      section.append(card(item));
    }
    const pager=pagination(page);if(pager)list.append(pager);
  }
  let deletionDialog=null;
  function confirmDeletion(){
    if(deletionDialog?.open)return Promise.resolve(false);
    return new Promise(resolve=>{
      const modal=node('dialog','dialog-base news-delete-dialog');deletionDialog=modal;
      modal.setAttribute('aria-labelledby','newsDeleteTitle');
      const title=node('h2','news-delete-title',t('newsDeleteConfirm'));title.id='newsDeleteTitle';
      const actions=node('div','news-delete-actions');
      const cancel=node('button','button button-secondary',t('newsCancel'));cancel.type='button';cancel.autofocus=true;
      const confirmButton=node('button','button button-primary',t('newsDeleteComment'));confirmButton.type='button';
      cancel.addEventListener('click',()=>modal.close('cancel'));
      confirmButton.addEventListener('click',()=>modal.close('delete'));
      modal.addEventListener('cancel',event=>{event.preventDefault();modal.close('cancel')});
      modal.addEventListener('close',()=>{if(deletionDialog===modal)deletionDialog=null;resolve(modal.returnValue==='delete');setTimeout(()=>modal.remove(),260)},{once:true});
      actions.append(cancel,confirmButton);modal.append(title,actions);document.body.append(modal);modal.showModal();cancel.focus({preventScroll:true});
    });
  }
  function discussion(item){
    const panel=node('section','news-discussion');
    const actions=node('div','news-discussion-actions');
    const like=node('button','button button-secondary news-like');like.type='button';like.disabled=true;like.setAttribute('aria-pressed','false');
    const likes=node('span','news-like-count','0');const likeText=node('span','',t('newsLike'));
    like.append(svg('M7 10v10H3V10z M7 10l5-7c1.7 0 2.5 1.5 2 3l-1 4h5.7c1.6 0 2.4 1.3 2 2.6l-1.8 5.8c-.3 1-1.1 1.6-2.2 1.6H7'),likeText,likes);
    const heading=node('h2','news-comments-title',t('newsComments'));
    const count=node('span','news-comment-count','0');heading.append(count);actions.append(like);
    const status=node('div','news-discussion-status');status.setAttribute('role','status');
    const form=node('form','news-comment-form');form.hidden=true;
    const input=node('textarea','news-comment-input');input.placeholder=t('newsCommentPlaceholder');input.setAttribute('aria-label',t('newsCommentPlaceholder'));input.maxLength=1500;input.rows=3;input.required=true;
    const submit=node('button','button button-primary',t('newsPostComment'));submit.type='submit';
    const limit=node('div','news-comment-limit');const hint=node('span','',t('newsCommentLimit'));const remaining=node('span','news-comment-length','0 / 1500');remaining.id='newsCommentLength';input.setAttribute('aria-describedby',remaining.id);limit.append(hint,remaining);form.append(input,limit,submit);
    const guest=node('p','news-comment-guest');guest.hidden=true;const login=node('a','news-comment-login',t('signIn'));login.href='./?auth=login&return=news&article='+encodeURIComponent(item.id);guest.append(node('span','',t('newsCommentSignIn')+' '),login);
    const comments=node('div','news-comments-list');const more=node('button','button button-secondary news-comments-more',t('newsMoreComments'));more.type='button';more.hidden=true;
    panel.append(actions,heading,status,form,guest,comments,more);
    let busy=false,total=0,offset=0,liked=false,signedIn=false,commentId=null,refreshPending=false;
    const session=()=>window.KUBUMIXBrowserSession?.read()||'';
    let viewerToken=session();
    const current=()=>panel.isConnected&&activeId===item.id;
    const updateButtons=()=>{like.disabled=busy||!signedIn;submit.disabled=busy||!input.value.trim();more.disabled=busy;remaining.textContent=input.value.length+' / '+input.maxLength;};
    const showStatus=(message,retry=false)=>{status.replaceChildren(node('span','',message));if(retry){const b=node('button','button button-secondary',t('newsRetry'));b.type='button';b.addEventListener('click',()=>run('read'));status.append(b)}status.hidden=!message;};
    const date=value=>{try{const stamp=new Date(value);const time=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(stamp);const day=new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric'}).formatToParts(stamp);
      if(locale==='uk'){const parts=Object.fromEntries(day.map(x=>[x.type,x.value]));return parts.day+' '+parts.month.replace(/\.$/,'')+'. '+parts.year+'р ('+time+')'}
      return day.map(x=>x.value).join('')+' ('+time+')';}catch{return ''}};
    const validAvatar=value=>typeof value==='string'&&value.length<=60000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
    function renderComment(c){
      const row=node('article','news-comment');
      const header=node('div','news-comment-header');
      const avatar=image(validAvatar(c.avatar)?c.avatar:'assets/site-head.webp','news-comment-avatar');avatar.alt='';avatar.addEventListener('error',()=>{if(avatar.getAttribute('src')!=='assets/site-head.webp')avatar.src='assets/site-head.webp'});
      const info=node('div','news-comment-info'),who=node('strong','news-comment-name',(c.nickname||'Player')+' ['+(Number(c.level)||1)+']');
      const clan=node('span','news-comment-clan',c.clan?(c.clan+(c.clanTag?' ['+c.clanTag+']':'')):t('noClan'));
      const timestamp=node('time','news-comment-date',date(c.createdAt));timestamp.dateTime=c.createdAt;
      info.append(who,clan,timestamp);header.append(avatar,info);row.append(header,node('p','news-comment-body',c.body||''));
      if(c.mine&&signedIn){const remove=node('button','news-comment-delete',t('newsDeleteComment'));remove.type='button';remove.addEventListener('click',async()=>{if(await confirmDeletion()&&current())void run('delete',{commentId:c.id})});row.append(remove)}
      return row;
    }
    function apply(data,append){
      signedIn=data.signedIn===true;liked=data.liked===true;likes.textContent=String(Number(data.likes)||0);like.classList.toggle('is-liked',liked);like.setAttribute('aria-pressed',String(liked));
      total=Number(data.total)||0;count.textContent=String(total);form.hidden=!signedIn;guest.hidden=signedIn;
      if(!append){comments.replaceChildren();offset=0}
      const rows=Array.isArray(data.comments)?data.comments:[];for(const c of rows)comments.append(renderComment(c));offset+=rows.length;
      if(!offset)comments.append(node('p','news-comments-empty',t('newsNoComments')));
      more.hidden=offset>=total;updateButtons();
    }
    async function run(action,extra={},append=false){
      if(busy)return;busy=true;updateButtons();showStatus(action==='read'&&!append?t('newsCommentsLoading'):'');
      const token=session();const headers={'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;
      try{
        const res=await fetch('https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/news',{method:'POST',headers,body:JSON.stringify({article:item.id,action,offset:append?offset:0,...extra}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(18000)});
        const data=await res.json();if(!current())return;if(token!==session()){refreshPending=true;return;}
        if(!res.ok||data.error){if(res.status===401){signedIn=false;form.hidden=true;guest.hidden=false;showStatus(t('newsCommentSignIn'));}else showStatus(res.status===429?t('newsCommentRate'):t('newsDiscussionError'),action==='read');return;}
        if(action==='comment'){input.value='';commentId=null}apply(data,append);showStatus('');
      }catch{if(current())showStatus(t('newsDiscussionError'),action==='read')}finally{busy=false;if(current()){updateButtons();if(refreshPending){refreshPending=false;void run('read')}}}
    }
    input.addEventListener('input',()=>{commentId=null;updateButtons()});
    like.addEventListener('click',()=>void run('like',{liked:!liked}));
    form.addEventListener('submit',event=>{event.preventDefault();const body=input.value.trim();if(!body||!signedIn)return;commentId ||= crypto.randomUUID();void run('comment',{body,commentId})});
    more.addEventListener('click',()=>void run('read',{},true));
    discussionRefresh=()=>{if(!current()||session()===viewerToken)return;viewerToken=session();if(deletionDialog?.open)deletionDialog.close('cancel');signedIn=false;liked=false;commentId=null;input.value='';form.hidden=true;guest.hidden=true;like.classList.remove('is-liked');like.setAttribute('aria-pressed','false');for(const remove of comments.querySelectorAll('.news-comment-delete'))remove.remove();updateButtons();if(busy)refreshPending=true;else void run('read')};
    queueMicrotask(()=>{if(current())void run('read')});
    return panel;
  }
  function makeDialog(){
    const d=node('dialog','dialog-base news-article-dialog');d.id='newsArticleDialog';d.setAttribute('aria-labelledby','newsArticleTitle');
    const top=node('div','news-article-topbar');
    const close=node('button','button-control button-close news-article-close');close.type='button';close.append(svg('M6 6 18 18M18 6 6 18'));close.addEventListener('click',()=>d.close());top.append(close);
    const article=node('article','news-article-content');article.id='newsArticleContent';
    d.append(top,article);document.body.append(d);
    let pointerOutside=false;
    const outside=event=>{const r=d.getBoundingClientRect();return event.target===d&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)};
    d.addEventListener('pointerdown',event=>{pointerOutside=outside(event)});
    d.addEventListener('pointerup',event=>{if(pointerOutside&&outside(event))d.close();pointerOutside=false});
    d.addEventListener('close',()=>{activeId='';discussionRefresh=null;article.replaceChildren();if(center&&!ignoreHistory)setArticleUrl('',false);ignoreHistory=false;syncNewsMetadata();if(lastTrigger?.isConnected)lastTrigger.focus({preventScroll:true});else list.querySelector('a')?.focus({preventScroll:true});lastTrigger=null});
    return {d,article,close};
  }
  function setArticleUrl(id,push=false){
    const url=new URL(location.href),page=routePage();
    if(id)url.searchParams.set('article',id);else url.searchParams.delete('article');
    if(page>1)url.searchParams.set('page',String(page));else url.searchParams.delete('page');
    if(url.href!==location.href)history[push?'pushState':'replaceState'](null,'',url);
  }
  function openArticle(id,push=false,updateHistory=true){
    const item=entries.find(x=>x.id===id);if(!item)return false;
    if(!dialog)dialog=makeDialog();
    const {d,article,close}=dialog;
    const data=copy(item);activeId=id;
    close.setAttribute('aria-label',t('newsCloseArticle'));close.title=t('newsCloseArticle');
    article.replaceChildren();article.append(cover(item,'news-article-cover'));
    const content=node('div','news-article-reading');const heading=node('h1','news-article-title',data.title);heading.id='newsArticleTitle';content.append(metadata(item),heading);
    if(data.summary.trim())content.append(node('p','news-article-lead',data.summary));
    for(const paragraph of data.body.split(/\n\s*\n/).filter(x=>x.trim()))content.append(node('p','news-article-paragraph',paragraph.trim()));
    const photos=[...new Set(Array.isArray(item.images)?item.images.filter(imagePath):[])].filter(path=>path!==item.cover);
    if(photos.length){const gallery=node('div','news-article-gallery');for(const path of photos){const photo=image(path,'news-article-photo',t('newsPhoto'));photo.addEventListener('error',()=>photo.remove(),{once:true});gallery.append(photo)}content.append(gallery)}
    content.append(discussion(item));article.append(content);
    if(!d.open){d.showModal();close.focus({preventScroll:true});}
    d.scrollTop=0;
    if(center&&updateHistory)setArticleUrl(id,push);
    syncNewsMetadata();
    return true;
  }
  function applyRoute(){
    if(!center||state!=='ready')return;
    normalizePage();if(renderedPage!==routePage())render();
    const route=new URLSearchParams(location.search),id=route.get('article');
    list.querySelector('.news-unavailable')?.remove();
    if(id&&openArticle(id,false,false))return;
    if(dialog?.d.open){ignoreHistory=true;dialog.d.close();}
    if(route.has('article')){const notice=node('p','news-unavailable',t('newsArticleUnavailable'));notice.setAttribute('role','status');list.prepend(notice)}
    syncNewsMetadata();
  }
  async function load(){
    const current=++requestId;state='loading';render();
    try{const res=await fetch('news.json',{cache:'no-cache'});if(!res.ok)throw Error('news');const data=normalized(await res.json());if(current!==requestId)return;entries=data;state='ready';normalizePage();render();applyRoute();}
    catch{if(current!==requestId)return;state='error';render();}
  }
  function updateLanguage(code){
    if(!Object.hasOwn(locales,code))return;locale=code;render();
    if(activeId&&dialog?.d.open)openArticle(activeId,false,false);else if(center&&state==='ready')applyRoute();
  }
  document.addEventListener('kubumix:site-language-changed',event=>updateLanguage(event.detail?.locale||document.documentElement.lang));
  document.addEventListener('kubumix:reset-transient',()=>{if(deletionDialog?.open)deletionDialog.close('cancel');if(dialog?.d.open)dialog.d.close()});
  window.addEventListener('popstate',applyRoute);
  window.addEventListener('storage',event=>{if(event.key===window.KUBUMIXBrowserSession?.key||event.key===null)discussionRefresh?.()});
  window.addEventListener('pageshow',event=>{if(event.persisted)discussionRefresh?.()});
  function setupCenter(){
    if(!center)return;
    const accountHeader=window.createKUBUMIXAccountHeader({translate:t,assetBase:'assets/'});
    const localize=()=>{document.documentElement.lang=locale;document.querySelectorAll('[data-i18n]').forEach(e=>e.textContent=t(e.dataset.i18n));for(const attr of ['aria-label','content','title'])document.querySelectorAll('[data-i18n-'+attr+']').forEach(e=>e.setAttribute(attr,t(e.getAttribute('data-i18n-'+attr))));$('siteLanguage').value=locale;document.title=t('newsCenterTitle')+' | KUBUMIX';accountHeader.repaint();};
    $('siteLanguage').addEventListener('change',()=>{const code=$('siteLanguage').value;if(!Object.hasOwn(locales,code))return;locale=code;try{localStorage.setItem(key,locale)}catch{}localize();document.dispatchEvent(new CustomEvent('kubumix:site-language-changed',{detail:{locale}}));});
    localize();syncNewsMetadata();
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
