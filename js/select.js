'use strict';
(() => {
  const controls=new Map();
  let opened=null,serial=0,frame=0;
  const SELECTORS='#siteLanguage,#documentLanguage,#birthDay,#birthMonth,#birthYear,#supportTopic';
  const languageControl=select=>select.id==='siteLanguage'||select.id==='documentLanguage';
  function paintLanguageFlag(container,code){
    if(typeof window.createLanguageFlag!=='function'||container.dataset.flag===code)return;
    const flag=window.createLanguageFlag(code);flag.classList.add('icon','language-flag-icon');flag.querySelectorAll('*').forEach(node=>node.classList.add('icon-shape'));container.replaceChildren(flag);container.dataset.flag=code;
  }
  function paintOption(control,item,option){
    if(languageControl(control.select)&&typeof window.createLanguageFlag==='function'){
      let flag=item.querySelector('.icon-select-option-flag'),label=item.querySelector('.text-select-option');
      if(!flag){flag=document.createElement('span');flag.className='icon-select-option-flag';label=document.createElement('span');label.className='text-select-option';item.replaceChildren(flag,label)}
      paintLanguageFlag(flag,option.value);label.textContent=option.textContent;
    }else item.textContent=option.textContent;
  }
  function labelOf(select){
    const explicit=select.getAttribute('aria-label');
    if(explicit)return explicit;
    const label=select.labels?.[0];
    if(!label)return '';
    return Array.from(label.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join(' ').trim() || label.textContent.trim().split('\n')[0];
  }
  function reposition(control){
    if(!control.open)return;
    const rect=control.button.getBoundingClientRect(),menu=control.menu;
    const vw=window.innerWidth,vh=window.innerHeight,gap=6,edge=8;
    const minimumWidth=control.select.id==='siteLanguage'?188:control.select.id==='birthMonth'?170:rect.width;
    const width=Math.min(Math.max(rect.width,minimumWidth),vw-2*edge);
    menu.style.width=width+'px';
    menu.style.left=Math.max(edge,Math.min(rect.right-width,vw-width-edge))+'px';
    menu.style.maxHeight='272px';
    const spaceBelow=vh-rect.bottom-gap-edge,spaceAbove=rect.top-gap-edge;
    const below=spaceBelow>=Math.min(272,menu.scrollHeight)||spaceBelow>=spaceAbove;
    const available=Math.max(48,below?spaceBelow:spaceAbove);
    menu.style.maxHeight=Math.min(272,available)+'px';
    menu.style.top=(below?rect.bottom+gap:Math.max(edge,rect.top-gap-Math.min(menu.scrollHeight,available,272)))+'px';
  }
  function schedulePosition(){if(!opened||frame)return;frame=requestAnimationFrame(()=>{frame=0;if(opened)reposition(opened)})}
  function close(control,focus=false){
    if(!control?.open)return;
    control.open=false;control.button.setAttribute('aria-expanded','false');control.button.removeAttribute('aria-activedescendant');
    control.wrapper.classList.remove('open');
    if(control.popover){try{control.menu.hidePopover()}catch{}}
    control.menu.hidden=true;if(opened===control)opened=null;
    if(focus&&control.button.isConnected)control.button.focus({preventScroll:true});
  }
  function highlight(control,index,scroll=true,keyboard=true){
    const items=Array.from(control.menu.children);
    if(!items.length)return;
    index=Math.max(0,Math.min(items.length-1,index));control.active=index;
    // Only keyboard navigation owns the persistent focus highlight. Pointer hover is CSS-only.
    items.forEach((item,i)=>item.classList.toggle('active',keyboard&&i===index));
    const item=items[index];control.button.setAttribute('aria-activedescendant',item.id);
    if(scroll)item.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function sync(control){
    const {select,button,value,menu}=control,option=select.options[select.selectedIndex];
    const name=option?.textContent||'';
    value.textContent=select.id==='siteLanguage'&&option?(option.value==='uk'?'UA':option.value.toUpperCase()):name;
    button.title=select.id==='siteLanguage'?name:'';
    if(control.flag&&option)paintLanguageFlag(control.flag,option.value);
    const label=labelOf(select);button.setAttribute('aria-label',label?label+': '+name:name);
    button.disabled=select.disabled;
    if(control.open){
      for(const [i,child] of Array.from(menu.children).entries()){
        const opt=select.options[i];
        if(!opt)continue;
        paintOption(control,child,opt);
        child.setAttribute('aria-selected',String(opt.selected));
        child.setAttribute('aria-disabled',String(opt.disabled));
      }
    }
    if(select.disabled)close(control);
  }
  function choose(control,index){
    const option=control.select.options[index];
    if(!option||option.disabled)return;
    const changed=control.select.selectedIndex!==index;
    control.select.selectedIndex=index;
    close(control,true);sync(control);
    if(changed){
      control.select.dispatchEvent(new Event('input',{bubbles:true}));
      control.select.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  function open(control,keyboard=false){
    if(control.select.disabled)return;
    if(control.open){close(control,true);return}
    if(opened)close(opened);
    const {select,menu,button}=control;
    menu.replaceChildren();
    Array.from(select.options).forEach((option,index)=>{
      const item=document.createElement('div');item.id=menu.id+'-opt-'+index;item.className='select-list-option';item.setAttribute('role','option');item.setAttribute('aria-selected',String(option.selected));item.setAttribute('aria-disabled',String(option.disabled));paintOption(control,item,option);
      item.addEventListener('pointerdown',event=>event.preventDefault());
      item.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();choose(control,index)});
      menu.append(item);
    });
    control.open=true;opened=control;control.wrapper.classList.add('open');button.setAttribute('aria-expanded','true');menu.hidden=false;
    if(control.popover){try{menu.showPopover()}catch{control.popover=false;menu.removeAttribute('popover')}}
    reposition(control);highlight(control,Math.max(0,select.selectedIndex),true,keyboard);button.focus({preventScroll:true});
  }
  function move(control,delta){
    let index=control.active;
    for(let i=0;i<control.select.options.length;i++){
      index=(index+delta+control.select.options.length)%control.select.options.length;
      if(!control.select.options[index].disabled){highlight(control,index);return}
    }
  }
  let search='',searchAt=0;
  function typeahead(control,key){
    const now=Date.now();if(now-searchAt>700)search='';searchAt=now;search+=key.toLocaleLowerCase();
    const index=Array.from(control.select.options).findIndex(option=>!option.disabled&&option.textContent.trim().toLocaleLowerCase().startsWith(search));
    if(index>=0)highlight(control,index);
  }
  function create(select){
    if(controls.has(select))return;
    const wrapper=document.createElement('span');wrapper.className='select-control';
    const trigger=document.createElement('button');trigger.type='button';trigger.className='button-control button-select-trigger';trigger.setAttribute('role','combobox');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
    let flag=null;if(languageControl(select)&&typeof window.createLanguageFlag==='function'){flag=document.createElement('span');flag.className='icon-select-trigger-flag';trigger.append(flag)}
    const display=document.createElement('span');display.className='text-select-value';trigger.append(display);
    const chevron=document.createElement('span');chevron.className='icon-select-arrow';chevron.setAttribute('aria-hidden','true');trigger.append(chevron);
    const menu=document.createElement('div');menu.id='k-select-list-'+(++serial);menu.className='select-menu';menu.setAttribute('role','listbox');menu.hidden=true;
    const popover=typeof menu.showPopover==='function';if(popover)menu.setAttribute('popover','manual');
    trigger.setAttribute('aria-controls',menu.id);
    select.before(wrapper);wrapper.append(select,trigger,menu);select.classList.add('field-select-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
    const control={select,wrapper,button:trigger,value:display,flag,menu,popover,active:0,open:false};controls.set(select,control);
    trigger.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();open(control,event.detail===0)});
    trigger.addEventListener('keydown',event=>{
      const k=event.key;
      if(k==='Escape'&&control.open){event.preventDefault();event.stopImmediatePropagation();close(control,true);return}
      if(k==='Tab'){close(control);return}
      if(k==='ArrowDown'||k==='ArrowUp'){
        event.preventDefault();if(!control.open)open(control,true);else move(control,k==='ArrowDown'?1:-1);return
      }
      if(control.open&&(k==='Home'||k==='End')){event.preventDefault();highlight(control,k==='Home'?0:select.options.length-1);return}
      if((k==='Enter'||k===' ')&&control.open){event.preventDefault();event.stopPropagation();choose(control,control.active);return}
      if(k.length===1&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&k!==' '){event.preventDefault();if(!control.open)open(control,true);typeahead(control,k)}
    });
    select.addEventListener('change',()=>sync(control));
    select.addEventListener('invalid',event=>{event.preventDefault();if(!control.open)open(control,true);trigger.focus({preventScroll:true})});
    new MutationObserver(()=>sync(control)).observe(select,{subtree:true,childList:true,characterData:true,attributes:true});
    sync(control);
  }
  function synchronize(){for(const control of controls.values())sync(control)}
  function initialize(){document.querySelectorAll(SELECTORS).forEach(create);synchronize()}
  document.addEventListener('pointerdown',event=>{if(opened&&!opened.wrapper.contains(event.target)&&!opened.menu.contains(event.target))close(opened)},true);
  document.addEventListener('change',()=>queueMicrotask(synchronize),true);
  document.addEventListener('reset',event=>{if(opened&&event.target.contains(opened.select))close(opened);setTimeout(synchronize,0)},true);
  document.addEventListener('kubumix:reset-transient',()=>{if(opened)close(opened);synchronize()});
  window.addEventListener('resize',schedulePosition);document.addEventListener('scroll',event=>{if(opened&&!opened.menu.contains(event.target))schedulePosition()},true);
  new MutationObserver(synchronize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
})();
