'use strict';
// Shared non-blocking error notifications. A manual popover inside an open
// modal remains interactive in the browser's top layer, without a backdrop.
(() => {
  let current=null;
  const resolve=value=>typeof value==='function'?value():String(value??'');
  const controlFor=field=>field?.tagName==='SELECT'?field.closest('.select-control')?.querySelector('.button-select-trigger')||field:field;
  function clear(){
    const item=current;if(!item)return;current=null;
    clearTimeout(item.timer);clearTimeout(item.exitTimer);
    if(item.owner)item.owner.removeEventListener('close',item.onOwnerClose);
    try{if(item.el.matches(':popover-open'))item.el.hidePopover()}catch{}
    item.el.remove();
  }
  function close(animate=true){
    const item=current;if(!item||item.closing)return;
    clearTimeout(item.timer);
    if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches){clear();return;}
    item.closing=true;item.el.classList.add('toast-exit');
    item.exitTimer=setTimeout(()=>{if(current===item)clear()},200);
  }
  function repaint(){
    if(!current)return;const {options,title,text,button}=current;
    title.textContent=resolve(options.title);text.textContent=resolve(options.message);
    button.setAttribute('aria-label',resolve(options.closeLabel));button.title=resolve(options.closeLabel);
  }
  function schedule(item){
    clearTimeout(item.timer);
    if(!item.hovered&&!item.focused&&!item.closing)item.timer=setTimeout(()=>{if(current===item)close()},8000);
  }
  function show(options){
    clear();
    const owner=options.owner?.open?options.owner:null,host=owner||document.body;
    const el=document.createElement('div');el.className='site-toast';el.setAttribute('popover','manual');
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.classList.add('site-toast-icon');
    const path=document.createElementNS(icon.namespaceURI,'path');path.setAttribute('d','M12 2.7 22 20H2L12 2.7ZM12 8v5m0 3.5v.1');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.8');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');icon.append(path);
    const copy=document.createElement('div');copy.className='site-toast-copy';copy.setAttribute('role','alert');copy.setAttribute('aria-atomic','true');
    const title=document.createElement('strong'),text=document.createElement('p');copy.append(title,text);
    const button=document.createElement('button');button.type='button';button.className='button-control site-toast-close';
    const x=document.createElementNS(icon.namespaceURI,'svg');x.setAttribute('viewBox','0 0 24 24');x.setAttribute('aria-hidden','true');
    const cross=document.createElementNS(icon.namespaceURI,'path');cross.setAttribute('d','M6 6l12 12M18 6 6 18');cross.setAttribute('fill','none');cross.setAttribute('stroke','currentColor');cross.setAttribute('stroke-linecap','round');cross.setAttribute('stroke-width','1.8');x.append(cross);button.append(x);
    el.append(icon,copy,button);host.append(el);
    const item={el,title,text,button,owner,options,timer:0,exitTimer:0,hovered:false,focused:false,closing:false,onOwnerClose:null};
    current=item;
    item.onOwnerClose=()=>{if(current===item)clear()};
    owner?.addEventListener('close',item.onOwnerClose);
    button.addEventListener('click',()=>close());
    el.addEventListener('pointerenter',()=>{item.hovered=true;schedule(item)});
    el.addEventListener('pointerleave',()=>{item.hovered=false;schedule(item)});
    el.addEventListener('focusin',()=>{item.focused=true;schedule(item)});
    el.addEventListener('focusout',()=>{item.focused=false;schedule(item)});
    try{el.showPopover()}catch{el.removeAttribute('popover');el.classList.add('toast-fallback')}
    // Focus the real field (or its custom select trigger), never the toast.
    requestAnimationFrame(()=>{if(current!==item)return;repaint();const field=controlFor(options.field);if(field?.isConnected&&!field.disabled)field.focus();});
    schedule(item);
  }
  document.addEventListener('kubumix:site-language-changed',repaint);
  document.addEventListener('kubumix:reset-transient',clear);
  window.addEventListener('pagehide',clear);
  window.KUBUMIXToast=Object.freeze({show,clear});
})();
