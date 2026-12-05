import { PRELUDE } from './common';
/** Glass Pills: dark glass capsules floating in a stack, lit by soft blue-violet studio light. */
export default PRELUDE + /* glsl */ `
float capsule(vec2 p, float halfLen, float r) {
  p.x = abs(p.x) - halfLen;
  return length(vec2(max(p.x, 0.), p.y)) - r;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void main() {
  vec2 p = uvn();
  // Background: near-black with a cool glow behind the stack.
  vec3 col = vec3(.008, .01, .022) + vec3(.10, .12, .32) * exp(-dot(p - vec2(.2, .1), p - vec2(.2, .1)) * 1.3) * .55;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 c = vec2(.15 + .12 * sin(fi * 1.7), .95 - fi * .48) + vec2(sin(PH + fi * 1.3), cos(PH * 2. + fi)) * .035;
    float a = -.42 + .06 * sin(PH + fi * 2.1);
    vec2 q = rot(a) * (p - c);
    float r = .17;
    float d = capsule(q, .78, r);
    float aa = fwidth(d) * 1.2;
    float m = 1. - smoothstep(-aa, aa, d);
    if (m <= 0.) {
      // Soft contact shadow + bloom on the background.
      col += vec3(.20, .24, .55) * exp(-max(d, 0.) * 22.) * .08;
      col *= 1. - exp(-max(d, 0.) * 9.) * .35 * step(0., -q.y);
      continue;
    }
    // Cylinder normal across the short axis; rounded ends.
    float t = clamp(q.y / r, -1., 1.);
    float endx = max(abs(q.x) - .78, 0.) / r * sign(q.x);
    vec3 n = normalize(vec3(endx, t, sqrt(max(1. - t * t - endx * endx, 0.)) + .001));
    n.xy = rot(-a) * n.xy;
    float fres = pow(1. - n.z, 2.2);
    vec3 L1 = normalize(vec3(-.3, .8, .55));
    vec3 L2 = normalize(vec3(.7, -.3, .4));
    float s1 = pow(max(dot(reflect(-L1, n), vec3(0, 0, 1)), 0.), 60.);
    float s2 = pow(max(dot(reflect(-L2, n), vec3(0, 0, 1)), 0.), 18.);
    // The glass shows a blurred, darkened view of what's behind it.
    vec3 glass = col * .45 + vec3(.02, .025, .06);
    glass += vec3(.55, .62, 1.) * fres * .55;
    glass += vec3(1.) * s1 * 1.1 + vec3(.55, .45, 1.) * s2 * .35;
    // A thin bright line where the top edge catches the light.
    glass += vec3(.75, .8, 1.) * smoothstep(.0, -.03, d) * smoothstep(-.06, -.03, d) * smoothstep(.2, 1., t) * .5;
    col = mix(col, glass, m);
  }
  emit(col);
}`;
