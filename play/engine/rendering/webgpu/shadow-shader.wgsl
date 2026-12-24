// Кодуємо глибину тіней із двоканальною точністю.
struct ShadowUniform { light: mat4x4f, }
@group(0) @binding(0) var<uniform> u: ShadowUniform;
@vertex fn shadowVertex(@location(0) p: vec3f) -> @builtin(position) vec4f {
  let clip = u.light * vec4f(p, 1.0);
  return vec4f(clip.xy, (clip.z + clip.w) * .5, clip.w);
}
@fragment fn shadowFragment(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let d = min(.99998, p.z);
  return vec4f(floor(d * 255.0) / 255.0, fract(d * 255.0), 0.0, 1.0);
}
