// Окремі штатні корпуси і сітки оптики для снайперських гвинтівок.
// Координати є локальними одиницями ігрових моделей, без фізичних калібрувань.
'use strict';
// Профіль кожної оптики зберігається поряд із моделлю відповідної зброї.
function sniperSightName(type, optic) {
  const profile = (type === String(type).toUpperCase() ? getWeaponDefinition(type)?.sniperOptic : undefined);
  return profile && (optic === 'scope4' || optic === 'scope6') ? profile[0] + (optic === 'scope6' ? ' LR 6×' : ' 4×') : null;
}
// Готові декоративні моделі з optics.glb. Вибір типу, перенесення
// до мітки ігрової моделі та перемикання зовнішнього вигляду — не генерація сітки.
const sniperSightAssets = new Map();
function installSniperSightAsset(key, anchor, parts){
  if(sniperSightAssets.has(key)||!Array.isArray(anchor)||anchor.length!==2||
     !anchor.every(Number.isFinite)||!parts.length)
    throw Error('Invalid visual optic asset: '+key);
  sniperSightAssets.set(key,{anchor,parts});
}
function sniperSightMesh(type,optic,mesh,finish=0){
  if(type!==String(type).toUpperCase()||!getWeaponDefinition(type)?.sniperOptic||!['scope4','scope6'].includes(optic))return mesh;
  const tagged=mesh.filter(g=>g.sightSprintEffect&&Number.isFinite(g.lineSprintEffect));
  if(!tagged.length)return mesh;
  const asset=sniperSightAssets.get(type+'/'+optic);
  if(!asset)throw Error('Visual optic asset not loaded: '+type+'/'+optic);
  const line=tagged[0].lineSprintEffect;
  const center=(Math.min(...tagged.map(g=>g.x))+Math.max(...tagged.map(g=>g.x+g.w)))/2;
  const dx=center-asset.anchor[0],dy=line-asset.anchor[1];
  const paint=finish>0?skins[finish]?.c:null;
  const cosmeticColor=part=>{
    // Колір зовнішнього корпуса успадковує вибраний камуфляж.
    // Стандартні авторські матеріали і темні скляні грані не змінюємо.
    if(!paint||!part.opticFinishRole)return part.c;
    const weight=part.opticFinishRole==='body'?1:part.opticFinishRole==='frame'?.76:.58;
    return paint.map((v,j)=>Math.max(.02,Math.min(1,v*weight+part.c[j]*(1-weight)*.5)));
  };
  return mesh.filter(g=>!g.sightSprintEffect).concat(asset.parts.map(part=>({
    ...part,x:part.x+dx,y:part.y+dy,lineSprintEffect:line,c:cosmeticColor(part)
  })));
}
// Кожен зоровий візерунок створено окремо навколо спільної центральної точки.
const sniperSightPatterns = Object.freeze({
  duplex: ['M0 50H28 M72 50H100 M50 0V28 M50 72V100','M28 50H48 M52 50H72 M50 28V48 M50 52V72','M40 49V51 M60 49V51 M49 40H51 M49 60H51'],
  ring: ['M0 50H32 M68 50H100 M50 0V32 M50 68V100','M32 50H43 M57 50H68 M50 32V43 M50 57V68','M45 50A5 5 0 1 0 55 50A5 5 0 1 0 45 50'],
  ladder: ['M0 50H23 M77 50H100 M50 0V25 M50 78V100','M23 50H48 M52 50H77 M50 25V78','M36 47V53 M43 48V52 M57 48V52 M64 47V53 M47 57H53 M45 63H55 M43 69H57 M41 75H59'],
  fine: ['M0 50H16 M84 50H100 M50 0V16 M50 84V100','M16 50H49 M51 50H84 M50 16V49 M50 51V84','M29 49V51 M71 49V51 M49 29H51 M49 71H51'],
  three: ['M0 50H30 M70 50H100 M50 72V100','M30 50H48 M52 50H70 M50 52V72','M39 49V51 M61 49V51 M47 61H53'],
  tree: ['M0 50H25 M75 50H100 M50 0V23','M25 50H48 M52 50H75 M50 23V77','M45 56H55 M42 63H58 M38 70H62 M41 68V72 M59 68V72 M45 61V65 M55 61V65 M33 49V51 M67 49V51'],
  bracket: ['M0 50H22 M78 50H100 M50 0V22 M50 78V100','M22 50H45 M55 50H78 M50 22V45 M50 55V78','M43 46V54 M57 46V54 M46 43H54 M46 57H54'],
  diamond: ['M0 50H30 M70 50H100 M50 0V30 M50 70V100','M30 50H45 M55 50H70 M50 30V45 M50 55V70','M45 50L50 45L55 50L50 55Z M37 49V51 M63 49V51']
});
function sniperSightReticle(type, optic) {
  const p = (type === String(type).toUpperCase() ? getWeaponDefinition(type)?.sniperOptic : undefined);
  if (!p || !['scope4','scope6'].includes(optic)) return null;
  const [posts, cross, detail] = sniperSightPatterns[p[7]];
  const high = optic === 'scope6';
  const marks = high ? '<path stroke-width=".14" d="M31 48.8V51.2 M69 48.8V51.2 M48.8 31H51.2 M48.8 69H51.2"/><circle cx="50" cy="50" r="2.5" stroke-width=".13"/>' : '';
  return '<g fill="none" stroke="#090e10"><path stroke-width="'+(high?'.82':'1.15')+'" d="'+posts+'"/><path stroke-width=".19" d="'+cross+'"/><path stroke-width=".22" d="'+detail+'"/>'+marks+'</g><circle cx="50" cy="50" r=".30" fill="#101417" stroke="#e4e6db" stroke-width=".11"/>';
}
