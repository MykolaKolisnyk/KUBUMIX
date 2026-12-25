'use strict';
(() => {
  const base='https://kubumix.com/';
  const absolute=path=>new URL(path,base).href;
  function meta(attribute,key,value){
    let el=document.head.querySelector('meta['+attribute+'="'+key+'"]');
    if(value==null){el?.remove();return}
    if(!el){el=document.createElement('meta');el.setAttribute(attribute,key);document.head.append(el)}
    el.content=String(value);
  }
  window.KUBUMIXMetadata={
    absolute,
    update({path,title,description,image='assets/game-background.webp',type='website',index=true,data=null,published=null}){
      const url=absolute(path);
      // Назва вкладки завжди однакова; назви для пошуку й поширення залишаються окремими.
      document.title='KUBUMIX';
      meta('name','description',description);
      meta('name','robots',index?'index,follow,max-image-preview:large':'noindex,follow');
      let canonical=document.head.querySelector('link[rel="canonical"]');
      if(index){if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical)}canonical.href=url}
      else canonical?.remove();
      for(const [key,value] of Object.entries({type,title,description,url,image:absolute(image),'site_name':'KUBUMIX','image:alt':'KUBUMIX'}))meta('property','og:'+key,value);
      meta('property','article:published_time',published);
      for(const [key,value] of Object.entries({card:'summary_large_image',title,description,image:absolute(image)}))meta('name','twitter:'+key,value);
      let structured=document.getElementById('pageStructuredData');
      if(!data){structured?.remove();return}
      if(!structured){structured=document.createElement('script');structured.type='application/ld+json';structured.id='pageStructuredData';document.head.append(structured)}
      structured.textContent=JSON.stringify({'@context':'https://schema.org',...data});
    }
  };
})();
