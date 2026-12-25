// Нативний шейдер світу й персонажів. Глибину простору відсікання перетворюємо з діапазону [-w,+w] у [0,+w] WebGPU.
struct Scene {
  vp: mat4x4f,
  light: mat4x4f,
  eye: vec4f,
  fog: vec4f,
  sun: vec4f, // xyz: напрямок, w: локальна видимість сонця (1 для світу).
  scene: vec4f,   // Зима, ніч, пласкість, світ.
  config: vec4f,  // Якість, час, прозорість, ознака туману.
  range: vec4f,   // Дальність огляду, перебування під водою, тіні, розмір текселя тіней.
  atlas: vec4f,   // Готовність, розмір плитки, кількість контактів, резерв.
  wakes: array<vec4f, 6>,
  contacts: array<vec4f, 8>,
}
@group(0) @binding(0) var<uniform> u: Scene;
@group(1) @binding(0) var surfaces: texture_2d_array<f32>;
@group(1) @binding(1) var surfaceSampler: sampler;
@group(1) @binding(2) var shadowTex: texture_2d<f32>;
@group(1) @binding(3) var modelSampler: sampler;
@group(1) @binding(4) var detailSampler: sampler;
@group(1) @binding(5) var actorShadowTex: texture_2d<f32>;
@group(1) @binding(6) var modelDetailSampler: sampler;

struct VertexOut {
  @builtin(position) position: vec4f,
  @location(0) p: vec3f,
  @location(1) normal: vec3f,
  @location(2) color: vec3f,
  @location(3) material: f32,
  @location(4) localUV: vec3f,
  @location(5) terrainUV: vec3f,
}
fn makeVertex(p: vec3f, n: vec3f, color: vec3f, material: f32, localUV: vec3f, terrainUV: vec3f) -> VertexOut {
  let clip = u.vp * vec4f(p, 1.0);
  return VertexOut(vec4f(clip.xy, (clip.z + clip.w) * 0.5, clip.w), p, n, color, material, localUV, terrainUV);
}
@vertex fn meshVertex(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f) -> VertexOut {
  return makeVertex(p, n, c, 0.0, vec3f(0.0), vec3f(0.0));
}
@vertex fn modelVertex(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(4) uv: vec3f) -> VertexOut {
  return makeVertex(p, n, c, 0.0, uv, vec3f(0.0));
}
@vertex fn terrainVertex(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) matId: f32) -> VertexOut {
  return makeVertex(p, n, c, matId, vec3f(0.0), vec3f(0.0));
}
@vertex fn terrainUVVertex(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) matId: f32, @location(4) uv: vec3f, @location(5) uv2: vec3f) -> VertexOut {
  return makeVertex(p, n, c, matId, uv, uv2);
}
fn flag(value: bool) -> f32 { return select(0.0, 1.0, value); }
fn modulo(x: f32, y: f32) -> f32 { return x - y * floor(x / y); }
fn skyColour(y: f32, night: f32, fog: vec3f) -> vec3f {
  let horizon = mix(vec3f(.74,.86,.95), vec3f(.048,.073,.125), night);
  let zenith = mix(vec3f(.19,.46,.79), vec3f(.010,.018,.048), night);
  let c = mix(horizon, zenith, smoothstep(-.03,.92,y));
  return mix(c,fog,(1.0-smoothstep(0.0,.28,abs(y)))*.40);
}
fn environmentLight(dir: vec3f, rough: f32) -> vec3f {
  let sky = skyColour(dir.y, u.scene.y, u.fog.xyz);
  let ground = mix(vec3f(.22,.24,.21),u.fog.xyz,.25);
  let reflected = mix(ground,sky,smoothstep(-.45,.08,dir.y));
  return mix(reflected,mix(ground,sky,.5),rough*.40);
}
// Нічна атмосфера є властивістю карти, незалежною від дальності та перемикача туману.
fn applyNightAtmosphere(col: vec3f, dist: f32, eye: vec3f) -> vec3f {
  let darkness=u.eye.w*smoothstep(11.0,52.0,dist);
  return mix(col,skyColour(-eye.y,1.0,u.fog.xyz),darkness);
}
fn shadeShadowMap(p: vec3f, n: vec3f, sun: vec3f, terrain: f32) -> f32 {
  if (u.range.z < .5) { return 1.0; }
  let dims=vec2i(textureDimensions(shadowTex,0));
  // На більшій роздільності зменшуємо зміщення глибини й нормалі.
  // Кількість зразків і текстури тіней залишаються незмінними.
  let precisionScale=clamp(sqrt(1024.0/f32(max(dims.x,1))),.5,1.0);
  let q = (u.light * vec4f(p+n*(.018*precisionScale),1.0)).xyz*.5+vec3f(.5);
  if (q.x<.01 || q.x>.99 || q.y<.01 || q.y>.99 || q.z<0.0 || q.z>1.0) { return 1.0; }
  // Порівнюємо глибину в фактичних центрах текселів тіней, не у фрагменті екрана. Інакше похила поверхня затінює сама себе на низькій роздільності. Ортографічні рядки матриці світла ортогональні; обернені квадрати їх довжин переводять нормаль площини у світлові координати.
  let rx=vec3f(u.light[0].x,u.light[1].x,u.light[2].x);
  let ry=vec3f(u.light[0].y,u.light[1].y,u.light[2].y);
  let rz=vec3f(u.light[0].z,u.light[1].z,u.light[2].z);
  let plane=vec3f(dot(n,rx)/max(dot(rx,rx),1e-8),
                  dot(n,ry)/max(dot(ry,ry),1e-8),
                  dot(n,rz)/max(dot(rz,rz),1e-8));
  let denom=select(-max(abs(plane.z),.001),max(abs(plane.z),.001),plane.z>=0.);
  let slope=clamp(-plane.xy/denom,vec2f(-12.),vec2f(12.));
  // Зберігаємо зміщення у світових одиницях, навіть коли атлас охоплює велику карту.
  let bias=(mix(.00115,.00020,step(.5,terrain))+.00065*(1.0-max(0.0,dot(n,sun))))*precisionScale*min(1.0,54.0*length(rz));
  // Плавні ваги PCF між центрами текселів: при переході через межу
  // крайній тексель має нульову вагу, тому фільтр не стрибає сходинкою.
  let position=vec2f(q.x,1.0-q.y)*vec2f(dims)-vec2f(.5);
  let base=vec2i(floor(position+vec2f(.5)));
  let fraction=position-vec2f(base);
  var light=0.0;
  var weightSum=0.0;
  for(var y=-1; y<=1; y+=1) {
    for(var x=-1; x<=1; x+=1) {
      let delta=vec2i(x,y);
      let pixel=clamp(base+delta,vec2i(0),dims-vec2i(1));
      let uv=(vec2f(pixel)+vec2f(.5))/vec2f(dims);
      let center=vec2f(uv.x,1.0-uv.y);
      let receiver=q.z+dot(slope,center-q.xy);
      let terrainDepth=textureLoad(shadowTex,pixel,0).rg;
      var d=terrainDepth.r+terrainDepth.g/255.0;
      // Карта рухомих акторів потрібна поверхні світу, але не для самозатінення моделі.
      if(terrain>.5){
        let actorDepth=textureLoad(actorShadowTex,pixel,0).rg;
        d=min(d,actorDepth.r+actorDepth.g/255.0);
      }
      let weights=max(vec2f(0.0),vec2f(1.5)-abs(fraction-vec2f(delta)));
      let weight=weights.x*weights.y;
      light+=step(receiver-bias,d)*weight;
      weightSum+=weight;
    }
  }
  // Починаємо змішування з нульової ваги саме на межі раннього виходу.
  let sideways=smoothstep(.01,.055,min(min(q.x,1.0-q.x),min(q.y,1.0-q.y)));
  // Біля ближньої та дальньої світлових площин також плавно гасимо тінь.
  // Це усуває різку межу на високих спорудах і в глибоких ямах.
  let depthEdge=smoothstep(0.0,.035,min(q.z,1.0-q.z));
  let edge=sideways*depthEdge;
  return mix(1.0,light/max(weightSum,.001),edge);
}
fn surfaceMaterial(id: f32, uv: vec2f, dx: vec2f, dy: vec2f, terrain: f32) -> vec3f {
  let halfTexel=.5/max(u.atlas.y,1.0);
  let coord=select(clamp(uv,vec2f(halfTexel),vec2f(1.0-halfTexel)),uv,terrain>.5);
  let mipScale=select(.82,1.0,terrain>.5);
  let layer=i32(clamp(floor(id+.5),0.0,31.0+u.atlas.w));
  let gx=dx*mipScale;let gy=dy*mipScale;
  // Поблизу зберігаємо авторські пікселі, вдалині фільтруємо похилі поверхні.
  let footprint=max(length(gx),length(gy))*u.atlas.y;
  if(terrain>.5){
    if(u.config.x>=1.0 && footprint>1.0){
      let detail=textureSampleGrad(surfaces,detailSampler,coord,layer,gx,gy).rgb;
      if(footprint>=1.5){return detail;}
      let base=textureSampleGrad(surfaces,surfaceSampler,coord,layer,gx,gy).rgb;
      return mix(base,detail,smoothstep(1.0,1.5,footprint));
    }
    return textureSampleGrad(surfaces,surfaceSampler,coord,layer,gx,gy).rgb;
  }
  // Авторські UV моделі не повторюються за краєм. Висока якість
  // фільтрує лише зменшені текстури; зблизька піксельний стиль зберігається.
  if(u.config.x>=1.0 && footprint>1.0){
    let detail=textureSampleGrad(surfaces,modelDetailSampler,coord,layer,gx,gy).rgb;
    if(footprint>=1.5){return detail;}
    let base=textureSampleGrad(surfaces,modelSampler,coord,layer,gx,gy).rgb;
    return mix(base,detail,smoothstep(1.0,1.5,footprint));
  }
  return textureSampleGrad(surfaces,modelSampler,coord,layer,gx,gy).rgb;
}
// На ультра не прибираємо контраст текстури за відстанню; міпмапи й туман залишаються окремими.
fn terrainTextureWeight(terrain: f32, quality: f32, dist: f32) -> f32 {
  let high=step(.99,quality);
  let ultra=step(1.5,quality);
  var fade=mix(.58,.42,step(.5,quality));
  fade=mix(fade,.15,high);
  fade=mix(fade,0.0,ultra);
  return 1.0-terrain*smoothstep(mix(28.0,48.0,high),mix(80.0,112.0,high),dist)*fade;
}
@fragment fn worldFragment(v: VertexOut) -> @location(0) vec4f {
  let winter=u.scene.x; let night=u.scene.y; let flatness=u.scene.z;
  let quality=u.config.x; let time=u.config.y; let opacitySetting=u.config.z;
  let underwater=u.range.y; let fogEnabled=u.config.w; let viewDistance=u.range.x;
  let n=normalize(v.normal); let sun=normalize(u.sun.xyz); let eye=normalize(u.eye.xyz-v.p);
  let ultra=step(1.5,quality); let day=1.0-night;
  var id=floor(v.material+.5);
  let worldUV=select(vec2f(select(v.p.x,v.p.z,abs(n.x)>.9),v.p.y),v.p.xz,abs(n.y)>.9);
  var uv=worldUV;
  let staticTerrain=step(.5,u.scene.w);
  let localMat=step(.5,v.localUV.z)*(1.0-staticTerrain);
  let customTerrain=staticTerrain*step(32.0,id);
  if(customTerrain>.5){
    id=modulo(id,32.0);
    let cell=vec3f(fract(worldUV),1.0);
    uv=vec2f(dot(v.localUV,cell),dot(v.terrainUV,cell));
  }
  let fallingMat=localMat*step(32.5,v.localUV.z);
  // Падаючі вокселі лишаються рельєфом: той самий матеріал, світло і самозатінення.
  let terrain=max(staticTerrain,fallingMat);
  let actorMat=localMat*(1.0-fallingMat);
  var sleeve=0.0; var fabricUV=vec2f(0.0);
  if(localMat>.5){
    id=floor(v.localUV.z+.5)-1.0-32.0*fallingMat;
    uv=v.localUV.xy;
    if(actorMat>.5 && abs(id-16.0)<.2 && uv.y<=-.999){
      sleeve=1.0;fabricUV=vec2f(uv.x,-uv.y-1.0);
      uv=vec2f(1.0-abs(modulo(uv.x,2.0)-1.0),abs(modulo(-uv.y-1.0,2.0)-1.0));
    }
  }
  let mipUV=select(uv,vec2f(dot(v.localUV.xy,worldUV),dot(v.terrainUV.xy,worldUV)),customTerrain>.5);
  let dx=dpdx(mipUV);let dy=dpdy(mipUV);
  let sleeveCoord=vec2f(fabricUV.x,fabricUV.y/1.05);
  let sleeveDx=dpdx(sleeveCoord);let sleeveDy=dpdy(sleeveCoord);
  let dist=length(v.p-u.eye.xyz);
  var surf=vec3f(.77,.65,.70);
  let water=terrain*flag(opacitySetting<.99 && abs(id-15.0)<.2);
  let texOn=u.atlas.x*max(terrain,localMat)*(1.0-water);
  let glove=actorMat*flag(abs(id-30.0)<.2);
  if(texOn>.5){surf=surfaceMaterial(select(id,16.0,glove>.5),uv,dx,dy,terrain);}
  // Оригінальні тканини, рукавички, форма й метал від першої особи.
  if(terrain<.5){
    if(actorMat>.5&&u.atlas.w>=6.0&&texOn>.5){
      // Усі візерунки поверхонь читаємо з авторських GLB-текстур.
      // Рушій обчислює освітлення, фільтрацію і плавність на відстані.
      if(sleeve>.5){
        surf=surfaceMaterial(32.0,sleeveCoord,sleeveDx,sleeveDy,0.0);
      }else if(glove>.5){
        surf=surfaceMaterial(33.0,uv,dx,dy,0.0);
      }else if(abs(id-28.0)<.2){
        surf=surfaceMaterial(34.0,uv,dx,dy,0.0);
        let footprint=smoothstep(.024,.085,max(length(dx),length(dy)));
        surf.r=mix(surf.r,.70,max(footprint,smoothstep(10.0,28.0,dist)));
        surf.r=mix(surf.r,.72,smoothstep(15.0,36.0,dist));
      }else if(abs(id-29.0)<.2){
        surf=surfaceMaterial(35.0,uv,dx,dy,0.0);
      }else if(abs(id-17.0)<.2||abs(id-18.0)<.2){
        let layer=select(36.0,37.0,abs(id-18.0)<.2);
        let worn=surfaceMaterial(layer,uv,dx,dy,0.0);
        surf=mix(worn,surf,smoothstep(6.0,22.0,dist));
      }
    }
    // Якщо бібліотека матеріалів актора недоступна, залишаємо запечений
    // базовий атлас або колір моделі. Шейдер не вигадує фактуру з формул.
    var vis=1.0;
    // Непрозорі декорації без UV теж мають отримувати тінь від будівель.
    // Пласкі ефекти й перша особа вимикають цей прохід окремо.
    if(flatness<=.01&&(localMat>.5||(opacitySetting>=.99&&v.color.r<=2.0))){vis=shadeShadowMap(v.p,n,sun,terrain);}
    // Локальне світло рук плавно зникає під дахом або деревом.
    // Воно не створює самозатінення і не змінює карту тіней світу.
    let localSun=clamp(u.sun.w,0.0,1.0);
    vis*=localSun;
    let direct=max(0.0,dot(n,sun))*mix(.31,1.0,vis);let sky=.5+.5*n.y;
    let ambient=mix(vec3f(.49,.49,.48),vec3f(.48,.53,.60),winter);
    let sunlight=mix(vec3f(.77,.75,.66),vec3f(.81,.78,.70),winter);
    let bounce=ambient+mix(vec3f(.14,.19,.24),vec3f(.20,.23,.27),winter)*sky;
    let lit=bounce*mix(.84,1.0,localSun)+sunlight*direct;
    var col=v.color*lit;
    let teamPanel=terrain*flag(abs(id-12.0)<.2);
    var materialContrast=mix(1.13,1.82,max(terrain,localMat*flag(abs(id-12.0)<.2)));
    materialContrast=mix(materialContrast,2.55,teamPanel);
    let fabricDetail=actorMat*max(flag(abs(id-16.0)<.2),flag(abs(id-28.0)<.2));
    let hardDetail=actorMat*max(flag(abs(id-17.0)<.2),flag(abs(id-18.0)<.2));
    let detailContrast=.52*fabricDetail+.40*hardDetail+.45*glove;
    let tex=clamp((surf.r-.65)*materialContrast+.96+(surf.r-.70)*detailContrast,.28,1.32);
    col*=mix(1.0,.83,teamPanel*texOn);
    let texFade=terrainTextureWeight(terrain,quality,dist);
    col*=mix(1.0,tex,texOn*(.74+.26*min(quality,1.0))*texFade);
    if(actorMat>.5&&abs(id-31.0)<.2&&texOn>.5){col=surf*lit;}
    let rough=mix(.82,surf.b,texOn);
    let gloss=pow(max(0.0,dot(reflect(-sun,n),eye)),mix(66.0,9.0,rough));
    var fres=pow(1.0-max(0.0,dot(n,eye)),3.0);
    if(water>.5){fres=pow(1.0-abs(dot(n,eye)),3.0);}
    let metal=actorMat*flag(abs(id-17.0)<.2)+terrain*flag(abs(id-4.0)<.2||abs(id-14.0)<.2);
    let glass=actorMat*flag(abs(id-24.0)<.2);
    col+=vec3f(.96,.94,.88)*gloss*(.025+.21*metal+.055*ultra)*(1.0-rough)*day*vis;
    col+=v.color*fres*(.035+.035*ultra);
    if(ultra>.5&&metal>.5){col+=vec3f(.22,.29,.36)*fres*(1.0-rough)*.28;}
    if(glass>.5){col+=vec3f(.14,.26,.34)*fres*.42+vec3f(.68,.87,1.0)*gloss*.21*day*vis;}
    if(day<.5){col*=mix(vec3f(.38,.46,.62),vec3f(.41,.49,.66),winter);}
    if(ultra>.5){col=col*(vec3f(1.12)-.12*col);col+=vec3f(.018,.025,.037)*(1.0-direct)*day;}
    col=mix(col,(v.color*.94+vec3f(.035))*mix(1.0,tex,texOn*.85),flatness);
    if(v.color.r>2.0){col=vec3f(clamp(v.color.r-2.0,0.0,1.0),v.color.g,v.color.b);}
    col=clamp(col,vec3f(0.0),vec3f(1.0));
    let fog=fogEnabled*day*smoothstep(viewDistance*.35,viewDistance,dist)*(1.0-step(.01,flatness));
    let opacity=select(opacitySetting,select(mix(opacitySetting,.74,fres),.23,underwater>.5),water>.5);
    let outCol=mix(mix(col,u.fog.xyz,fog),vec3f(.32,.57,.69),underwater*.18);
    return vec4f(applyNightAtmosphere(outCol,dist,eye),opacity);
  }
  // Світ, вода та контактні тіні.
  var nn=n;
  if(ultra>.5&&texOn>.5&&terrain>.5&&dist<38.0){
    var du=surfaceMaterial(id,uv+vec2f(.008,0.0),dx,dy,terrain).g-surf.g;
    var dv=surfaceMaterial(id,uv+vec2f(0.0,.008),dx,dy,terrain).g-surf.g;
    let tu=select(select(vec3f(1.0,0.0,0.0),vec3f(0.0,0.0,1.0),abs(n.x)>.9),vec3f(1.0,0.0,0.0),abs(n.y)>.9);
    let tv=select(vec3f(0.0,1.0,0.0),vec3f(0.0,0.0,1.0),abs(n.y)>.9);
    let relief=(1.0-smoothstep(12.0,38.0,dist))*mix(1.35,.55,max(step(4.5,id)*step(id,11.5),step(25.5,id)));
    if(customTerrain>.5){let slope=du*v.localUV.xy+dv*v.terrainUV.xy;du=slope.x;dv=slope.y;}
    nn=normalize(n-(tu*du+tv*dv)*relief);
  }
  if(water>.5&&n.y>.9){
    let w1=sin(v.p.x*3.8+v.p.z*2.1+time*1.5);let w2=cos(v.p.z*5.2-v.p.x*1.7-time*1.1);
    nn=normalize(n+vec3f(w1*.10,0.0,w2*.085));
  }
  var vis=1.0;
  if(flatness<=.01&&max(terrain,localMat)>=.5){vis=shadeShadowMap(v.p,n,sun,terrain);}
  let direct=max(0.0,dot(nn,sun))*mix(.31,1.0,vis);let sky=.5+.5*n.y;
  let ambient=mix(vec3f(.46,.47,.48),vec3f(.49,.53,.60),winter);
  let sunlight=mix(vec3f(.79,.75,.66),vec3f(.81,.80,.76),winter);
  let skyBounce=mix(vec3f(.15,.20,.26),vec3f(.20,.24,.29),winter);
  let groundBounce=mix(vec3f(.075,.072,.060),vec3f(.085,.095,.11),winter);
  let lit=ambient+sunlight*direct+mix(groundBounce,skyBounce,sky);
  var col=v.color*lit;
  col*=mix(1.0,.94+.08*sky,actorMat*ultra);
  let teamPanel=terrain*flag(abs(id-12.0)<.2);
  var materialContrast=mix(1.13,1.82,max(terrain,localMat*flag(abs(id-12.0)<.2)));
  materialContrast=mix(materialContrast,2.55,teamPanel);
  let tex=clamp((surf.r-.65)*materialContrast+.96,.28,1.32);
  col*=mix(1.0,.83,teamPanel*texOn);
  let texFade=terrainTextureWeight(terrain,quality,dist);
  col*=mix(1.0,tex,texOn*(.74+.26*min(quality,1.0))*texFade);
  let rough=mix(.82,surf.b,texOn);
  let gloss=pow(max(0.0,dot(reflect(-sun,nn),eye)),mix(84.0,10.0,rough));
  let fres=pow(1.0-clamp(abs(dot(n,eye)),0.0,1.0),5.0);
  let metal=actorMat*flag(abs(id-17.0)<.2)+terrain*flag(abs(id-4.0)<.2||abs(id-14.0)<.2);
  let glass=actorMat*flag(abs(id-24.0)<.2);
  col+=vec3f(.96,.94,.88)*gloss*(.028+.22*metal+.05*ultra)*(1.0-rough)*day*vis;
  col+=v.color*fres*(.025+.03*ultra);
  if(quality>=1.0&&(metal>.5||glass>.5||water>.5)){
    let env=environmentLight(reflect(-eye,nn),rough);
    if(metal>.5){col=mix(col,env*mix(vec3f(.72),v.color,.24),(.08+.32*fres)*(1.0-rough));}
    if(glass>.5){col=mix(col,env,.10+.38*fres);}
  }
  if(glass>.5){col+=vec3f(.68,.87,1.0)*gloss*.18*day*vis;}
  if(water>.5){
    let ripple=sin(v.p.x*5.8+time*1.6+sin(v.p.z*2.4))*sin(v.p.z*6.7-time*1.1);
    let waterFres=.035+.83*pow(1.0-clamp(abs(dot(nn,eye)),0.0,1.0),5.0);
    let waterTint=mix(vec3f(.12,.32,.40),col,.32);
    let reflection=environmentLight(reflect(-eye,nn),.18);
    col=mix(waterTint,reflection,mix(.06,waterFres,step(1.0,quality)));
    col+=vec3f(day*(.014*ripple+.22*pow(max(0.0,dot(reflect(-sun,nn),eye)),56.0)*vis));
    if(abs(n.y)>.9){
      var wake=0.0;
      for(var j=0;j<6;j+=1){
        let w=u.wakes[j];let age=w.z;
        if(age<0.0||age>2.2||abs(v.p.y-w.w)>.15){continue;}
        let d=length(v.p.xz-w.xy);let radius=.12+age*1.65;let q=(d-radius)/.15;
        let band=exp(-q*q);let ring=band*(.5+.5*cos((d-radius)*21.0));
        wake+=ring*(1.0-age/2.2);
      }
      col+=vec3f(.27,.39,.43)*min(wake,1.0)*.60;
    }
  }
  if(day<.5){col*=mix(vec3f(.38,.46,.62),vec3f(.41,.49,.66),winter);}
  if(ultra>.5){col=col*(vec3f(1.12)-.12*col);col+=vec3f(.018,.025,.037)*(1.0-direct)*day;}
  col=mix(col,(v.color*.94+vec3f(.035))*mix(1.0,tex,texOn*.85),flatness);
  if(terrain<.5&&v.color.r>2.0){col=vec3f(clamp(v.color.r-2.0,0.0,1.0),v.color.g,v.color.b);}
  col=clamp(col,vec3f(0.0),vec3f(1.0));
  var fog=fogEnabled*day*smoothstep(viewDistance*.35,viewDistance,dist)*(1.0-step(.01,flatness));
  let opacity=select(opacitySetting,select(mix(opacitySetting,.74,fres),.23,underwater>.5),water>.5);
  let scatter=pow(max(0.0,dot(-eye,sun)),5.0)*day*step(1.0,quality);
  let lowAir=1.0-smoothstep(-.10,.26,-eye.y);
  let haze=mix(u.fog.xyz,vec3f(1.0,.86,.67),scatter*.13);
  fog=clamp(fog+fog*(1.0-fog)*lowAir*.10*step(1.0,quality),0.0,1.0);
  let outCol=mix(mix(col,haze,fog),vec3f(.32,.57,.69),underwater*.18);
  return vec4f(applyNightAtmosphere(outCol,dist,eye),opacity);
}
