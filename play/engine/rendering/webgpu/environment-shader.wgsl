// Небо, воксельні хмари, сніг і мітки поверхні. Формули походять із локальних проходів сцени.
struct EnvironmentScene {
  vp: mat4x4f,
  eyeNight: vec4f,
  fogWinter: vec4f,
  sun: vec4f,
  angles: vec4f,
  lens: vec4f,
  cloudOffset: vec4f,
  viewport: vec4f, // Ширина, висота, фокус у пікселях, граничний розмір сніжинки.
  tint: vec4f,     // Відтінок снігу RGB; прозорість мітки в компоненті w.
}
@group(0) @binding(0) var<uniform> u: EnvironmentScene;
@group(1) @binding(0) var decalTex: texture_2d<f32>;
@group(1) @binding(1) var decalSampler: sampler;
fn envSkyColour(y: f32, night: f32, fog: vec3f) -> vec3f {
  let horizon=mix(vec3f(.74,.86,.95),vec3f(.048,.073,.125),night);
  let zenith=mix(vec3f(.19,.46,.79),vec3f(.010,.018,.048),night);
  return mix(mix(horizon,zenith,smoothstep(-.03,.92,y)),fog,(1.0-smoothstep(0.0,.28,abs(y)))*.40);
}
fn starHash(id: vec3f) -> f32 {
  var p=fract(id*vec3f(.1031,.11369,.13787));
  p=fract(p+vec3f(dot(p,p.yzx+vec3f(3.31))));
  return fract((p.x+p.y)*p.z*7.13);
}
struct SkyOut { @builtin(position) position: vec4f, @location(0) v: vec2f, }
@vertex fn skyVertex(@builtin(vertex_index) i: u32) -> SkyOut {
  let p=array<vec2f,3>(vec2f(-1.0,-1.0),vec2f(3.0,-1.0),vec2f(-1.0,3.0))[i];
  return SkyOut(vec4f(p,.999995,1.0),p);
}
@fragment fn skyFragment(v: SkyOut) -> @location(0) vec4f {
  let night=u.eyeNight.w;let winter=u.fogWinter.w;
  let cr=cos(u.angles.z);let sr=sin(u.angles.z);let cy=cos(u.angles.x);
  let sy=sin(u.angles.x);let cp=cos(u.angles.y);let sp=sin(u.angles.y);
  let right=vec3f(cy,0.0,sy);
  let up=vec3f(-sy*sp,cp,cy*sp);
  let front=vec3f(sy*cp,sp,-cy*cp);
  let ray=normalize(front+right*(v.v.x*u.lens.x*cr-v.v.y*u.lens.y*sr)+up*(v.v.x*u.lens.x*sr+v.v.y*u.lens.y*cr));
  var col=envSkyColour(ray.y,night,u.fogWinter.xyz);
  if(night>.5&&ray.y>.10){
    let axes=abs(ray);
    var uv:vec2f;var face:f32;var dominant:f32;
    if(axes.x>=axes.y&&axes.x>=axes.z){
      dominant=axes.x;uv=ray.yz/dominant;face=select(1.0,0.0,ray.x>0.0);
    }else if(axes.y>=axes.z){
      dominant=axes.y;uv=ray.xz/dominant;face=select(3.0,2.0,ray.y>0.0);
    }else{
      dominant=axes.z;uv=ray.xy/dominant;face=select(5.0,4.0,ray.z>0.0);
    }
    let tile=clamp(floor((uv*.5+vec2f(.5))*64.0),vec2f(0.0),vec2f(63.0));
    let id=vec3f(tile,face);let hash=starHash(id);
    if(hash<.058*dominant*dominant*dominant){
      let bright=starHash(id+vec3f(19.3));
      let jitter=vec2f(fract(bright*17.71),fract(bright*39.37))-vec2f(.5);
      let p=(tile+vec2f(.5)+jitter*.34)/32.0-vec2f(1.0);
      var center:vec3f;
      if(face<1.5){center=vec3f(select(-1.0,1.0,face<.5),p.x,p.y);}
      else if(face<3.5){center=vec3f(p.x,select(-1.0,1.0,face<2.5),p.y);}
      else{center=vec3f(p.x,p.y,select(-1.0,1.0,face<4.5));}
      let angle=length(ray-normalize(center));let radius=mix(.00095,.00185,bright);
      let core=1.0-smoothstep(radius*.4,radius*1.35,angle);
      col+=vec3f(.89,.93,1.0)*core*mix(.35,.88,bright)*smoothstep(.10,.32,ray.y);
    }
  }
  let dir=normalize(u.sun.xyz);let east=normalize(cross(vec3f(0.0,1.0,0.0),dir));let north=cross(dir,east);
  let facing=dot(ray,dir);
  if(facing>0.0){
    let q=vec2f(dot(ray,east),dot(ray,north))/facing;
    let halfSize=mix(mix(.050,.038,winter),.042,night);let r=max(abs(q.x),abs(q.y));
    let m=q/halfSize;let dr=length(m);
    let halo=exp(-dr*dr/mix(5.5,7.0,night));
    let tint=mix(mix(vec3f(1.0,.66,.25),vec3f(.64,.82,1.0),winter),vec3f(.42,.64,1.0),night);
    col+=tint*halo*mix(.22,.20,night);
    let cardinal=min(abs(m.x),abs(m.y));let diagonal=abs(abs(m.x)-abs(m.y))*.70710678;
    let fade=(1.0-smoothstep(1.0,mix(4.5,3.4,night),dr))*smoothstep(.9,1.3,dr);
    let rays=max(1.0-smoothstep(.035,.24,cardinal),.58*(1.0-smoothstep(.035,.20,diagonal)));
    col+=tint*rays*fade*mix(.30,.12,night);
    let square=1.0-smoothstep(halfSize-.0006,halfSize+.0006,r);
    var body=mix(mix(vec3f(1.0,.944,.72),vec3f(.99,.97,.90),winter),vec3f(.80,.87,.98),night);
    if(night>.5){
      var craterShade=.13*step(-.59,m.x)*step(m.x,-.24)*step(.15,m.y)*step(m.y,.51);
      craterShade+=.17*step(.23,m.x)*step(m.x,.60)*step(-.50,m.y)*step(m.y,-.25);
      craterShade+=.10*step(-.12,m.x)*step(m.x,.13)*step(-.12,m.y)*step(m.y,.10);
      craterShade+=.11*step(.36,m.x)*step(m.x,.56)*step(.38,m.y)*step(m.y,.59);
      body*=1.0-craterShade;
    }else{
      let squareEdge=max(abs(m.x),abs(m.y));
      body=mix(mix(vec3f(1.0,.87,.56),vec3f(.80,.91,1.0),winter),vec3f(1.0,.99,.95),1.0-smoothstep(.52,1.0,squareEdge));
    }
    col=mix(col,body,square);
  }
  return vec4f(clamp(col,vec3f(0.0),vec3f(1.0)),1.0);
}
struct CloudOut { @builtin(position) position: vec4f, @location(0) color: vec3f, @location(1) rel: vec3f, }
@vertex fn cloudVertex(@location(0) position: vec3f,@location(1) color: vec3f) -> CloudOut {
  let p=position+u.cloudOffset.xyz;
  let clip=u.vp*vec4f(p,1.0);
  return CloudOut(vec4f(clip.xy,clip.w-.06,clip.w),color,p-u.eyeNight.xyz);
}
@fragment fn cloudFragment(v: CloudOut) -> @location(0) vec4f {
  let dist=length(v.rel);if(dist>460.0){discard;}
  let night=u.eyeNight.w;
  let lit=v.color*mix(vec3f(1.0),vec3f(.19,.26,.40),night);
  return vec4f(mix(lit,envSkyColour(normalize(v.rel).y,night,u.fogWinter.xyz),smoothstep(175.0,460.0,dist)),1.0);
}
// Нативні інстансовані чотирикутники зберігають форму й прозорість сніжинок.
struct SnowOut {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f, @location(1) opacity: f32, @location(2) spin: vec2f,
}
@vertex fn snowVertex(@builtin(vertex_index) i:u32,@location(0) position:vec3f,@location(1) flake:vec3f) -> SnowOut {
  let corners=array<vec2f,6>(vec2f(-1.0,-1.0),vec2f(1.0,-1.0),vec2f(-1.0,1.0),vec2f(-1.0,1.0),vec2f(1.0,-1.0),vec2f(1.0,1.0));
  let q=corners[i];let clip=u.vp*vec4f(position,1.0);
  let size=flake.x*u.viewport.z/max(.1,clip.w);
  let pixels=clamp(size,1.5,u.viewport.w);
  let delta=q*pixels/u.viewport.xy*clip.w;
  let opacity=select(0.0,flake.y*min(1.0,size/.85),clip.w>0.0);
  return SnowOut(vec4f(clip.xy+delta,(clip.z+clip.w)*.5,clip.w),vec2f(q.x,-q.y),opacity,vec2f(cos(flake.z),sin(flake.z)));
}
fn puff(p:vec2f,inner:f32,outer:f32)->f32{return 1.0-smoothstep(inner,outer,length(p));}
@fragment fn snowFragment(v:SnowOut)->@location(0) vec4f {
  let p=vec2f(dot(v.uv,v.spin),dot(v.uv,vec2f(-v.spin.y,v.spin.x)));
  let core=puff(p,.13,.68);
  let lobes=max(puff(p-vec2f(.32,.15),.12,.54),max(puff(p+vec2f(.32,.14),.09,.50),puff(p-vec2f(-.13,.35),.09,.51)));
  let a=max(core,lobes*.84)*puff(p,.58,1.0)*v.opacity;
  if(a<.006){discard;}
  return vec4f(u.tint.xyz,a);
}
struct DecalOut { @builtin(position) position:vec4f, @location(0) uv:vec2f, @location(1) p:vec3f, }
@vertex fn decalVertex(@location(0) p:vec3f,@location(1) uv:vec2f)->DecalOut {
  let clip=u.vp*vec4f(p,1.0);
  return DecalOut(vec4f(clip.xy,(clip.z+clip.w)*.5,clip.w),uv,p);
}
@fragment fn decalFragment(v:DecalOut)->@location(0) vec4f {
  let c=textureSample(decalTex,decalSampler,v.uv);
  if(c.a<.015){discard;}
  let f=u.lens.w*smoothstep(u.lens.z*.35,u.lens.z,length(v.p-u.eyeNight.xyz));
  return vec4f(mix(c.rgb,u.fogWinter.xyz,f),c.a*u.tint.w);
}
