// Screen-space radial motion streaks; the center is copied without filtering.
struct PeripheralMotion {
  strength: f32,
  _pad0: f32,
  _pad1: f32,
  _pad2: f32,
};
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var sceneSampler: sampler;
@group(0) @binding(2) var<uniform> motion: PeripheralMotion;

@vertex fn peripheralVertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = array<vec2f, 3>(vec2f(-1., -1.), vec2f(3., -1.), vec2f(-1., 3.));
  return vec4f(p[i], 0., 1.);
}
@fragment fn peripheralFragment(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let dims = vec2f(textureDimensions(scene));
  let uv = pos.xy / dims;
  let radial = uv - vec2f(.5);
  let amount = clamp(motion.strength, 0., 1.);
  let edge = smoothstep(.44, .98, length(radial * 2.));
  let original = textureLoad(scene, vec2i(pos.xy), 0);
  if (edge <= .001 || amount <= .001) { return original; }
  // Outward flow from the vanishing point, averaged from symmetric positions
  // along the same ray. Five total samples, bounded to ~12px at 1080p.
  let offset = radial * min(.025, 20. / dims.y) * edge * amount;
  let c1 = textureSampleLevel(scene, sceneSampler, uv - offset, 0.);
  let c2 = textureSampleLevel(scene, sceneSampler, uv - offset * .5, 0.);
  let c3 = textureSampleLevel(scene, sceneSampler, uv + offset * .5, 0.);
  let c4 = textureSampleLevel(scene, sceneSampler, uv + offset, 0.);
  return original * .32 + (c1 + c4) * .12 + (c2 + c3) * .22;
}
