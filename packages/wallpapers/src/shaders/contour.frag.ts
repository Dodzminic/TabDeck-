import { PRELUDE } from './common';
/** Contour: glowing contour lines of a slowly breathing landscape, drawn in light on black. */
export default PRELUDE + /* glsl */ `
float height(vec2 p) {
  float h = vnoise(p * .55 + loop2(.22, 1.)) * .9 + vnoise(p * 1.1 - loop2(.18, 1.) + 7.) * .3;
  return h + .25 * sin(p.x * .9 + PH) * cos(p.y * .7 - PH);
}
void main() {
  vec2 p = uvn() * 1.3;
  float bands = height(p) * 9.;
  float f = abs(fract(bands) - .5);
  float w = fwidth(bands);
  float line = 1. - smoothstep(w * .3, w * 1.4, f);
  float glow = exp(-f / max(w, 1e-4) * .22) * .28;
  vec2 lp = vec2(cos(PH) * .9, sin(PH * 2.) * .45);
  float lit = .3 + 1.2 * exp(-dot(p - lp, p - lp) * .5);
  vec3 tint = mix(vec3(.55, .7, 1.), vec3(1., .72, .92), smoothstep(-1., 1., p.x + p.y * .4));
  vec3 col = tint * (line + glow) * lit;
  col += vec3(.035, .04, .085) * lit;
  emit(col);
}`;
