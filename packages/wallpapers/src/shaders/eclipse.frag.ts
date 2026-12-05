import { PRELUDE } from './common';
/**
 * Eclipse: two vast orbs, one above and one below, nearly touching. Light wraps their rims like a sunrise seen from
 * orbit. Built twice: colour (violet over ice) and mono (white).
 */
export const eclipse = (mono: boolean) => PRELUDE + /* glsl */ `
vec3 orb(vec2 p, vec2 c, float R, vec3 rim, vec3 core, float seed) {
  float d = length(p - c) - R;
  vec2 dir = normalize(p - c);
  // Atmosphere: bright where the orbs face each other, fading round the limb.
  float facing = pow(max(dot(dir, normalize(-c)), 0.), 5.);
  float shimmer = .85 + .15 * sin(atan(dir.y, dir.x) * 18. + PH * 2. + seed);
  float inner = exp(d * 7.) * step(d, 0.);            // glow just inside the rim
  float line = exp(-abs(d) * 220.);                    // the crisp rim itself
  float outer = exp(-max(d, 0.) * 14.) * step(0., d);  // haze outside
  vec3 col = core * inner * facing * 1.1;
  col += rim * line * (.25 + facing * 1.6) * shimmer;
  col += rim * outer * facing * .45;
  // Faint surface texture on the dark side.
  col += core * .035 * fbm(p * 3. + seed) * step(d, 0.) * (1. - facing);
  return col;
}
void main() {
  vec2 p = uvn();
  float gap = .07 + .025 * sin(PH);
  float R = 2.4;
  vec2 drift = vec2(sin(PH) * .04, 0.);
  ${mono
    ? `vec3 rimA = vec3(1.), coreA = vec3(.72); vec3 rimB = vec3(.92), coreB = vec3(.6);`
    : `vec3 rimA = vec3(.96, .72, 1.), coreA = vec3(.62, .22, 1.); vec3 rimB = vec3(.82, .92, 1.), coreB = vec3(.25, .5, .95);`}
  vec3 col = orb(p, vec2(0., R + gap) + drift, R, rimA, coreA, 1.3);
  col += orb(p, vec2(0., -R - gap) - drift, R, rimB, coreB, 7.1);
  // Light spilling into the gap between the two.
  col += mix(coreA, coreB, smoothstep(.2, -.2, p.y)) * exp(-abs(p.y) * 18.) * exp(-p.x * p.x * .8) * .25;
  emit(col);
}`;
export default eclipse(false);
