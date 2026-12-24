'use strict';
(() => {
  const header=document.querySelector('.site-header');
  if(!header)return;
  const navigation=header.querySelector('.header-nav'),actions=header.querySelector('.header-actions'),logo=header.querySelector('.link-brand-logo');
  if(!navigation||!actions||!logo)return;
  let scheduled=false;
  function balance(){
    scheduled=false;
    const styles=getComputedStyle(header),navStyle=getComputedStyle(navigation);
    const width=window.innerWidth;
    const already=header.classList.contains('header-wrapped');
    const desktopPad=width<=1450?Math.min(80,Math.max(24,width*.045)):Math.min(140,Math.max(24,width*.075));
    const available=header.clientWidth-2*desktopPad;
    const links=Array.from(navigation.children).filter(el=>!el.hidden);
    const navWidth=links.reduce((sum,el)=>sum+el.getBoundingClientRect().width,0)+(parseFloat(navStyle.columnGap)||0)*Math.max(0,links.length-1);
    const sideWidth=Math.max(logo.getBoundingClientRect().width,actions.getBoundingClientRect().width);
    const needed=(already?navWidth*1.08:navWidth)+2*sideWidth+32;
    header.classList.toggle('header-wrapped',width<=1300||(already?needed>available-32:needed>available-4));
  }
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(balance)}}
  if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(schedule);observer.observe(header);observer.observe(actions);observer.observe(logo);for(const link of navigation.children)observer.observe(link)}
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('kubumix:site-language-changed',schedule);window.addEventListener('resize',schedule);
  document.fonts?.ready.then(schedule);
  schedule();
})();

// The same neutral-to-blue scroll feedback on all website scrollable surfaces.
(() => {
  const activeTimers=new WeakMap();
  document.addEventListener('scroll',event=>{
    const element=event.target===document?document.scrollingElement:event.target;
    if(!(element instanceof Element))return;
    element.classList.add('scrollbar-active');
    clearTimeout(activeTimers.get(element));
    activeTimers.set(element,setTimeout(()=>element.classList.remove('scrollbar-active'),180));
  },{capture:true,passive:true});
})();
