import { FRONTS } from './fronts.js';
import { NOISE_SIZE, createNoise } from './noise.js';
import { FRAGMENT, MOST, VERTEX } from './shader.js';
import { ZONES } from './zones.js';
const LOOK = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' };
const UNITS = { uNoise: 0, uAwake: 1, uAsleep: 2 };
const AXES = 2;
const LAMP_PARTS = 3;
const RIM = { [FRONTS.line]: 7, [FRONTS.ring]: 10 };
const NONE = [0, 0, 0, 0];
const FAR = 1e5;
const NO_SHADE = [-FAR, FAR, 1];
const SETTERS = {
1: (gl, at, value) => gl.uniform1f(at, value),
2: (gl, at, value) => gl.uniform2fv(at, value),
3: (gl, at, value) => gl.uniform3fv(at, value),
4: (gl, at, value) => gl.uniform4fv(at, value),
};
const PARTS = {
uScreen: 2, uTime: 1, uStare: 1, uLean: 2, uMap: 4, uRest: 4, uMix: 4, uFront: 4, uLantern: 4, uEdge: 3, uShade: 3, uLight: 3, uSleep: 3,
uFoes: 3, uNight: 3, uGlow: 3, uTint: 3, uGround: 4, uEye: 3, uLamps: 3, uWater: 4, uTrain: 4, uSky: 2, uSway: 4, uBeam: 4, uWeather: 4,
uShape: 2,
};
function compile(gl, type, source) {
const shader = gl.createShader(type);
gl.shaderSource(shader, source);
gl.compileShader(shader);
return shader;
}
function link(gl) {
const program = gl.createProgram();
gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
gl.linkProgram(program);
return program;
}
async function isLinked({ gl, program, win }) {
const parallel = gl.getExtension('KHR_parallel_shader_compile');
const isBusy = () => parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR);
while (isBusy()) await new Promise((resolve) => { win.requestAnimationFrame(resolve); });
if (gl.isContextLost()) return false;
if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)) ?? [];
throw new Error(`The world has no picture: ${gl.getProgramInfoLog(program)} ${logs.join(' ')}`);
}
return true;
}
function flat(gl) {
const texture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
return texture;
}
function noiseTexture(gl) {
const texture = flat(gl);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, createNoise());
return texture;
}
function pictureTexture(gl, picture) {
const texture = flat(gl);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
gl.generateMipmap(gl.TEXTURE_2D);
return texture;
}
function isSame(last, value) {
if (typeof value === 'number') return last === value;
if (!last) return false;
for (let part = 0; part < value.length; part += 1) if (last[part] !== value[part]) return false;
return true;
}
function createUniforms(gl, program) {
const places = Object.fromEntries(Object.keys(PARTS).map((name) => [name, gl.getUniformLocation(program, name)]));
const last = {};
return (name, value) => {
if (isSame(last[name], value)) return;
last[name] = typeof value === 'number' ? value : Array.from(value);
SETTERS[PARTS[name]](gl, places[name], value);
};
}
const flatList = (list, most) => {
const values = new Float32Array(most * LAMP_PARTS);
values.set(list.slice(0, most).flat());
return values;
};
const ZONE_LAMPS = ZONES.map(({ lamps }) => flatList(lamps, MOST.lamps));
const NO_FOES = flatList([], MOST.foes);
function setZone({ gl, set, textures, blank }, zone) {
const { night, glow, tint, ground, eye, water, train, sky, sway, beam, weather, shape, restShape, awake, asleep } = ZONES[zone];
Object.entries({
uNight: night, uGlow: glow, uTint: tint, uGround: ground, uEye: eye, uWater: water, uTrain: train, uSky: sky, uSway: sway, uBeam: beam,
uWeather: weather, uShape: [shape, restShape], uLamps: ZONE_LAMPS[zone],
}).forEach(([name, value]) => set(name, value));
gl.activeTexture(gl.TEXTURE0 + UNITS.uAwake);
gl.bindTexture(gl.TEXTURE_2D, textures.get(awake) ?? blank);
gl.activeTexture(gl.TEXTURE0 + UNITS.uAsleep);
gl.bindTexture(gl.TEXTURE_2D, textures.get(asleep ?? awake) ?? blank);
}
function setFront(set, { front }) {
set('uFront', front ? [...front.line, front.head] : NONE);
set('uEdge', front ? [front.kind, front.ragged, RIM[front.kind]] : NONE.slice(1));
}
function setPane(painter, pane, shown) {
const { set } = painter;
const { map, rest, restLight, lit, light, tone, alpha, ahead = 0, lantern, foes, stare = 0, shade, quiet = 0, soft = 0 } = pane;
set('uMap', map);
set('uRest', rest ?? NONE);
set('uMix', [lit, quiet, tone, alpha]);
set('uLight', [light, shown.awake, ahead]);
set('uSleep', rest ? [1, shown.asleep * restLight, soft] : NONE.slice(1));
set('uStare', stare);
set('uLantern', lantern ? [...lantern.at, lantern.radius, lantern.light] : NONE);
set('uFoes', foes ? flatList(foes, MOST.foes) : NO_FOES);
set('uShade', shade ? [shade.top, shade.bottom, shade.light] : NO_SHADE);
setFront(set, pane);
}
function loadCorners(painter, panes) {
const { gl } = painter;
const used = panes.reduce((sum, { points }) => sum + points.length * AXES, 0);
if (used > painter.corners.length) painter.corners = new Float32Array(used);
let at = 0;
for (const { points } of panes) {
for (const point of points) {
painter.corners.set(point, at);
at += AXES;
}
}
gl.bufferData(gl.ARRAY_BUFFER, painter.corners, gl.STREAM_DRAW, 0, used);
}
function drawFrame(painter, panes, { time, lean, screen, shownOf }) {
const { gl, set, canvas } = painter;
gl.viewport(0, 0, canvas.width, canvas.height);
set('uScreen', screen);
set('uTime', time);
set('uLean', lean);
loadCorners(painter, panes);
let from = 0;
let zone = null;
for (const pane of panes) {
if (pane.zone !== zone) setZone(painter, pane.zone);
zone = pane.zone;
setPane(painter, pane, shownOf(zone));
gl.drawArrays(gl.TRIANGLE_FAN, from, pane.points.length);
from += pane.points.length;
}
}
function removeTexture({ gl, textures }, name) {
gl.deleteTexture(textures.get(name) ?? null);
textures.delete(name);
}
function prepare(gl, program) {
gl.useProgram(program);
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
const pixel = gl.getAttribLocation(program, 'aPixel');
gl.enableVertexAttribArray(pixel);
gl.vertexAttribPointer(pixel, AXES, gl.FLOAT, false, 0, 0);
for (const [name, unit] of Object.entries(UNITS)) gl.uniform1i(gl.getUniformLocation(program, name), unit);
gl.activeTexture(gl.TEXTURE0 + UNITS.uNoise);
gl.bindTexture(gl.TEXTURE_2D, noiseTexture(gl));
}
export async function createPainter(canvas, win) {
const gl = canvas.getContext('webgl2', LOOK);
if (!gl) return null;
const program = link(gl);
if (!await isLinked({ gl, program, win })) return null;
prepare(gl, program);
gl.activeTexture(gl.TEXTURE0 + UNITS.uAwake);
const painter = {
gl, canvas, set: createUniforms(gl, program), textures: new Map(), blank: gl.createTexture(), corners: new Float32Array(0),
};
return {
add: (name, picture) => painter.textures.set(name, pictureTexture(gl, picture)),
remove: (name) => removeTexture(painter, name),
draw: (panes, look) => drawFrame(painter, panes, look),
};
}
