export const MOST = { lamps: 8, foes: 8 };
export const VERTEX = `#version 300 es
uniform vec2 uScreen;
in vec2 aPixel;
out vec2 vPixel;
void main() {
  vPixel = aPixel;
  gl_Position = vec4(aPixel.x / uScreen.x * 2. - 1., 1. - aPixel.y / uScreen.y * 2., 0., 1.);
}`;
const HEAD = `#version 300 es
precision highp float;
uniform sampler2D uAwake, uAsleep, uNoise;
uniform vec2 uScreen, uLean;
uniform float uTime, uStare;
uniform vec4 uMap, uRest, uMix, uFront, uLantern;
uniform vec3 uEdge, uShade, uSleep, uLight;
uniform vec3 uFoes[${MOST.foes}];
uniform vec3 uNight, uGlow, uTint, uEye;
uniform vec4 uGround;
uniform vec3 uLamps[${MOST.lamps}];
uniform vec4 uWater, uTrain, uSway, uBeam, uWeather;
uniform vec2 uSky;
uniform vec2 uShape;
in vec2 vPixel;
out vec4 colour;

float hash(vec2 at) {
  vec3 p = fract(vec3(at.xyx) * .1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec2 at) { return texture(uNoise, at).r; }
// One below the low end and nothing above the high one, soft between them.
float fall(float low, float high, float at) { return 1. - smoothstep(low, high, at); }
mat2 turn(float angle) { return mat2(cos(angle), sin(angle), -sin(angle), cos(angle)); }
`;
const WARP = `
vec2 warped(vec2 at) {
  vec2 p = at;
  if (uSway.w > 0.) {
    float down = (at.y - uSway.y) / (uSway.z - uSway.y);
    float near = fall(.05, .075, abs(at.x - uSway.x)) * step(0., down) * fall(1.12, 1.3, down);
    p.x += sin(uTime * 1.1) * uSway.w * down * near;
  }
  if (uWater.w > 0.) {
    float deep = (at.y - uWater.x) / (uWater.y - uWater.x);
    float wet = step(0., deep) * step(deep, 1.) * step(abs(at.x - .5), uWater.z) * min(1., deep * 6.);
    p.x += wet * uWater.w * (.0015 + .006 * deep) * sin(at.y * 230. / (1. + 3. * deep) - uTime * 2.4);
  }
  if (uSky.y > 0.) {
    float high = fall(uSky.x * .55, uSky.x, at.y);
    p += high * uSky.y * vec2(.012 * sin(at.y * 11. + uTime * .55), .010 * sin(at.x * 13. + uTime * .8));
  }
  return p;
}`;
const TRAIN = `
vec3 withTrain(vec3 c, vec2 at) {
  float high = (uTrain.x - at.y) / uTrain.y;
  float behind = fract(uTime / uTrain.z) * 2.4 - .3 - at.x;
  if (high < 0. || high > 1. || behind < 0. || behind > .5) return c;
  float car = fract(behind / .1);
  float body = step(.03, car) * step(high, .93 - .25 * step(.45, behind));
  float glass = step(.38, high) * step(high, .72) * step(.22, fract(car * 6.)) * step(.08, car) * step(car, .95);
  return mix(mix(c, uNight * 1.6, body), uGlow * 1.1, body * glass);
}`;
const WEATHER = `
float cards(vec2 at) {
  vec2 g = at * uWeather.y;
  g.y += hash(vec2(floor(g.x), 3.)) * 9. - uTime * uWeather.z * uWeather.y;
  vec2 cell = floor(g);
  float luck = hash(cell);
  if (luck < .62) return 0.;
  vec2 f = fract(g) - .5 - (vec2(hash(cell + 5.), hash(cell + 9.)) - .5) * .5;
  f = turn(luck * 40. + uTime * (luck - .8) * 4.) * f;
  f.y /= .25 + .75 * abs(cos(uTime * (.6 + luck) + luck * 30.));
  return step(abs(f.x), uWeather.w * .72) * step(abs(f.y), uWeather.w);
}
float rain(vec2 at) {
  float across = at.x * uWeather.y + at.y * 2.;
  float luck = hash(vec2(floor(across), 7.));
  float down = fract(at.y * 1.5 - uTime * uWeather.z * (.7 + .5 * luck) + luck * 17.);
  return step(abs(fract(across) - .5), uWeather.w * 1.4) * smoothstep(0., .1, down) * step(down, .1) * step(.35, luck);
}
float dust(vec2 at) {
  vec2 g = at * uWeather.y + vec2(sin(uTime * .13) * .8, uTime * uWeather.z * uWeather.y * -.4);
  vec2 cell = floor(g);
  float luck = hash(cell);
  vec2 f = fract(g) - .3 - .4 * vec2(luck, hash(cell + 4.));
  return fall(uWeather.w * .5, uWeather.w * 1.6, length(f)) * step(.55, luck) * (.5 + .5 * sin(uTime * (.7 + luck) + luck * 40.));
}
vec3 withWeather(vec3 c, vec2 at) {
  if (uWeather.x < 1.5) return mix(c, uGlow * .97, cards(at) * .92);
  if (uWeather.x < 2.5) return c + rain(at) * .22;
  return c + uGlow * dust(at) * .55;
}`;
const AWAKE = `
vec3 awake(vec2 at) {
  vec3 c = texture(uAwake, warped(at), uSleep.z).rgb;
  vec2 even = vec2(at.x * uShape.x, at.y);
  if (uTrain.w > 0.) c = withTrain(c, at);
  if (uBeam.w > 0.) {
    vec2 way = normalize((uBeam.zw - uBeam.xy) * vec2(uShape.x, 1.));
    float off = dot((at - uBeam.xy) * vec2(uShape.x, 1.), vec2(-way.y, way.x));
    c += uGlow * (exp(-abs(off) * 60.) * .30 + exp(-abs(off) * 9.) * .10) * (.75 + .25 * sin(uTime * .7));
  }
  for (int i = 0; i < ${MOST.lamps}; i++) {
    if (uLamps[i].z <= 0.) break;
    vec2 d = (at - uLamps[i].xy) * vec2(uShape.x, 1.);
    float beat = .7 + .3 * sin(uTime * (1.1 + float(i) * .23) + float(i) * 2.4);
    c += uGlow * exp(-dot(d, d) / (uLamps[i].z * uLamps[i].z)) * .5 * beat * (1. - c * .85);
  }
  return uMix.y < 1. ? mix(withWeather(c, even), c, uMix.y) : c;
}`;
const DARK = `
vec3 dark(vec2 pixel) {
  vec2 q = pixel / 620.;
  float a = noise(q + vec2(uTime * .009, uTime * -.012));
  float b = noise(q * 1.9 + vec2(uTime * -.014, uTime * .008) + a * .35);
  float body = smoothstep(.34, .72, a * .55 + b * .5);
  float seam = fall(0., .035, abs(a - b)) * body;
  float stream = .7 * body + .55 * seam;
  for (int i = 0; i < ${MOST.foes}; i++) {
    if (uFoes[i].z <= 0.) break;
    vec2 d = pixel - uFoes[i].xy;
    stream *= 1. - .85 * exp(-dot(d, d) / (uFoes[i].z * uFoes[i].z));
  }
  return uNight * (.22 + stream);
}
// Pairs of eyes that open in the dark, one after the other.
vec3 eyes(vec2 pixel) {
  vec3 c = vec3(0.);
  for (int i = 0; i < ${MOST.foes}; i++) {
    if (uFoes[i].z <= 0.) break;
    float open = clamp(uStare * 2. - fract(float(i) * .37), 0., 1.) * step(.04, abs(fract(uTime * .31 + float(i) * .23) - .5));
    vec2 d = (pixel - uFoes[i].xy) / uFoes[i].z;
    c += vec3(.75, .05, .1) * exp(-dot(d, d) * .18) * open;
    d.x = abs(d.x) - .95;
    d.y = (d.y + d.x * .45) / max(open, .05);
    c += vec3(1., .9, .88) * fall(.62, .8, length(d * vec2(1., 1.7))) * step(.05, open);
  }
  return c;
}
vec3 asleep(vec2 pixel) {
  vec2 at = pixel * uRest.xy + uRest.zw;
  at += uLean * (.3 + 1.6 * abs(at.x - .5));
  vec3 c = texture(uAsleep, at, uSleep.z).rgb;
  float mist = noise(vec2(at.x * .9 - uTime * .010, at.y * 1.7 + uTime * .004));
  c += (uNight * 1.7 + .012) * smoothstep(.45, .8, mist) * smoothstep(.25, .95, at.y);
  if (uEye.z > 0. && uSleep.z <= 0.) {
    vec2 d = (at - uEye.xy) * vec2(uShape.y, 1.);
    float open = smoothstep(.0, .06, abs(fract(uTime * .17) - .5));
    c += vec3(1., .16, .2) * exp(-dot(d, d) / (uEye.z * uEye.z)) * (.3 + .15 * sin(uTime * 1.7)) * open;
  }
  return c;
}`;
const TONED = `
vec3 toned(vec3 c, float much) {
  float bright = dot(c, vec3(.3, .59, .11));
  return c * mix(vec3(1.), uTint, much * bright * .5) * mix(1., 1.16 / (1. + 1.25 * bright), much);
}
// Won ground in play: all parts come near to one colour of the place, so that every line and body stands out before it.
vec3 quieted(vec3 c, float much) {
  return mix(c, uGround.rgb * (.8 + .9 * dot(c, vec3(.3, .59, .11))), much * uGround.a);
}`;
const MAIN = `
void main() {
  vec2 at = vPixel * uMap.xy + uMap.zw;
  float show = uMix.x;
  float rim = 0.;
  if (uEdge.x > 0.) {
    float depth = uEdge.x < 1.5 ? dot(vPixel, uFront.xy) + uFront.z : distance(vPixel, uFront.xy);
    float behind = uFront.w - depth + (noise(vPixel / 260.) - .5) * uEdge.y;
    show *= mix(uLight.z, 1., smoothstep(-3., 5., behind));
    rim = exp(-abs(behind) / uEdge.z) * uMix.x;
  }
  if (uLantern.w > 0.) {
    float far = distance(vPixel, uLantern.xy) / uLantern.z + (noise(vPixel / 300. + uTime * .02) - .5) * .5;
    show = max(show, uLantern.w * fall(.1, 1., far));
  }
  // Without its painting a pane of glass has one plain light, and the whole place goes on sleeping.
  float there = uSleep.x > 0. ? show * uLight.y : show;
  vec3 c = vec3(0.);
  if (there < 1.) c = uSleep.x > 0. ? asleep(vPixel) * uSleep.y + (uStare > 0. ? eyes(vPixel) : vec3(0.)) : dark(vPixel);
  if (there > 0.) {
    vec3 lit = uGround.rgb;
    if (uLight.y > 0.) lit = mix(lit, quieted(toned(awake(at), uMix.z), uMix.y), uLight.y);
    c = mix(c, lit * uLight.x, there);
  }
  // A lantern below zero is a patch of shade.
  if (uLantern.w < 0.) c *= 1. + uLantern.w * fall(.25, 1., distance(vPixel, uLantern.xy) / uLantern.z);
  c += uGlow * rim * .9;
  if (uLantern.w > .9) {
    // The falling light itself: a bright drop with a long tail.
    vec2 d = (vPixel - uLantern.xy) / uLantern.z;
    if (d.y < 0.) d.y *= .16;
    c += vec3(.45, 1., .86) * exp(-dot(d, d) * 260.) + vec3(.1, .8, .65) * exp(-dot(d, d) * 34.) * .55;
  }
  c *= mix(uShade.z, 1., smoothstep(uShade.x * .45, uShade.x, vPixel.y) * fall(uShade.y, uShade.y + (uScreen.y - uShade.y) * .6, vPixel.y));
  float grain = texture(uNoise, gl_FragCoord.xy / 256.).g - .5;
  c *= 1. + grain * .11;
  colour = vec4((c + grain * .008) * uMix.w, uMix.w);
}`;
export const FRAGMENT = [HEAD, WARP, TRAIN, WEATHER, AWAKE, DARK, TONED, MAIN].join('\n');
