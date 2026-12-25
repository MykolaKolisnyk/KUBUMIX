'use strict';
 
(() => {
  const validImage=value=>typeof value==='string'&&value.length<=160000&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
  const clanEmblems=new Set(['wolf','eagle','bear','fox','skull','lightning','mountain','fortress','dragon','eye','helmet','shovels']);
  window.createKUBUMIXAccountHeader=({translate:t,assetBase='assets/'})=>{
    const $=id=>document.getElementById(id);
    const wrapper=$('accountProfile'),chip=$('accountChip'),menu=$('accountMenu'),avatars=[$('headerAvatar'),$('menuAvatar')],emblems=[$('clanEmblem'),$('menuClanEmblem')],actions=$('accountActions');
    const defaultAvatar=assetBase+'kubumix-mark.webp';
    const browserSession=window.KUBUMIXBrowserSession;
    const cacheLifetime=15*60*1000;
    let current=null,sequence=0,pending=Promise.resolve();
    function setMenu(open,focus=false){
      open=!!open&&!wrapper.hidden;
      menu.hidden=!open;chip.setAttribute('aria-expanded',String(open));
      if(!open&&focus&&!wrapper.hidden)chip.focus({preventScroll:true});
    }
    const close=()=>setMenu(false);
    chip.addEventListener('click',()=>setMenu(menu.hidden));
    document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!wrapper.contains(e.target))close()},true);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();setMenu(false,true)}},true);
    wrapper.addEventListener('focusout',e=>{if(!menu.hidden&&e.relatedTarget&&!wrapper.contains(e.relatedTarget))close()});
    document.addEventListener('kubumix:reset-transient',close);
    for(const avatar of avatars)avatar.addEventListener('error',()=>{if(avatar.getAttribute('src')!==defaultAvatar)avatar.src=defaultAvatar});
    const clanFallback=assetBase+'clans/wolf.webp';
    for(const emblem of emblems)emblem.addEventListener('error',()=>{if(!emblem.hidden&&emblem.getAttribute('src')!==clanFallback)emblem.src=clanFallback});
    function repaint(){
      if(!current)return;
      const clan=current.clan;
      const clanText=clan ? clan.name : current.clanStatus==='error'?t('clanUnavailable'):t('noClan');
      $('headerNickname').textContent=current.nickname;
      $('clanName').textContent=clanText;
      $('clanName').title=clanText;
      $('menuNickname').textContent=current.nickname+' ['+(current.level??'—')+']';
      $('menuClan').textContent=clanText;
      $('profileId').textContent='ID: '+current.id;
      chip.setAttribute('aria-label',t('myProfile')+': '+current.nickname+', '+clanText);
      chip.title=current.nickname+' · '+clanText;
      const src=validImage(current.avatar)?current.avatar:defaultAvatar;
      for(const avatar of avatars)if(avatar.getAttribute('src')!==src)avatar.src=src;
      for(const emblem of emblems){
        emblem.hidden=!clan;
        if(clan){const path=clanEmblems.has(clan.emblem)?assetBase+'clans/'+clan.emblem+'.webp':validImage(clan.emblem)?clan.emblem:clanFallback;if(emblem.getAttribute('src')!==path)emblem.src=path;}
        else emblem.removeAttribute('src');
      }
    }
    function hide(){
      ++sequence;current=null;close();wrapper.hidden=true;actions.hidden=false;
      for(const id of ['headerNickname','clanName','profileId','menuNickname','menuClan'])$(id).textContent='';
      for(const avatar of avatars)if(avatar.getAttribute('src')!==defaultAvatar)avatar.src=defaultAvatar;
      for(const emblem of emblems){emblem.hidden=true;emblem.removeAttribute('src')}
    }
    function validSnapshot(p){
      return p&&typeof p.id==='string'&&/^\d+$/.test(p.id)&&typeof p.nickname==='string'&&p.nickname.length<=80&&(p.avatar===''||validImage(p.avatar))&&p.clanStatus==='ready'&&(!p.clan||typeof p.clan.name==='string');
    }
    function restore(session){
      const cached=browserSession.readProfile(session);
      if(!cached||!validSnapshot(cached.data))return false;
      const fresh=Date.now()-cached.at<=cacheLifetime&&Date.now()>=cached.at;
      ++sequence;current=cached.data;actions.hidden=true;wrapper.hidden=false;repaint();return fresh;
    }
    function normalizeClan(c){
      return c?{name:String(c.name||'')+(c.tag?' ('+c.tag+')':'')+' ['+(Number.isSafeInteger(Number(c.level))&&Number(c.level)>0?Number(c.level):'—')+']',level:c.level,emblem:c.emblem}:null;
    }
    function show(value,session,fetchClan){
      const p=value?.profile,save=value?.save||{};
      if(!p||!Number.isSafeInteger(Number(p.playerId))||Number(p.playerId)<1)return false;
      const id=String(p.playerId),same=current?.id===id,request=++sequence;
      const image=save.avatar||p.avatarUrl||'';
      current={id,nickname:typeof save.nickname==='string'&&save.nickname.trim()?save.nickname:typeof p.nickname==='string'&&p.nickname.trim()?p.nickname:'PLAYER_'+id,avatar:validImage(image)?image:'',level:Number.isSafeInteger(Number(p.level))&&Number(p.level)>0?Number(p.level):null,clan:same?current.clan:null,clanStatus:same?current.clanStatus:'pending'};
      function applyClan(c){
        if(request!==sequence||current?.id!==id)return;
        current.clan=normalizeClan(c);current.clanStatus='ready';actions.hidden=true;wrapper.hidden=false;repaint();
        browserSession.saveProfile(session,current);
      }
      if(Object.hasOwn(value,'clan')){applyClan(value.clan);pending=Promise.resolve();return true}
       
      pending=Promise.resolve().then(()=>fetchClan(session)).then(data=>{
        if(request!==sequence||current?.id!==id)return;
        if(Number.isSafeInteger(Number(data?.playerLevel))&&Number(data.playerLevel)>0)current.level=Number(data.playerLevel);
        applyClan(data?.clan);
      }).catch(()=>{if(request===sequence&&current?.id===id){current.clanStatus='error';actions.hidden=true;wrapper.hidden=false;repaint()}});
      return true;
    }
    return Object.freeze({show,restore,hide,repaint,close,ready:()=>pending});
  };
})();
