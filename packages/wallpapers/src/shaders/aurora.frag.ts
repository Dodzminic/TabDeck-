import { PRELUDE } from './common';
/** Aurora: saturated colour fields drifting and melting into each other, like light through coloured glass. */
export default PRELUDE + /* glsl */ `
void main() {
  vec2 p = uvn();
  vec2 w = p + .4 * vec2(fbm(p * 1.1 + loop2(.4, 1.)), fbm(p * 1.1 + 4.1 - loop2(.4, 1.))) - .2;
  vec3 cols[5] = vec3[5](vec3(1., .2, .55), vec3(1., .55, .12), vec3(.1, .85, .7), vec3(.18, .38, 1.), vec3(.6, .22, 1.));
  vec3 col = vec3(0.);
  float wsum = 0., cov = 0.;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 c = vec2(cos(fi * 1.26 + PH * (fi < 2.5 ? 1. : -1.)), sin(fi * 2.1 + PH)) * vec2(1.2, .7);
    float g = exp(-dot(w - c, w - c) * 1.25);
    float k = g * g;
    col += cols[i] * k;
    wsum += k;
    cov = max(cov, g);
  }
  // Mix colours rather than add them, so overlaps stay saturated instead of turning white.
  col = col / max(wsum, 1e-6) * smoothstep(.02, .85, cov);
  col *= .94 + .1 * vnoise(p * 2. - loop2(.5, 2.));
  col += vec3(.02, .01, .04);
  emit(col);
}`;
