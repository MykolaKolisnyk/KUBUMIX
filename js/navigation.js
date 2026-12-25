'use strict';
(() => {
  // Переходи між секціями не записують #home, #support тощо в адресу.
  const sections = new Set(['home','news','support','siteMain','newsCenterMain','documentsMain']);
  function sectionElement(id){return sections.has(id)?document.getElementById(id):null}
  function removeSectionAddress(){
    const url=new URL(location.href);
    let changed=false;
    if(sections.has(url.hash.slice(1))){url.hash='';changed=true}
    if(sections.has(url.searchParams.get('section'))){url.searchParams.delete('section');changed=true}
    if(changed)history.replaceState(history.state,'',url.href);
  }
  function navigateSection(id,focus=false,reset=true){
    const target=sectionElement(id);if(!target)return false;
    removeSectionAddress();
    if(reset)document.dispatchEvent(new Event('kubumix:section-navigation'));
    if(focus)target.focus({preventScroll:true});
    if(id==='home')window.scrollTo({top:0,behavior:'smooth'});
    else target.scrollIntoView({block:'start'});
    return true;
  }
  window.KUBUMIXNavigateSection=navigateSection;
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest?.('a[data-site-section],a[href^="#"]');if(!link||link.target&&link.target!=='_self')return;
    const id=link.dataset.siteSection||link.hash.slice(1);
    if(!sectionElement(id))return;
    event.preventDefault();navigateSection(id,link.classList.contains('site-skip-link'));
  });
  function handleSectionAddress(){
    const url=new URL(location.href),id=url.searchParams.get('section')||url.hash.slice(1);
    if(!sectionElement(id))return; // Не чіпаємо токени підтвердження та відновлення пароля.
    removeSectionAddress();
    requestAnimationFrame(()=>navigateSection(id,false,false));
  }
  handleSectionAddress();
  window.addEventListener('hashchange',handleSectionAddress);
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
    document.documentElement.style.setProperty('--site-header-height',Math.ceil(header.getBoundingClientRect().height)+'px');
  }
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(balance)}}
  if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(schedule);observer.observe(header);observer.observe(actions);observer.observe(logo);for(const link of navigation.children)observer.observe(link)}
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('kubumix:site-language-changed',schedule);window.addEventListener('resize',schedule);
  document.fonts?.ready.then(schedule);
  schedule();
})();
