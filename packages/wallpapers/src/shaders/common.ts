/**
 * Shared GLSL ES 3.0 prelude. Time loops every 60 s: animate with PH = uTime·2π/60 (and integer multiples of it) so
 * the loop point is seamless.
 */
export const PRELUDE = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
out vec4 outColor;
#define TAU 6.28318530718
#define PH (uTime * TAU / 60.0)

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = .5, s = 0.;
  mat2 r = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = r * p * 2.02 + 17.1; a *= .5; }
  return s;
}
/** A slow loop through noise space: a point that circles once per 60 s. */
vec2 loop2(float r, float k) { return vec2(cos(PH * k), sin(PH * k)) * r; }
float smin(float a, float b, float k) {
  float h = clamp(.5 + .5 * (b - a) / k, 0., 1.);
  return mix(b, a, h) - k * h * (1. - h);
}
/** Thin-film interference colour for a phase t. */
vec3 film(float t) { return .5 + .5 * cos(TAU * (t + vec3(0., .33, .67))); }
/** Uv with the short side in -1..1, so shapes stay round on any screen. */
vec2 uvn() { return (gl_FragCoord.xy * 2. - uRes) / min(uRes.x, uRes.y); }
/** Final output: gentle tone map + blue-noise-ish dither so gradients never band. */
void emit(vec3 c) {
  c = c / (1. + max(c - 1., 0.));
  c += (hash12(gl_FragCoord.xy + fract(uTime) * 91.7) - .5) / 255.;
  outColor = vec4(max(c, 0.), 1.);
}
`;
