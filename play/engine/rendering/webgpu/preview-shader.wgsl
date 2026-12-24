struct Params{
  angle:vec4f,
  scale:vec4f, // Проєкція xy, масштаб глибини, дихання персонажа.
  pan:vec4f,   // Зміщення xy, середина сітки по y, ознака атласу.
  mode:vec4f,  // Профіль освітлення, обрізання знизу, освітленість, фонове світло.
}
@group(0) @binding(0) var<uniform> params:Params;
@group(0) @binding(1) var atlas:texture_2d<f32>;
struct Output{
  @builtin(position) position:vec4f,
  @location(0) color:vec3f,
  @location(1) uv:vec2f,
  @location(2) @interpolate(flat) mat:f32,
  @location(3) @interpolate(flat) facing:f32,
}
fn rotate(v:vec3f)->vec3f{
  let x=v.x*params.angle.x+v.z*params.angle.y;
  let z=-v.x*params.angle.y+v.z*params.angle.x;
  return vec3f(x,v.y*params.angle.z-z*params.angle.w,v.y*params.angle.w+z*params.angle.z);
}
@vertex fn previewVertex(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) color:vec3f,@location(3) uv:vec2f,@location(4) mat:f32)->Output{
  var out:Output;
  let b=smoothstep(.64,1.22,p.y+params.pan.z)*params.scale.w;
  let v=rotate(p+vec3f(0.,b,-b*.38));
  let normal=normalize(rotate(n));
  out.position=vec4f(v.xy*params.scale.xy+params.pan.xy,(1.-v.z*params.scale.z)*.5,1.);
  out.facing=normal.z;
  if(params.mode.x>2.5){
    out.color=color;
  }else if(params.mode.x>1.5){
    let light=.57+.54*max(normal.y,0.)+.34*max(-normal.x,0.)+.24*max(normal.z,0.);
    out.color=color*light;
  }else if(params.mode.x>.5){
    let light=.66+.50*max(normal.y,0.)+.24*max(-normal.x,0.)+.18*max(normal.z,0.);
    out.color=color*light;
  }else{
    let d=max(dot(normal,normalize(vec3f(-.45,.75,1.))),0.);
    let rim=pow(1.-abs(normal.z),2.);
    out.color=color*(.67+.60*d)+vec3f(rim*.045);
  }
  out.uv=uv;
  out.mat=mat;
  return out;
}
@fragment fn previewFragment(input:Output)->@location(0) vec4f{
  if(input.position.y>=params.mode.y || (params.mode.x<2.5 && input.facing<=.0001)){discard;}
  var tex=1.;
  if(params.pan.w>.5 && input.mat>=0. && input.mat<32.){
    var id=i32(floor(input.mat+.5));
    var uv=input.uv;
    let baked=textureDimensions(atlas,0).y>=1280u;
    if(id==30){id=select(16,33,baked);}
    if(id==16 && uv.y<=-.999){
      let q=vec2f(uv.x,-uv.y-1.);
      uv=select(vec2f(1.)-abs((q-floor(q*.5)*2.)-vec2f(1.)),vec2f(q.x,q.y/1.05),baked);
      if(baked){id=32;}
    }
    if(baked){
      if(id==28){id=34;}
      if(id==29){id=35;}
      if(id==17){id=36;}
      if(id==18){id=37;}
    }
    let tile=vec2i(id%4,id/4);
    let pixel=tile*128+vec2i(2)+vec2i(floor(clamp(uv,vec2f(0.),vec2f(1.))*123.+.5));
    let red=textureLoad(atlas,pixel,0).r;
    tex=clamp((red-.65)*select(1.42,1.84,id==12)+.96,.32,1.32);
  }
  return vec4f(clamp(input.color*tex*params.mode.z+vec3f(params.mode.w),vec3f(0.),vec3f(1.)),1.);
}

// Усереднюємо площу пікселя з одноразово дискретизованої текстури високої роздільності в оригінальну іконку або полотно. Дробові масштаби покривають до трьох текселів на вісь. Фільтруємо RGBA з помноженою альфою для прозорих країв.
struct ResolveParams { size:vec4f, }
@group(0) @binding(2) var resolveSource:texture_2d<f32>;
@group(0) @binding(3) var<uniform> resolveParams:ResolveParams;
@vertex fn resolveVertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  let vertices=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.));
  return vec4f(vertices[i],0.,1.);
}
@fragment fn resolveFragment(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let dims=vec2i(textureDimensions(resolveSource,0));
  let scale=vec2f(dims)/resolveParams.size.xy;
  let lo=(pos.xy-vec2f(.5))*scale;
  let hi=(pos.xy+vec2f(.5))*scale;
  let base=vec2i(floor(lo));
  var result=vec4f(0.);
  for(var y=0; y<3; y+=1){
    for(var x=0; x<3; x+=1){
      let pixel=base+vec2i(x,y);
      let weight=max(vec2f(0.),min(hi,vec2f(pixel)+vec2f(1.))-max(lo,vec2f(pixel)));
      if(weight.x*weight.y>0.){
        result+=textureLoad(resolveSource,clamp(pixel,vec2i(0),dims-vec2i(1)),0)*weight.x*weight.y;
      }
    }
  }
  return result/(scale.x*scale.y);
}
