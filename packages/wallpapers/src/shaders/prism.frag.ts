import { PRELUDE } from './common';
/** Prism: a glossy liquid blob on black, its surface an oil-slick of thin-film rainbow colours. */
export default PRELUDE + /* glsl */ `
float blob(vec2 p) {
  vec2 c = vec2(.42, .02);
  float d = length(p - c - loop2(.04, 1.)) - .6;
  d = smin(d, length(p - c - vec2(-.46, .36) - loop2(.08, 2.)) - .30, .36);
  d = smin(d, length(p - c - vec2(.22, -.5) - loop2(.07, -1.)) - .30, .34);
  d = smin(d, length(p - c - vec2(-.36, -.34) + loop2(.06, 3.)) - .17, .30);
  d += (vnoise(p * 1.4 + loop2(.5, 1.)) - .5) * .06;
  return d;
}
void main() {
  vec2 p = uvn();
  float d = blob(p);
  float px = 2. / min(uRes.x, uRes.y);
  vec2 e = vec2(max(px, .004), 0.);
  vec2 g = vec2(blob(p + e.xy) - blob(p - e.xy), blob(p + e.yx) - blob(p - e.yx)) / (2. * e.x);
  float inside = clamp(-d / .45, 0., 1.);
  float h = sqrt(1. - pow(1. - inside, 2.));
  vec3 n = normalize(vec3(-g * (1. - h) * 2.2, max(h, .05)));
  float fres = 1. - n.z;
  vec3 V = vec3(0, 0, 1);
  vec3 r = reflect(-V, n);
  float swirl = fbm(p * 1.7 + n.xy * .8 - loop2(.6, 1.));
  // Thin-film colour depends on the viewing angle and film thickness (swirl).
  vec3 iri = film(fres * .95 + swirl * 1.5 + n.x * .35 - n.y * .2 + PH / TAU * 2.);
  vec3 body = vec3(.008, .008, .014);
  body += iri * (.3 + 1.2 * pow(fres, 1.2)) * (.5 + .6 * swirl);
  // Studio softbox reflections.
  float box = smoothstep(.55, .9, r.y) * smoothstep(.9, .2, abs(r.x + .2));
  body += mix(vec3(1.), iri, .4) * box * .55;
  body += vec3(1.) * pow(max(dot(r, normalize(vec3(-.45, .55, .7))), 0.), 70.) * 1.4;
  body += film(swirl * 2. + .3) * pow(fres, 7.) * .9;
  float aa = max(fwidth(d), px) * 1.2;
  float mask = 1. - smoothstep(-aa, aa, d);
  vec3 halo = film(atan(p.y - .02, p.x - .42) / TAU + PH / TAU) * exp(-max(d, 0.) * 10.) * .16;
  emit(mix(halo, body, mask));
}`;
