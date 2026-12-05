import { PRELUDE } from './common';
/** Tubes: soft black ribbons sweeping across a graphite studio backdrop. */
export default PRELUDE + /* glsl */ `
void main() {
  vec2 p = uvn();
  vec3 col = mix(vec3(.11, .115, .125), vec3(.025), smoothstep(-.6, 1.4, length(p - vec2(-.6, .7))));
  float H = uRes.y / min(uRes.x, uRes.y);
  int count = H > 1.2 ? 9 : 6;
  for (int i = 0; i < 9; i++) {
    if (i >= count) break;
    float fi = float(i);
    float x = p.x;
    float yc = -H - .1 + fi * (2. * H + .2) / float(count - 1) * .96 + .28 * sin(x * (1.1 + fi * .13) + fi * 1.9 + PH) + .12 * sin(x * 2.3 - PH * 2. + fi);
    float slope = .28 * (1.1 + fi * .13) * cos(x * (1.1 + fi * .13) + fi * 1.9 + PH);
    float r = .16 + .03 * sin(fi * 2.4);
    float d = (p.y - yc) / sqrt(1. + slope * slope);
    float t = d / r;
    // Shadow the tube casts on what's behind it.
    col *= 1. - .55 * exp(-max(abs(t) - 1., 0.) * 2.2) * step(0., -t + 1.) * smoothstep(1.8, 1., abs(t));
    if (abs(t) >= 1.) continue;
    vec3 n = normalize(vec3(-slope * t * .3, t, sqrt(1. - t * t)));
    float key = pow(max(dot(reflect(-normalize(vec3(-.35, .9, .5)), n), vec3(0, 0, 1)), 0.), 24.);
    float fill = max(dot(n, normalize(vec3(.5, -.2, .8))), 0.);
    float rim = pow(1. - n.z, 4.);
    vec3 tube = vec3(.012) + vec3(.07) * fill + vec3(.62, .64, .68) * key + vec3(.18, .19, .22) * rim * step(0., t);
    float aa = fwidth(t) * 1.5;
    col = mix(col, tube, 1. - smoothstep(1. - aa, 1., abs(t)));
  }
  emit(col);
}`;
