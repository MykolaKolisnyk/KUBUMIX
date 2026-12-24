// Відображення авторських GLB-декорацій карти. Розміщення та мітки цілісності — у metadata.json.
'use strict';
const trimArenaArchitecture=mesh(true);
let trimRev=-1,trimSource=null,trimWorld=null,trimVisible=[],trimEssentialOnly=false;
function mapDecorationCondition(rule,sample){
  const [x,y,z,op,value]=rule,block=sample(x,y,z);
  return op==='solid'?!!block:op==='eq'?block===value:block!==value;
}
function mapDecorationVisible(spec,sample){
  return (spec.require||[]).every(rule=>mapDecorationCondition(rule,sample))&&
    (!spec.any?.length||spec.any.some(rule=>mapDecorationCondition(rule,sample)));
}
function currentMapDecorations(){
  return (typeof studioRangeSession!=='undefined'&&studioRangeSession)?null:mapMetadataCache.get(mapFileNames[mapIndex]);
}
function buildTrim(source,essentialOnly=false){
  // Перевіряємо умови видимості авторських декорацій, а не будуємо всі
  // їхні сітки заново після будь-якої зміни блока на протилежному кінці карти.
  const visible=(source?.decorations||[]).filter(spec=>(!essentialOnly||spec.essential===true)&&mapDecorationVisible(spec,get));
  const changed=trimWorld!==blocks||trimSource!==source||visible.length!==trimVisible.length||
    visible.some((spec,i)=>spec!==trimVisible[i]);
  if(changed){
    trimArenaArchitecture.data.length=0;
    for(const spec of visible)
      emitWorldProp(trimArenaArchitecture,spec.center,spec.size,spec.color,spec.model);
    upload(trimArenaArchitecture);
    trimVisible=visible;
  }
  trimRev=terrainRevision;trimWorld=blocks;trimSource=source;trimEssentialOnly=essentialOnly;
}
const drawArenaArchitecture=draw;
draw=function(m){
  drawArenaArchitecture(m);
  if(m!==terrain)return;
  const source=currentMapDecorations();
  if(!source?.decorations?.length)return;
  // Авторські предмети інтер'єру залишаються на місці навіть на низькій якості.
  const essentialOnly=cfg.quality===0||perfPerformance.level>=2;
  if(essentialOnly&&!source.decorations.some(spec=>spec.essential===true))return;
  if(trimRev!==terrainRevision||trimWorld!==blocks||trimSource!==source||trimEssentialOnly!==essentialOnly)buildTrim(source,essentialOnly);
  if(trimArenaArchitecture.count)drawArenaArchitecture(trimArenaArchitecture);
};
const uploadArenaArchitecture=upload;
upload=function(m){
  if(m===dynamic&&cfg.quality>0&&perfPerformance.level<2){
    for(const spec of currentMapDecorations()?.fountainEffects||[]){
      if(!mapDecorationVisible(spec,get))continue;
      // Анімація готових GLB-фрагментів; жодних нових вершин чи деталей моделі.
      for(let i=0;i<spec.count;i++){
        const angle=i*Math.PI*2/spec.count, f=(matchElapsed*spec.speed+i*spec.phaseStep)%1;
        const radius=spec.radius[0]+spec.radius[1]*f;
        const y=spec.height+Math.sin(f*Math.PI)*spec.arch-spec.fall*f*f;
        const [x0,y0,z0]=spec.origin,[w,h,d]=spec.size;
        // Та сама позиція центра, що й у placeWorldProp.
        emitWorldProp(m,[x0+Math.cos(angle)*radius+w/2,y+y0+h/2,z0+Math.sin(angle)*radius+d/2],
          spec.size,spec.color,spec.model);
      }
    }
  }
  return uploadArenaArchitecture(m);
};

const badgeArenaArchitecture = uiElement('div', 'ui-arenaArchitecture-badgeArenaArchitecture-div');
badgeArenaArchitecture.id = 'brandHUD';
badgeArenaArchitecture.innerHTML =
  '<span class="cubeArenaArchitecture">◆</span> KUBU<span class="ui-arenaArchitecture-span">MIX</span>';
document.querySelector('#hud').prepend(badgeArenaArchitecture);
