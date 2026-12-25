'use strict';
// Єдина видима адреса сайту. Внутрішній маршрут зберігається у стані історії вкладки,
// а старі прямі посилання залишаються працездатними (у т.ч. для пошуку й поширення).
(() => {
  const stateKey='kubumixView', home='/';
  const docIds=new Set(['terms','rules','privacy','rights','safety']);
  const validArticle=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(id);
  const siteURL=()=>new URL(location.href);
  function normalize(value){
    try{
      const url=new URL(value,location.origin),out=new URL(url.pathname,location.origin);
      if(url.origin!==location.origin)return null;
      if(url.pathname==='/documents.html'){
        const id=url.searchParams.get('doc');if(docIds.has(id))out.searchParams.set('doc',id);
      }else if(url.pathname==='/news.html'){
        const id=url.searchParams.get('article');if(validArticle(id))out.searchParams.set('article',id);
      }else return null;
      return out.pathname+out.search;
    }catch{return null}
  }
  const entered=siteURL(),initial=normalize(entered.href),view=normalize(history.state?.[stateKey]);
  function setView(route,push=false){
    const valid=normalize(route);if(!valid)return;
    const old=normalize(history.state?.[stateKey]);
    if(valid===old&&location.pathname===home&&!location.search&&!location.hash)return;
    history[push?'pushState':'replaceState']({[stateKey]:valid},'',home);
  }
  function current(){
    const route=normalize(history.state?.[stateKey])||initial;
    return new URL(route||location.href,location.origin);
  }
  function setArticle(id,push=false){
    const url=new URL('/news.html',location.origin);
    if(validArticle(id))url.searchParams.set('article',id);
    setView(url.pathname+url.search,push);
  }
  window.KUBUMIXRoute=Object.freeze({current,setArticle});
  if(initial){
    setView(initial);
    // Перехід на головну створює новий запис історії навіть тоді,
    // коли видима адреса поточного внутрішнього розділу вже є "/".
    document.addEventListener('click',event=>{
      if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const a=event.target.closest?.('a[href]');if(!a||a.target&&a.target!=='_self')return;
      const u=new URL(a.href,location.origin);
      if(u.origin===location.origin&&['/','/index.html'].includes(u.pathname)&&!u.search&&!u.hash){
        event.preventDefault();location.assign('/?__home=1');
      }
    });
  }else if(entered.pathname===home||entered.pathname==='/index.html'){
    if(entered.searchParams.get('__home')==='1'){
      entered.searchParams.delete('__home');entered.pathname=home;history.replaceState(null,'',entered.pathname+entered.search+entered.hash);
    }else if(view&&!entered.search&&!entered.hash){
      // Після перезавантаження або повернення назад відновлюємо той самий розділ.
      location.replace(view); 
    }else if(entered.pathname==='/index.html'){
      entered.pathname=home;history.replaceState(history.state,'',entered.pathname+entered.search+entered.hash);
    }
  }
})();
