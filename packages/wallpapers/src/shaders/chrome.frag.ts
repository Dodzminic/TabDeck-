import { PRELUDE } from './common';
/** Chrome: rose-gold liquid metal, folding slowly like poured satin. */
export default PRELUDE + /* glsl */ `
float n3(vec2 p) {
  float a = .5, s = 0.;
  mat2 r = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = r * p * 2.03 + 11.7; a *= .45; }
  return s;
}
float field(vec2 p) {
  vec2 q = vec2(n3(p + loop2(.3, 1.)), n3(p + vec2(5.2, 1.3) - loop2(.25, 1.)));
  return n3(p * .9 + 1.9 * q + loop2(.15, 2.));
}
vec3 env(vec3 r) {
  float y = r.y * .5 + .5;
  vec3 c = mix(vec3(.09, .015, .03), vec3(.5, .16, .2), smoothstep(.1, .5, y));
  c = mix(c, vec3(1., .58, .44), smoothstep(.5, .78, y));
  c = mix(c, vec3(1., .88, .8), smoothstep(.82, 1., y));
  c += vec3(.85, .42, .72) * smoothstep(.55, 1., r.x) * .5;
  c += vec3(1.25, 1.1, 1.) * pow(max(dot(r, normalize(vec3(-.4, .6, .7))), 0.), 24.) * 1.2;
  return c;
}
void main() {
  vec2 p = uvn() * .85;
  float s = .004;
  float f = field(p);
  vec2 g = vec2(field(p + vec2(s, 0)) - f, field(p + vec2(0, s)) - f) / s;
  vec3 n = normalize(vec3(-g * .42, 1.));
  vec3 col = env(reflect(vec3(0, 0, -1), n));
  col *= mix(.4, 1.1, smoothstep(.2, .7, f));
  col += vec3(.95, .45, .35) * pow(1. - n.z, 2.5) * .35;
  vec2 v = gl_FragCoord.xy / uRes - .5;
  col *= 1. - dot(v, v) * .8;
  emit(col);
}`;
