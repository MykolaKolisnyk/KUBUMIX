// Кожен міп-рівень атласу генеруємо на GPU з одного вихідного шару.
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;
struct Out { @builtin(position) position: vec4f, @location(0) uv: vec2f, }
@vertex fn mipVertex(@builtin(vertex_index) i: u32) -> Out {
  let p = array<vec2f,3>(vec2f(-1.0,-1.0),vec2f(3.0,-1.0),vec2f(-1.0,3.0))[i];
  return Out(vec4f(p,0.0,1.0), p * vec2f(.5,-.5) + vec2f(.5));
}
@fragment fn mipFragment(v: Out) -> @location(0) vec4f {
  let dims=vec2i(textureDimensions(src,0));
  // Для рівних розмірів звичайний лінійний зразок точно усереднює 2x2.
  if(all(dims%vec2i(2)==vec2i(0))){
    return textureSampleLevel(src,srcSampler,v.uv,0.0);
  }
  // Непарні рівні (31 → 15 тощо) мають дробову площу покриття.
  // Не пропускаємо крайні текселі й не зсуваємо авторський візерунок.
  let mipSize=max(dims/vec2i(2),vec2i(1));
  let scale=vec2f(dims)/vec2f(mipSize);
  let lo=floor(v.position.xy)*scale;
  let hi=min(lo+scale,vec2f(dims));
  let start=vec2i(floor(lo));
  var sum=vec4f(0.0);
  for(var y=0;y<3;y+=1){
    for(var x=0;x<3;x+=1){
      let pixel=start+vec2i(x,y);
      let weight=max(vec2f(0.),min(hi,vec2f(pixel)+vec2f(1.))-max(lo,vec2f(pixel)));
      if(weight.x*weight.y>0.0){
        sum+=textureLoad(src,clamp(pixel,vec2i(0),dims-vec2i(1)),0)*weight.x*weight.y;
      }
    }
  }
  return sum/max((hi.x-lo.x)*(hi.y-lo.y),.0001);
}
