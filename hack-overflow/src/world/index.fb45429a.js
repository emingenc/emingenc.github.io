export default {
'src/world/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { createWorld });
const { KERNEL } = $need('src/core/levels.js');
const { useKinds } = $need('src/view/cast/foe/kinds.js');
const { mix } = $need('src/view/cast/springs.js');
const { createActs } = $need('src/world/acts.js');
const { createArt } = $need('src/world/art.js');
const { frameOf, wonShare, zoneOf, zonesInSight } = $need('src/world/frame.js');
const { createPainter } = $need('src/world/gl.js');
const { KINDS } = $need('src/world/kinds/index.js');
const { createPace } = $need('src/world/pace.js');
const { ZONES } = $need('src/world/zones.js');
const CHANGE = 0.6;
const FOLLOW = { hero: 9, won: 3 };
const LEAN = { hero: 0.03, sway: 0.007, across: 0.21, down: 0.16 };
const STILL = 3;
const DIMMED = 0.2;
const HIDDEN = 0.6;
function place(own, canvas) {
Object.assign(own.style, { position: 'fixed', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none' });
own.setAttribute('aria-hidden', 'true');
canvas.parentNode.insertBefore(own, canvas);
}
function fit(own, { width, height }, ratio) {
const [across, down] = [Math.round(width * ratio), Math.round(height * ratio)];
if (own.width !== across || own.height !== down) Object.assign(own, { width: across, height: down });
}
function changePlace(world, seconds, zone) {
const { moods } = world;
if (moods.at(-1)?.zone !== zone) moods.push({ zone, alpha: world.calm || !moods.length ? 1 : 0 });
const newest = moods.at(-1);
newest.alpha = Math.min(1, newest.alpha + seconds / CHANGE);
if (newest.alpha === 1) moods.splice(0, moods.length - 1);
}
function heroOf({ state, stage }) {
if (state.mode === 'board' || !state.run) return null;
const { room, frame } = state.run.layers.at(-1);
return stage.pixelOf(frame, [room.hero.x, room.hero.y]);
}
function followHero(world, seconds, target) {
const { hero } = world;
if (!target || !hero) {
world.hero = target;
return;
}
const share = world.calm ? 1 : Math.min(1, seconds * FOLLOW.hero);
world.hero = hero.map((from, axis) => mix(from, target[axis], share));
}
function followGround(world, seconds, state) {
world.won = mix(world.won, wonShare(state), world.calm ? 1 : Math.min(1, seconds * FOLLOW.won));
}
function leanOf({ hero, calm, time }, { width, height }) {
if (calm) return [0, 0];
const [left, top] = hero ? [hero[0] / width - 1 / 2, hero[1] / height - 1 / 2] : [0, 0];
return [
left * LEAN.hero + Math.sin(time * LEAN.across) * LEAN.sway, top * LEAN.hero + Math.cos(time * LEAN.down) * LEAN.sway,
];
}
function keepArt({ art, moods }, state) {
const isHere = (place) => moods.some(({ zone }) => ZONES[zone] === place);
for (const place of ZONES) if (place.asleep && !isHere(place)) art.drop(place.asleep);
for (const { zone } of moods) art.ask(ZONES[zone].asleep ?? ZONES[zone].awake);
for (const { awake, asleep } of zonesInSight(state).map((zone) => ZONES[zone])) {
art.ask(awake);
if (asleep) art.bring(asleep);
}
}
function draw(world, pen) {
const { own, painter, art, pace } = world;
const { state, stage, calm } = pen;
if (world.hidden > HIDDEN) return;
changePlace(world, world.passed, zoneOf(state));
followHero(world, world.passed, heroOf(pen));
followGround(world, world.passed, state);
keepArt(world, state);
world.passed = 0;
fit(own, stage.size, pace.ratio());
const { width, height } = stage.size;
const shownOf = (zone) => {
const { awake, asleep } = ZONES[zone];
return { awake: art.shown(awake), asleep: asleep ? art.shown(asleep) : art.shown(awake) * DIMMED };
};
world.acts.stand(pen);
const { hero, moods, won, shown: { veil } } = world;
const view = { ...pen, timeOf: pen.view.timeOf, hero, moods, won, act: world.acts.look(), veil };
painter.draw(frameOf(view), {
time: calm ? STILL : world.time, lean: leanOf(world, stage.size), screen: [width, height], shownOf,
});
}
function step(world, seconds, state) {
world.time += seconds;
world.passed += seconds;
world.hidden = state.mode === 'lock' ? world.hidden + seconds : 0;
world.art.step(seconds);
world.pace.step(seconds);
world.shown = world.acts.step(seconds, state.mode);
return world.shown;
}
function hear(world, { type, sector, beat }, { board }) {
if (world.calm) return;
if (type === 'sector-complete') world.acts.award(sector, board.here);
if (beat === 'shine') world.acts.award(KERNEL.sector, KERNEL.id);
if (type === 'power-won') world.acts.yieldAward();
}
function stop({ own, acts }) {
own.remove();
acts.stop();
}
function worldOn({ own, painter, canvas }, { win, calm }) {
const art = createArt(painter, win);
const ready = (zone) => [ZONES[zone].awake, ZONES[zone].asleep].every((name) => !name || art.shown(name) > 0);
return {
own, painter, calm, art, acts: createActs({ win, canvas, ready }), pace: createPace(win), moods: [], hero: null,
won: 0, time: 0, passed: 0, hidden: 0, shown: { veil: 1, holds: false },
};
}
async function createWorld({ win, calm, canvas, lost }) {
useKinds(KINDS);
const own = win.document.createElement('canvas');
let world = null;
own.addEventListener('webglcontextlost', () => {
if (world) stop(world);
lost();
}, { once: true });
const painter = await createPainter(own, win);
if (!painter) return null;
place(own, canvas);
world = worldOn({ own, painter, canvas }, { win, calm });
return {
step: (seconds, state) => step(world, seconds, state),
draw: (pen) => draw(world, pen),
open: world.acts.open,
hear: (event, state) => hear(world, event, state),
skip: world.acts.skip,
speaks: world.acts.speaks,
stop: () => stop(world),
};
}
},
'src/world/zones.js': ($out, $need, $part, $here) => {
Object.assign($out, { spotOf, isAwake });
const { ENDING } = $need('src/core/ending.js');
const { KERNEL, ROOMS, SECTORS } = $need('src/core/levels.js');
const WEATHER = { cards: 1, rain: 2, dust: 3 };
const REST = { shape: 0.565, view: 0.5, light: 1 };
const EYE = 0.012;
const EVEN = { calm: 0.74, fresh: 0 };
const EVEN_SKY = { calm: 0.82, fresh: 0.45 };
const EVEN_MORE = { calm: 0.92, fresh: 0.6 };
const PLACES = [
{
awake: 'archive', asleep: 'archive-asleep', shape: 1, crop: { x: 0.5, y: 0.55 }, view: { x: 0.6, y: 0.45 },
spots: [{ x: 0.62, y: 0.45 }, { x: 0.36, y: 0.55 }, { x: 0.68, y: 0.62 }, { x: 0.45, y: 0.38 }],
night: '#04161c', glow: '#ffd48a', tint: '#79ffe2', ground: '#0f5551', eye: { x: 0.593, y: 0.543, reach: EYE },
lamps: [
{ x: 0.601, y: 0.311, reach: 0.07 }, { x: 0.681, y: 0.413, reach: 0.07 }, { x: 0.658, y: 0.507, reach: 0.07 },
{ x: 0.377, y: 0.246, reach: 0.05 }, { x: 0.354, y: 0.485, reach: 0.05 }, { x: 0.87, y: 0.41, reach: 0.05 },
{ x: 0.849, y: 0.582, reach: 0.05 }, { x: 0.485, y: 0.755, reach: 0.05 },
],
weather: { kind: WEATHER.cards, cells: 7, speed: 0.05, size: 0.1 },
},
{
awake: 'narrows', asleep: 'narrows-asleep', shape: 0.745, crop: { x: 0.5, y: 0.35 }, view: { x: 0.5, y: 0.5 },
spots: [{ x: 0.49, y: 0.5 }, { x: 0.4, y: 0.7 }, { x: 0.62, y: 0.36 }, { x: 0.5, y: 0.76 }],
night: '#050f22', glow: '#ffe0a0', tint: '#84c8ff', ground: '#16436f', even: EVEN_SKY, eye: { x: 0.683, y: 0.583, reach: EYE },
restLight: 1.4,
lamps: [{ x: 0.436, y: 0.451, reach: 0.06 }, { x: 0.526, y: 0.451, reach: 0.06 }],
water: { top: 0.655, bottom: 1, half: 0.5, strength: 1 },
weather: { kind: WEATHER.rain, cells: 34, speed: 1.5, size: 0.03 },
},
{
awake: 'harbour', asleep: 'harbour-asleep', shape: 1, crop: { x: 0.5, y: 0.35 }, view: { x: 0.55, y: 0.45 },
spots: [{ x: 0.6, y: 0.42 }, { x: 0.42, y: 0.58 }, { x: 0.68, y: 0.32 }, { x: 0.35, y: 0.36 }],
night: '#1a0718', glow: '#ffe3a3', tint: '#ff91b0', ground: '#43245e', even: EVEN_MORE, eye: { x: 0.648, y: 0.611, reach: EYE },
lamps: [{ x: 0.702, y: 0.077, reach: 0.05 }, { x: 0.67, y: 0.21, reach: 0.05 }],
sway: { x: 0.617, top: 0.215, bottom: 0.325, reach: 0.012 },
weather: { kind: WEATHER.dust, cells: 16, speed: 0.03, size: 0.05 },
},
{
awake: 'stepwell', asleep: 'stepwell-asleep', shape: 1, crop: { x: 0.62, y: 0.5 }, view: { x: 0.55, y: 0.55 },
spots: [{ x: 0.64, y: 0.5 }, { x: 0.45, y: 0.68 }, { x: 0.34, y: 0.45 }, { x: 0.66, y: 0.7 }],
night: '#160d04', glow: '#fff3c8', tint: '#ffba49', ground: '#5c4418', eye: { x: 0.648, y: 0.612, reach: EYE },
lamps: [{ x: 0.692, y: 0.481, reach: 0.05 }],
water: { top: 0.795, bottom: 0.919, half: 0.115, strength: 0.9 },
beam: { x: 0.875, y: 0, toX: 0.279, toY: 0.919 },
weather: { kind: WEATHER.dust, cells: 24, speed: 0.02, size: 0.05 },
},
{
awake: 'night-line', asleep: 'night-line-asleep', shape: 1, crop: { x: 0.7, y: 0.3 }, view: { x: 0.55, y: 0.45 },
spots: [{ x: 0.64, y: 0.5 }, { x: 0.42, y: 0.62 }, { x: 0.32, y: 0.46 }, { x: 0.6, y: 0.68 }],
night: '#04150d', glow: '#ffe6a0', tint: '#acff8d', ground: '#235c38', eye: { x: 0.634, y: 0.592, reach: EYE },
lamps: [{ x: 0.753, y: 0.397, reach: 0.05 }],
train: { rail: 0.414, high: 0.03, seconds: 9, runs: 1 }, sky: { bottom: 0.318, strength: 1 },
weather: { kind: WEATHER.dust, cells: 18, speed: 0.03, size: 0.05 },
},
{
awake: 'heart', asleep: null, shape: 1, restShape: 1, crop: { x: 0.5, y: 0.5 }, view: { x: 0.5, y: 0.5 },
spots: [{ x: 0.5, y: 0.66 }, { x: 0.34, y: 0.42 }, { x: 0.66, y: 0.42 }, { x: 0.5, y: 0.3 }, { x: 0.5, y: 0.5 }],
night: '#07070e', glow: '#fff4da', tint: '#fff4e3', ground: '#42414f',
lamps: [
{ x: 0.5, y: 0.5, reach: 0.2 }, { x: 0.121, y: 0.311, reach: 0.05 }, { x: 0.88, y: 0.311, reach: 0.05 },
{ x: 0.049, y: 0.66, reach: 0.05 }, { x: 0.953, y: 0.66, reach: 0.05 }, { x: 0.5, y: 0.898, reach: 0.05 },
],
weather: { kind: WEATHER.dust, cells: 20, speed: 0.05, size: 0.05 },
},
];
const POINT = ['x', 'y'];
const LIGHT = [...POINT, 'reach'];
const PARTS = {
crop: POINT, view: POINT, eye: LIGHT, water: ['top', 'bottom', 'half', 'strength'], train: ['rail', 'high', 'seconds', 'runs'],
sky: ['bottom', 'strength'], sway: ['x', 'top', 'bottom', 'reach'], beam: [...POINT, 'toX', 'toY'],
weather: ['kind', 'cells', 'speed', 'size'],
};
const HEX = 16;
const FULL = 255;
const CHANNELS = [1, 1 + 2, 1 + 2 * 2];
const numbersOf = (part, names) => names.map((name) => part?.[name] ?? 0);
const lightOf = (hex) => CHANNELS.map((at) => Number.parseInt(hex.slice(at, at + 2), HEX) / FULL);
function zoneOf(place, sector) {
const parts = Object.entries(PARTS).map(([name, names]) => [name, numbersOf(place[name], names)]);
const { calm, fresh } = place.even ?? EVEN;
return {
name: SECTORS[sector].place, restShape: REST.shape, restView: REST.view, restLight: REST.light, ...place, ...Object.fromEntries(parts),
spots: place.spots.map((spot) => numbersOf(spot, POINT)), lamps: place.lamps.map((lamp) => numbersOf(lamp, LIGHT)),
night: lightOf(place.night), glow: lightOf(place.glow), tint: lightOf(place.tint),
ground: [...lightOf(place.ground), calm], fresh,
};
}
const ZONES = PLACES.map(zoneOf);
function spotOf(zone, id, layer) {
const { spots } = ZONES[zone];
return spots[(layer + roomsOf(zone).indexOf(id)) % spots.length];
}
const roomsOf = (zone) => [...ROOMS, KERNEL].filter((room) => room.sector === zone).map((room) => room.id);
function isAwake(zone, { board, record, ending }) {
return zone === KERNEL.sector ? record.ended || ending?.elapsed >= ENDING.shine : roomsOf(zone).every((id) => board.solved.includes(id));
}
Object.assign($out, { ZONES, roomsOf });
},
'src/world/pace.js': ($out, $need, $part, $here) => {
Object.assign($out, { createPace });
const RATIO = { most: 1.5, least: 0.75, cut: 0.75 };
const LOOK = { frames: 45, slow: 0.0215, gain: 0.9, calm: 8 };
function lower(pace, mean) {
const ratio = Math.max(pace.least, pace.ratio * RATIO.cut);
if (ratio >= pace.ratio) return;
if (pace.raised) pace.most = ratio;
Object.assign(pace, { ratio, trial: { ratio: pace.ratio, mean } });
}
function raise(pace) {
pace.calm += 1;
if (pace.calm < LOOK.calm || pace.ratio >= pace.most) return;
Object.assign(pace, { ratio: Math.min(pace.most, pace.ratio / RATIO.cut), raised: true, calm: 0 });
}
function judge(pace, mean) {
const { trial } = pace;
pace.trial = null;
if (trial && mean > trial.mean * LOOK.gain) {
Object.assign(pace, { ratio: trial.ratio, least: trial.ratio, calm: 0 });
} else if (mean > LOOK.slow) {
pace.calm = 0;
lower(pace, mean);
} else raise(pace);
}
function createPace(win) {
const most = Math.min(RATIO.most, win.devicePixelRatio || 1);
const pace = { ratio: most, most, least: RATIO.least, raised: false, trial: null, calm: 0, seconds: 0, frames: 0 };
return {
ratio: () => pace.ratio,
step(seconds) {
if (!seconds) return;
pace.seconds += seconds;
pace.frames += 1;
if (pace.frames < LOOK.frames) return;
judge(pace, pace.seconds / pace.frames);
Object.assign(pace, { seconds: 0, frames: 0 });
},
};
}
},
'src/world/kinds/index.js': ($out, $need, $part, $here) => {
const { CARRIAGE } = $need('src/world/kinds/carriage.js');
const { CHIP } = $need('src/world/kinds/chip.js');
const { CRATE } = $need('src/world/kinds/crate.js');
const { MOTH } = $need('src/world/kinds/moth.js');
const { PAPER } = $need('src/world/kinds/paper.js');
const { WATER } = $need('src/world/kinds/water.js');
const KINDS = [PAPER, WATER, CRATE, MOTH, CARRIAGE, CHIP];
Object.assign($out, { KINDS });
},
'src/world/kinds/water.js': ($out, $need, $part, $here) => {
const { hold, mix } = $need('src/view/cast/springs.js');
const { TURN } = $need('src/view/room/trace.js');
const REACH = 0.63;
const TOP = { rest: -0.61, down: 0.01, follow: 0.3, forward: 0.06 };
const TURN_OVER = { past: 0.02, quick: 50 };
const PLAIN = [
{ bend: { x: 0.08, y: -0.57 }, end: { x: 0.14, y: -0.5 } },
{ bend: { x: 0.19, y: -0.46 }, end: { x: 0.23, y: -0.41 } },
{ bend: { x: 0.27, y: -0.37 }, end: { x: 0.29, y: -0.33 } },
{ bend: { x: 0.42, y: -0.18 }, end: { x: 0.42, y: 0.05 } },
];
const CREST = [
{ bend: { x: 0.38, y: -0.62 }, end: { x: 0.48, y: -0.35 } },
{ bend: { x: 0.49, y: -0.17 }, end: { x: 0.32, y: -0.2 } },
{ bend: { x: 0.29, y: -0.41 }, end: { x: 0.14, y: -0.36 } },
{ bend: { x: 0.23, y: -0.14 }, end: { x: 0.42, y: 0.05 } },
];
const HIP = { x: 0.48, y: 0.22 };
const DRIP = { side: 0.095, middle: 0.11, inward: 0.86 };
const LIGHT = { x: -0.21, top: -0.31, low: 0.2, outer: -0.47, inner: -0.34, middle: -0.04, shade: 0.75 };
const BUBBLES = [
{ x: 0.23, from: 0.27, to: -0.04, radius: 0.07, start: 0.4 },
{ x: 0.04, from: 0.37, to: 0.15, radius: 0.06, start: 0.6 },
];
const BUBBLE = { line: 0.035, speed: 0.22, grow: 4 };
const curlOf = ({ tip }) => hold((tip[0] + TURN_OVER.past) * TURN_OVER.quick, -1, 1);
const topOf = (shape) => [shape.tip[0] * TOP.follow + curlOf(shape) * TOP.forward, shape.tip[1] + TOP.down];
function flankOf(shape, side) {
const amount = Math.max(0, curlOf(shape) * side);
const [left, top] = topOf(shape);
const sink = shape.tip[1] - TOP.rest;
const last = PLAIN.length - 1;
const placed = (plain, crest, share) => [
side * mix(plain.x, crest.x, amount) + left * share,
mix(plain.y, crest.y, amount) + sink * share,
];
return PLAIN.map(({ bend, end }, i) => [
placed(bend, CREST[i].bend, 1 - i / last),
placed(end, CREST[i].end, Math.max(0, 1 - (i + 1) / last)),
]);
}
function dripOf({ tails }, i) {
const radius = i === 1 ? DRIP.middle : DRIP.side;
const [left, top] = [tails[i][0] * DRIP.inward, tails[i][1] - radius];
const near = Math.min(1, (REACH - radius) / Math.hypot(left, top));
return { left: left * near, top: top * near, radius };
}
function traceEnd(ctx, { left, top, radius }) {
ctx.quadraticCurveTo(left + radius, top + radius, left, top + radius);
ctx.quadraticCurveTo(left - radius, top + radius, left - radius, top);
}
function traceDrips(ctx, shape) {
const drips = shape.tails.map((tail, i) => dripOf(shape, i));
ctx.quadraticCurveTo(HIP.x + shape.sway, HIP.y, drips[0].left + drips[0].radius, drips[0].top);
drips.forEach((drip, i) => {
traceEnd(ctx, drip);
const next = drips[i + 1];
if (!next) return;
const [left, top] = shape.gaps[i];
ctx.quadraticCurveTo(drip.left - drip.radius, top, left, top);
ctx.quadraticCurveTo(next.left + next.radius, top, next.left + next.radius, next.top);
});
const { end } = PLAIN.at(-1);
ctx.quadraticCurveTo(shape.sway - HIP.x, HIP.y, -end.x, end.y);
}
function trace(ctx, shape) {
const top = topOf(shape);
ctx.beginPath();
ctx.moveTo(...top);
for (const [bend, end] of flankOf(shape, 1)) ctx.quadraticCurveTo(...bend, ...end);
traceDrips(ctx, shape);
const back = flankOf(shape, -1);
for (let i = back.length - 1; i >= 0; i--) ctx.quadraticCurveTo(...back[i][0], ...(back[i - 1]?.[1] ?? top));
ctx.closePath();
}
function sidePoints(shape, side) {
const flank = flankOf(shape, side);
const top = topOf(shape);
const [bend, end] = flank[0];
const middle = [0, 1].map((axis) => (top[axis] + end[axis]) / 2 / 2 + bend[axis] / 2);
return [middle, ...flank.map((curve) => curve[1])];
}
function dripPoints(shape, i) {
const { left, top, radius } = dripOf(shape, i);
return [[left, top + radius], [left + radius, top], [left - radius, top]];
}
const outline = (shape) => [
topOf(shape),
...sidePoints(shape, 1),
...sidePoints(shape, -1),
...shape.tails.flatMap((tail, i) => dripPoints(shape, i)),
];
function drawLight(ctx, rim) {
const { x: left, top, low, outer, inner, middle } = LIGHT;
ctx.beginPath();
ctx.moveTo(left, top);
ctx.quadraticCurveTo(outer, middle, left, low);
ctx.quadraticCurveTo(inner, middle, left, top);
ctx.globalAlpha *= LIGHT.shade;
ctx.fillStyle = rim;
ctx.fill();
}
function drawBubbles(ctx, time) {
ctx.beginPath();
for (const { x: left, from, to, radius, start } of BUBBLES) {
const way = (start + time * BUBBLE.speed) % 1;
const size = radius * Math.min(1, way * BUBBLE.grow, (1 - way) * BUBBLE.grow);
const top = mix(from, to, way);
ctx.moveTo(left + size, top);
ctx.arc(left, top, size, 0, TURN);
}
ctx.stroke();
}
function wear(ctx, shape, rim) {
const time = shape.calm || shape.still ? 0 : shape.time + (shape.phase ?? 0);
ctx.save();
ctx.strokeStyle = rim;
ctx.lineWidth = BUBBLE.line;
drawBubbles(ctx, time);
drawLight(ctx, rim);
ctx.restore();
}
const WATER = { trace, outline, wear, face: { top: 0.06, size: 1.05, hole: false } };
Object.assign($out, { WATER });
},
'src/world/kinds/paper.js': ($out, $need, $part, $here) => {
const { TURN } = $need('src/view/room/trace.js');
const { keeperWithin } = $need('src/world/kinds/reach.js');
const NIGHT = '#05070d';
const TOP = { y: -0.52, half: 0.34, follow: 0.3, rest: -0.61 };
const FOLD = { along: 0.18, down: 0.18, shade: 0.6 };
const REACH = 0.63;
const keepIn = keeperWithin(REACH);
const ENDS = {
right: { x: -0.17, y: 0.08 }, middleRight: { x: 0.12, y: -0.04 }, middleLeft: { x: -0.12, y: -0.02 },
left: { x: 0.16, y: 0.08 },
};
const NOTCH = 0.03;
const HOLE = { y: -0.39, radius: 0.058, line: 0.042 };
const RULES = { left: -0.23, right: 0.23, short: 0.11, first: 0.06, apart: 0.11, line: 0.036, shade: 0.6 };
function cardOf({ tip, tails }) {
const [shift, sink] = [tip[0] * TOP.follow, tip[1] - TOP.rest];
const top = TOP.y + sink;
const corner = keepIn(TOP.half + shift, top);
const way = [tails[0][0] - corner[0], tails[0][1] - corner[1]];
const part = FOLD.down / Math.hypot(way[0], way[1]);
const cut = [corner[0] - FOLD.along, corner[1]];
const end = [corner[0] + way[0] * part, corner[1] + way[1] * part];
return { left: keepIn(shift - TOP.half, top), cut, end, flap: [cut[0], end[1]] };
}
const endOf = (tail, way) => keepIn(tail[0] + way.x, tail[1] + way.y);
function traceEnd(ctx, from, to) {
ctx.lineTo(from[0], from[1]);
ctx.lineTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - NOTCH);
ctx.lineTo(to[0], to[1]);
}
function traceStrips(ctx, { tails, gaps }) {
const [first, second, third] = tails;
traceEnd(ctx, first, endOf(first, ENDS.right));
ctx.lineTo(gaps[0][0], gaps[0][1]);
traceEnd(ctx, endOf(second, ENDS.middleRight), second);
const end = endOf(second, ENDS.middleLeft);
ctx.lineTo(end[0], end[1]);
ctx.lineTo(gaps[1][0], gaps[1][1]);
traceEnd(ctx, endOf(third, ENDS.left), third);
}
function trace(ctx, shape) {
const { left, cut, end } = cardOf(shape);
ctx.beginPath();
ctx.moveTo(left[0], left[1]);
ctx.lineTo(cut[0], cut[1]);
ctx.lineTo(end[0], end[1]);
traceStrips(ctx, shape);
ctx.closePath();
}
function outline(shape) {
const { left, cut, end } = cardOf(shape);
return [left, cut, end, ...shape.tails];
}
function drawFlap(ctx, { cut, end, flap }, rim) {
ctx.beginPath();
ctx.moveTo(cut[0], cut[1]);
ctx.lineTo(end[0], end[1]);
ctx.lineTo(flap[0], flap[1]);
ctx.closePath();
ctx.globalAlpha *= FOLD.shade;
ctx.fillStyle = rim;
ctx.fill();
}
function drawHolePunch(ctx, left, rim) {
ctx.beginPath();
ctx.arc(left, HOLE.y, HOLE.radius, 0, TURN);
ctx.fillStyle = NIGHT;
ctx.fill();
ctx.strokeStyle = rim;
ctx.lineWidth = HOLE.line;
ctx.stroke();
}
function drawRules(ctx, rim) {
const { left, right, short, first, apart } = RULES;
ctx.beginPath();
ctx.moveTo(left, first);
ctx.lineTo(right, first);
ctx.moveTo(left, first + apart);
ctx.lineTo(right - short, first + apart);
ctx.globalAlpha *= RULES.shade;
ctx.strokeStyle = rim;
ctx.lineWidth = RULES.line;
ctx.stroke();
}
function wear(ctx, shape, rim) {
ctx.save();
drawHolePunch(ctx, shape.tip[0] * TOP.follow, rim);
drawFlap(ctx, cardOf(shape), rim);
drawRules(ctx, rim);
ctx.restore();
}
const PAPER = { trace, outline, wear, face: { top: 0, size: 1.08, hole: false } };
Object.assign($out, { PAPER });
},
'src/world/kinds/reach.js': ($out, $need, $part, $here) => {
const keeperWithin = (reach) => (left, top) => {
const part = Math.min(1, reach / Math.hypot(left, top));
return [left * part, top * part];
};
Object.assign($out, { keeperWithin });
},
'src/world/kinds/moth.js': ($out, $need, $part, $here) => {
const { TURN } = $need('src/view/room/trace.js');
const { keeperWithin } = $need('src/world/kinds/reach.js');
const REACH = 0.62;
const near = keeperWithin(REACH);
const REST_LOW = 0.42;
const REST_END = 0.02;
const DRAG = 0.5;
const BEAT = { upper: 0.14, lower: 0.08, spot: 0.08, drop: 0.06 };
const HEAD = { crown: { x: 0.21, y: -0.64 }, neck: { x: 0.13, y: -0.33 } };
const UPPER = { rise: { x: 0.36, y: -0.39 }, tip: { x: 0.61, y: -0.21 }, edge: { x: 0.57, y: -0.04 }, corner: { x: 0.44, y: 0.04 } };
const CUT = { under: { x: 0.31, y: 0 }, deep: { x: 0.15, y: 0 }, over: { x: 0.46, y: 0.11 } };
const LOWER = { lift: 0.05, under: { x: 0.28, y: 0.52 }, waist: 0.32, sag: 0.02, side: { x: 0.13, y: 0.41 } };
const ANTENNA = { root: { x: 0.02, y: -0.57 }, over: { x: 0.26, y: -0.75 }, end: { x: 0.45, y: -0.43 }, under: { x: 0.21, y: -0.42 } };
const SPOT = { x: 0.39, y: -0.16, ring: 0.095, line: 0.045, dot: 0.038 };
const foldOf = ({ still, calm, wave }) => (still || calm ? 0 : (1 - Math.cos(wave)) / 2);
function headOf({ tip }, side) {
const lean = tip[0] / 2;
const at = ({ x: out, y: down }, share = 1) => near(side * out + lean * share, down);
return [[at(HEAD.crown, 2), at(HEAD.neck)]];
}
function upperOf(shape, side, { x: out, y: down }) {
const fold = foldOf(shape);
const lag = (shape.tails[1][0] - REST_END) * DRAG;
const sag = ((shape.tails[0][1] + shape.tails[2][1]) / 2 - REST_LOW) * DRAG;
return near(side * (out - BEAT.upper * fold) + lag, down + BEAT.drop * fold + sag);
}
function upperWing(shape, side) {
const at = (point) => upperOf(shape, side, point);
const still = ({ x: out, y: down }) => near(side * out, down);
return [
[at(UPPER.rise), at(UPPER.tip)],
[at(UPPER.edge), at(UPPER.corner)],
[at(CUT.under), still(CUT.deep)],
];
}
function lowerWing(shape, side) {
const { tails, gaps } = shape;
const hand = side > 0 ? 0 : 1;
const tail = tails[hand * 2];
const gap = gaps[hand];
const inward = BEAT.lower * foldOf(shape) * side;
const end = near(tail[0] - inward, tail[1] - LOWER.lift);
const over = near(side * CUT.over.x - inward, CUT.over.y);
return [
[over, end],
[near(side * LOWER.under.x, LOWER.under.y), near(gap[0] * LOWER.waist, gap[1] + LOWER.sag)],
[near(side * LOWER.side.x, LOWER.side.y), near(...tails[1])],
];
}
const sideOf = (shape, side) => [...headOf(shape, side), ...upperWing(shape, side), ...lowerWing(shape, side)];
const curve = (ctx, [left, top], [endLeft, endTop]) => ctx.quadraticCurveTo(left, top, endLeft, endTop);
function trace(ctx, shape) {
const crown = near(...shape.tip);
const right = sideOf(shape, 1);
const left = sideOf(shape, -1);
ctx.beginPath();
ctx.moveTo(...crown);
for (const [bend, end] of right) curve(ctx, bend, end);
for (let i = left.length - 1; i >= 0; i--) curve(ctx, left[i][0], i ? left[i - 1][1] : crown);
ctx.closePath();
}
const middleOf = (from, bend, to) => [0, 1].map((axis) => (from[axis] + to[axis]) / 2 / 2 + bend[axis] / 2);
function sidePoints(shape, side) {
const [[crown, neck], [, tip], [edge, corner], , [, tail]] = sideOf(shape, side);
return [middleOf(near(...shape.tip), crown, neck), tip, middleOf(tip, edge, corner), tail];
}
const outline = (shape) => [shape.tip, shape.tails[1], ...sidePoints(shape, 1), ...sidePoints(shape, -1)];
function traceAntennae(ctx, { tip }) {
const lean = tip[0] / 2;
const at = ({ x: out, y: down }, side) => near(side * out + lean, down);
const root = at(ANTENNA.root, 1);
ctx.moveTo(...at(ANTENNA.end, -1));
curve(ctx, at(ANTENNA.over, -1), root);
curve(ctx, at(ANTENNA.over, 1), at(ANTENNA.end, 1));
curve(ctx, at(ANTENNA.under, 1), root);
curve(ctx, at(ANTENNA.under, -1), at(ANTENNA.end, -1));
}
function traceRounds(ctx, shape, radius) {
const out = SPOT.x + (BEAT.upper - BEAT.spot) * foldOf(shape);
for (let side = -1; side <= 1; side += 2) {
const [left, top] = upperOf(shape, side, { x: out, y: SPOT.y });
ctx.moveTo(left + radius, top);
ctx.arc(left, top, radius, 0, TURN);
}
}
function wear(ctx, shape, rim) {
ctx.save();
ctx.beginPath();
traceRounds(ctx, shape, SPOT.ring);
ctx.strokeStyle = rim;
ctx.lineWidth = SPOT.line;
ctx.stroke();
ctx.beginPath();
traceRounds(ctx, shape, SPOT.dot);
traceAntennae(ctx, shape);
ctx.fillStyle = rim;
ctx.fill();
ctx.restore();
}
const MOTH = { trace, outline, wear, face: { top: -0.12, size: 1, hole: false } };
Object.assign($out, { MOTH });
},
'src/world/kinds/crate.js': ($out, $need, $part, $here) => {
const { hold } = $need('src/view/cast/springs.js');
const { TURN } = $need('src/view/room/trace.js');
const NIGHT = '#05070d';
const BOXES = [
{ top: -0.46, low: -0.18, half: 0.36 },
{ top: -0.11, low: 0.17, half: 0.43 },
{ top: 0.24, low: 0.49, half: 0.365 },
];
const NECK = 0.275;
const REACH = 0.63;
const SHIFT = { top: -0.065, middle: 0.085, low: -0.025 };
const LAG = { top: 0.8, low: 0.15 };
const WOBBLE = { top: 0.9, low: -0.4 };
const LIFT = { radius: 0.11, hole: 0.05, rise: 0.03 };
const SLOT = { top: -0.43, tall: 0.22, half: 0.27, follow: 0.5, line: 0.025, shade: 0.5 };
const SEAM = { line: 0.065, shade: 0.8 };
const RIB = { line: 0.04, shade: 0.45, apart: 0.19, inset: 0.065 };
const EYE_SIZE = 1.1;
const EYE_HIGH = -0.2;
function within({ top, low, half }, side) {
const most = Math.sqrt(REACH ** 2 - Math.max(-top, low) ** 2) - half;
return hold(side, -most, most);
}
function sidesOf({ tip, tails, sway }) {
const hem = tails.reduce((sum, [left]) => sum + left, 0) / tails.length;
const top = within(BOXES[0], SHIFT.top + tip[0] * LAG.top + sway * WOBBLE.top);
const low = within(BOXES[2], SHIFT.low + hem * LAG.low + sway * WOBBLE.low);
return [top, within(BOXES[1], (top + low) / 2 + SHIFT.middle), low];
}
function traceRight(ctx, sides) {
BOXES.forEach(({ top, low, half }, i) => {
ctx.lineTo(sides[i] + half, top);
ctx.lineTo(sides[i] + half, low);
const next = BOXES[i + 1];
if (!next) return;
const neck = (sides[i] + sides[i + 1]) / 2 + NECK;
ctx.lineTo(neck, low);
ctx.lineTo(neck, next.top);
});
}
function traceLeft(ctx, sides) {
for (let i = BOXES.length - 1; i >= 0; i--) {
const { top, low, half } = BOXES[i];
ctx.lineTo(sides[i] - half, low);
const next = BOXES[i - 1];
if (!next) return;
ctx.lineTo(sides[i] - half, top);
const neck = (sides[i] + sides[i - 1]) / 2 - NECK;
ctx.lineTo(neck, top);
ctx.lineTo(neck, next.low);
}
}
function trace(ctx, shape) {
const sides = sidesOf(shape);
const [{ top, half }] = BOXES;
ctx.beginPath();
ctx.moveTo(sides[0] - half, top);
ctx.arc(sides[0], top, LIFT.radius, TURN / 2, TURN);
traceRight(ctx, sides);
traceLeft(ctx, sides);
ctx.closePath();
}
function outline(shape) {
const sides = sidesOf(shape);
const corners = BOXES.flatMap(({ top, low, half }, i) => [-half, half].flatMap((side) => [
[sides[i] + side, top], [sides[i] + side, low],
]));
return [...corners, [sides[0], BOXES[0].top - LIFT.radius]];
}
function strokeRim(ctx, { rim, full }, { line, shade }) {
ctx.globalAlpha = full * shade;
ctx.strokeStyle = rim;
ctx.lineWidth = line;
ctx.stroke();
}
function drawSeams(ctx, sides, pen) {
ctx.beginPath();
for (let i = 1; i < BOXES.length; i++) {
const [upper, lower] = [BOXES[i - 1], BOXES[i]];
const middle = (upper.low + lower.top) / 2;
ctx.moveTo(Math.max(sides[i - 1] - upper.half, sides[i] - lower.half), middle);
ctx.lineTo(Math.min(sides[i - 1] + upper.half, sides[i] + lower.half), middle);
}
strokeRim(ctx, pen, SEAM);
}
function drawRibs(ctx, sides, pen) {
ctx.beginPath();
for (let i = 1; i < BOXES.length; i++) {
const { top, low } = BOXES[i];
for (let place = -1; place <= 1; place++) {
ctx.moveTo(sides[i] + place * RIB.apart, top + RIB.inset);
ctx.lineTo(sides[i] + place * RIB.apart, low - RIB.inset);
}
}
strokeRim(ctx, pen, RIB);
}
function drawHoles(ctx, sides, pen) {
ctx.fillStyle = NIGHT;
ctx.beginPath();
ctx.arc(sides[0], BOXES[0].top - LIFT.rise, LIFT.hole, 0, TURN);
ctx.rect(sides[0] * SLOT.follow - SLOT.half, SLOT.top, SLOT.half * 2, SLOT.tall);
ctx.fill();
strokeRim(ctx, pen, SLOT);
}
function wear(ctx, shape, rim) {
const sides = sidesOf(shape);
ctx.save();
const pen = { rim, full: ctx.globalAlpha };
drawSeams(ctx, sides, pen);
if (!shape.still) drawRibs(ctx, sides, pen);
drawHoles(ctx, sides, pen);
ctx.restore();
}
const face = { top: SLOT.top + SLOT.tall / 2 - EYE_HIGH * EYE_SIZE, size: EYE_SIZE, hole: false };
const CRATE = { trace, outline, wear, face };
Object.assign($out, { CRATE });
},
'src/world/kinds/chip.js': ($out, $need, $part, $here) => {
const { TURN } = $need('src/view/room/trace.js');
const { hold } = $need('src/view/cast/springs.js');
const BODY = 0.38;
const APART = 0.23;
const PLACES = [-APART, 0, APART];
const HALF = 0.055;
const SIDES = 4;
const PINS = SIDES * PLACES.length;
const FRAMES = [
{ along: [1, 0], out: [0, -1] }, { along: [0, 1], out: [1, 0] },
{ along: [-1, 0], out: [0, 1] }, { along: [0, -1], out: [-1, 0] },
];
const [TOP, RIGHT, BOTTOM] = [0, 1, 2];
const PIN = { rest: 0.135, least: 0.095, most: 0.18 };
const STEP = { size: 0.032, rounds: 2 };
const TIP_REST = -0.61;
const SIDE_TAIL = 0.42;
const MIDDLE_TAIL = 0.53;
const TAIL_REST = [SIDE_TAIL, MIDDLE_TAIL, SIDE_TAIL];
const TRAIL = { side: 0.4, upper: 1.4, lower: 0.45 };
const CORE = { half: 0.25, width: 0.035, shade: 0.45, dot: 0.035, mark: -0.175 };
const WIRE = { beside: 0.12, edge: 0.25 };
const WIRES = [
{ from: [WIRE.edge, -WIRE.beside], to: [BODY, -WIRE.beside] },
{ from: [-WIRE.edge, WIRE.beside], to: [-BODY, WIRE.beside] },
{ from: [WIRE.beside, WIRE.edge], to: [WIRE.beside, BODY] },
];
const isStill = (shape) => Boolean(shape.still || shape.calm);
function trailOf({ tip, tails }, side, place) {
if (side === BOTTOM) return Math.max(0, tails[place][1] - TAIL_REST[place]) * TRAIL.lower;
if (side === TOP) return tails[1][1] < TAIL_REST[1] ? (tip[1] - TIP_REST) * TRAIL.upper : 0;
return Math.max(0, side === RIGHT ? tip[0] : -tip[0]) * TRAIL.side;
}
function lengthOf(shape, pin) {
if (isStill(shape)) return PIN.rest;
const [side, place] = [Math.floor(pin / PLACES.length), pin % PLACES.length];
const step = STEP.size * Math.sin(shape.wave - (pin / PINS) * STEP.rounds * TURN);
return hold(PIN.rest + step + trailOf(shape, side, place), PIN.least, PIN.most);
}
function pointOf(side, along, out) {
const frame = FRAMES[side];
return [frame.along[0] * along + frame.out[0] * out, frame.along[1] * along + frame.out[1] * out];
}
function trace(ctx, shape) {
ctx.beginPath();
ctx.rect(-BODY, -BODY, BODY * 2, BODY * 2);
for (let pin = 0; pin < PINS; pin++) {
const [side, place] = [Math.floor(pin / PLACES.length), PLACES[pin % PLACES.length]];
const [left, top] = pointOf(side, place - HALF, BODY);
const [right, bottom] = pointOf(side, place + HALF, BODY + lengthOf(shape, pin));
ctx.rect(left, top, right - left, bottom - top);
}
}
function outline(shape) {
return Array.from({ length: PINS }, (_, pin) => {
const side = Math.floor(pin / PLACES.length);
return pointOf(side, PLACES[pin % PLACES.length], BODY + lengthOf(shape, pin));
});
}
function drawWires(ctx) {
ctx.beginPath();
for (const { from, to } of WIRES) {
ctx.moveTo(...from);
ctx.lineTo(...to);
}
ctx.stroke();
}
function drawMark(ctx, rim) {
ctx.beginPath();
ctx.arc(CORE.mark, CORE.mark, CORE.dot, 0, TURN);
ctx.fillStyle = rim;
ctx.fill();
}
function wear(ctx, shape, rim) {
ctx.save();
drawMark(ctx, rim);
ctx.strokeStyle = rim;
ctx.globalAlpha *= CORE.shade;
ctx.lineWidth = CORE.width;
ctx.strokeRect(-CORE.half, -CORE.half, CORE.half * 2, CORE.half * 2);
if (!shape.still) drawWires(ctx);
ctx.restore();
}
const CHIP = { trace, outline, wear, face: { top: 0.18, size: 1.1, hole: false } };
Object.assign($out, { CHIP });
},
'src/world/kinds/carriage.js': ($out, $need, $part, $here) => {
const { hold } = $need('src/view/cast/springs.js');
const { TURN } = $need('src/view/room/trace.js');
const NIGHT = '#05070d';
const CHIMNEY = { top: 0.095, neck: 0.06, follow: 0.5, foot: -0.47 };
const ROOF = { side: 0.345, bend: -0.51, shoulder: -0.2 };
const WALL = { side: 0.365, low: 0.19 };
const BEAM = { side: 0.47, top: 0.18, low: 0.32, inset: 0.01, height: 0.1, shade: 0.75 };
const CATCHER = { side: 0.33, drop: 0.09, high: 0.34, deep: 0.38, tooth: 0.43 };
const ARCH = { side: 0.26, shoulder: -0.17, bend: -0.43, top: -0.43, width: 0.04 };
const HEADLAMP = { high: -0.31, radius: 0.078, ring: 0.047, width: 0.022 };
const PANE = { apart: 0.18, wide: 0.13, high: 0.065, tall: 0.09 };
const FRAME = { inner: 0.025, wide: 0.23, high: -0.24, tall: 0.25, width: 0.03, shade: 0.45 };
const LIGHT = { rate: 2.5, dark: 0.22 };
const PANES = 3;
const chimneyAt = (tip) => tip[0] * CHIMNEY.follow;
const cutHigh = (gap) => hold(gap[1] + CATCHER.drop, CATCHER.high, CATCHER.deep);
const toothLow = (tail) => Math.max(tail[1], CATCHER.tooth);
function traceRoofRight(ctx, { tip, sway }) {
const middle = chimneyAt(tip);
ctx.moveTo(middle - CHIMNEY.neck, CHIMNEY.foot);
ctx.lineTo(middle - CHIMNEY.top, tip[1]);
ctx.lineTo(middle + CHIMNEY.top, tip[1]);
ctx.lineTo(middle + CHIMNEY.neck, CHIMNEY.foot);
ctx.quadraticCurveTo(ROOF.side, ROOF.bend, ROOF.side, ROOF.shoulder);
ctx.lineTo(WALL.side + sway, WALL.low);
}
function traceBeamEnd(ctx, side, [from, to]) {
ctx.lineTo(side * BEAM.side, from);
ctx.lineTo(side * BEAM.side, to);
}
function traceCatcher(ctx, { tails, gaps }) {
ctx.lineTo(CATCHER.side, BEAM.low);
for (let i = 0; i < tails.length; i++) {
ctx.lineTo(tails[i][0], toothLow(tails[i]));
if (i < gaps.length) ctx.lineTo(gaps[i][0], cutHigh(gaps[i]));
}
ctx.lineTo(-CATCHER.side, BEAM.low);
}
function trace(ctx, shape) {
const { tip, sway } = shape;
ctx.beginPath();
traceRoofRight(ctx, shape);
traceBeamEnd(ctx, 1, [BEAM.top, BEAM.low]);
traceCatcher(ctx, shape);
traceBeamEnd(ctx, -1, [BEAM.low, BEAM.top]);
ctx.lineTo(sway - WALL.side, WALL.low);
ctx.lineTo(-ROOF.side, ROOF.shoulder);
ctx.quadraticCurveTo(-ROOF.side, ROOF.bend, chimneyAt(tip) - CHIMNEY.neck, CHIMNEY.foot);
ctx.closePath();
}
const sidePoints = (side) => [[side * ROOF.side, ROOF.shoulder], [side * BEAM.side, BEAM.top], [side * BEAM.side, BEAM.low]];
const chimneyCorners = (tip) => [-1, 1].map((side) => [chimneyAt(tip) + side * CHIMNEY.top, tip[1]]);
const outline = ({ tip, tails }) => [
...chimneyCorners(tip), ...sidePoints(1), ...sidePoints(-1), ...tails.map((tail) => [tail[0], toothLow(tail)]),
];
function drawRoofLine(ctx, rim) {
ctx.beginPath();
ctx.moveTo(-ARCH.side, ARCH.shoulder);
ctx.quadraticCurveTo(-ARCH.side, ARCH.bend, 0, ARCH.top);
ctx.quadraticCurveTo(ARCH.side, ARCH.bend, ARCH.side, ARCH.shoulder);
ctx.strokeStyle = rim;
ctx.lineWidth = ARCH.width;
ctx.lineCap = 'round';
ctx.stroke();
}
function drawDisc(ctx, radius) {
ctx.beginPath();
ctx.arc(0, HEADLAMP.high, radius, 0, TURN);
}
function drawHeadLamp(ctx, rim) {
ctx.fillStyle = rim;
drawDisc(ctx, HEADLAMP.radius);
ctx.fill();
ctx.strokeStyle = NIGHT;
ctx.lineWidth = HEADLAMP.width;
drawDisc(ctx, HEADLAMP.ring);
ctx.stroke();
}
function litCount({ time, calm, still }) {
if (calm || still) return PANES;
return 1 + (Math.floor(time * LIGHT.rate) % PANES);
}
function drawPanes(ctx, shape) {
const lit = litCount(shape);
const alpha = ctx.globalAlpha;
for (let i = 0; i < PANES; i++) {
ctx.globalAlpha = i < lit ? alpha : alpha * LIGHT.dark;
ctx.fillRect((i - 1) * PANE.apart - PANE.wide / 2, PANE.high, PANE.wide, PANE.tall);
}
ctx.globalAlpha = alpha;
}
function drawFrames(ctx, rim) {
ctx.save();
ctx.globalAlpha *= FRAME.shade;
ctx.strokeStyle = rim;
ctx.lineWidth = FRAME.width;
ctx.strokeRect(FRAME.inner, FRAME.high, FRAME.wide, FRAME.tall);
ctx.strokeRect(-FRAME.inner - FRAME.wide, FRAME.high, FRAME.wide, FRAME.tall);
ctx.restore();
}
function drawBeam(ctx) {
const half = BEAM.side - BEAM.inset;
ctx.globalAlpha *= BEAM.shade;
ctx.fillRect(-half, BEAM.top + BEAM.inset, half + half, BEAM.height);
}
function wear(ctx, shape, rim) {
ctx.save();
if (!shape.still) {
drawRoofLine(ctx, rim);
drawFrames(ctx, rim);
}
drawHeadLamp(ctx, rim);
ctx.fillStyle = rim;
drawPanes(ctx, shape);
drawBeam(ctx);
ctx.restore();
}
const CARRIAGE = { trace, outline, wear, face: { top: 0.11, size: 1.1, hole: false } };
Object.assign($out, { CARRIAGE });
},
'src/world/gl.js': ($out, $need, $part, $here) => {
Object.assign($out, { createPainter });
const { FRONTS } = $need('src/world/fronts.js');
const { NOISE_SIZE, createNoise } = $need('src/world/noise.js');
const { FRAGMENT, MOST, VERTEX } = $need('src/world/shader.js');
const { ZONES } = $need('src/world/zones.js');
const LOOK = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' };
const UNITS = { uNoise: 0, uAwake: 1, uAsleep: 2 };
const AXES = 2;
const LAMP_PARTS = 3;
const RIM = { [FRONTS.line]: 5, [FRONTS.ring]: 6 };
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
async function createPainter(canvas, win) {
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
},
'src/world/shader.js': ($out, $need, $part, $here) => {
const MOST = { lamps: 8, foes: 8 };
const VERTEX = `#version 300 es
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
  c += uGlow * rim * .75;
  c *= mix(uShade.z, 1., smoothstep(uShade.x * .45, uShade.x, vPixel.y) * fall(uShade.y, uShade.y + (uScreen.y - uShade.y) * .6, vPixel.y));
  float grain = texture(uNoise, gl_FragCoord.xy / 256.).g - .5;
  c *= 1. + grain * .11;
  colour = vec4((c + grain * .008) * uMix.w, uMix.w);
}`;
const FRAGMENT = [HEAD, WARP, TRAIN, WEATHER, AWAKE, DARK, TONED, MAIN].join('\n');
Object.assign($out, { MOST, VERTEX, FRAGMENT });
},
'src/world/noise.js': ($out, $need, $part, $here) => {
Object.assign($out, { createNoise });
const { seeded } = $need('src/core/random.js');
const { smooth } = $need('src/view/cast/springs.js');
const NOISE_SIZE = 256;
const CHANNELS = 4;
const FULL = 255;
const OCTAVES = [{ cells: 4, weight: 0.5 }, { cells: 8, weight: 0.27 }, { cells: 16, weight: 0.15 }, { cells: 32, weight: 0.08 }];
const SEED = 7;
function createGrid(random, cells) {
const values = Float32Array.from({ length: cells * cells }, random);
const valueAt = (column, row) => values[(row % cells) * cells + (column % cells)];
return (left, top) => {
const [column, row] = [Math.floor(left), Math.floor(top)];
const [across, down] = [smooth(left - column), smooth(top - row)];
const upper = valueAt(column, row) * (1 - across) + valueAt(column + 1, row) * across;
const lower = valueAt(column, row + 1) * (1 - across) + valueAt(column + 1, row + 1) * across;
return upper * (1 - down) + lower * down;
};
}
function createNoise() {
const random = seeded(SEED);
const layers = OCTAVES.map(({ cells, weight }) => ({ at: createGrid(random, cells), step: cells / NOISE_SIZE, weight }));
const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * CHANNELS).fill(FULL);
for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
const [left, top] = [i % NOISE_SIZE, Math.floor(i / NOISE_SIZE)];
const cloud = layers.reduce((sum, { at, step, weight }) => sum + at(left * step, top * step) * weight, 0);
bytes[i * CHANNELS] = cloud * FULL;
bytes[i * CHANNELS + 1] = random() * FULL;
}
return bytes;
}
Object.assign($out, { NOISE_SIZE });
},
'src/world/fronts.js': ($out, $need, $part, $here) => {
Object.assign($out, { frontOf, freshLight });
const { centerOf } = $need('src/core/geometry.js');
const FRONTS = { line: 1, ring: 2 };
const RUN = { least: 0.2, perUnit: 0.034, most: 0.5, past: 1.2 };
const FRESH = 1.6;
const RAGGED = 0.7;
const origins = new WeakMap();
function originOf(part, hole) {
if (!origins.has(part)) origins.set(part, hole ?? centerOf(part.shape));
return origins.get(part);
}
const isFreed = ({ slide }) => !slide[0] && !slide[1];
const depthOf = ([left, top], slide) => left * slide[0] + top * slide[1];
function headAt(age, far) {
const done = Math.min(1, age / Math.min(RUN.most, RUN.least + RUN.perUnit * far));
return (far + RUN.past) * done * (2 - done);
}
function pathOf(part, hole) {
if (isFreed(part)) {
const at = originOf(part, hole);
return { kind: FRONTS.ring, at, far: Math.max(...part.shape.map(([left, top]) => Math.hypot(left - at[0], top - at[1]))) };
}
const depths = part.shape.map((corner) => depthOf(corner, part.slide));
const line = Math.min(...depths);
return { kind: FRONTS.line, at: part.slide, line, far: Math.max(...depths) - line };
}
function frontOf(part, age, hole) {
if (age >= RUN.most) return null;
const path = pathOf(part, hole);
const head = headAt(age, path.far);
return head >= path.far + RUN.past ? null : { ...path, head, ragged: RAGGED };
}
function freshLight(age) {
const left = Math.max(0, 1 - age / FRESH);
return left * left * (1 + 2 * (1 - left));
}
Object.assign($out, { FRONTS });
},
'src/world/frame.js': ($out, $need, $part, $here) => {
Object.assign($out, { wonShare, frameOf, zonesInSight });
const { BOARD, BOARD_FRAME } = $need('src/core/board.js');
const { areaOf } = $need('src/core/geometry.js');
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { hold, mix, smooth } = $need('src/view/cast/springs.js');
const { isWide, wordScale } = $need('src/view/layout.js');
const { aimOf } = $need('src/view/room/aim.js');
const { layerShare } = $need('src/view/scene/board-blend.js');
const { wideOf } = $need('src/view/stage.js');
const { FRONTS, freshLight, frontOf } = $need('src/world/fronts.js');
const { boardMap, carriedMap, mixMaps, roomMap, screenMap } = $need('src/world/sheet.js');
const { ZONES, isAwake, roomsOf, spotOf } = $need('src/world/zones.js');
const PIECES = [...ROOMS, KERNEL];
const KERNEL_ZONE = KERNEL.sector;
const MOST_PIXELS = 4000;
const GROUND = { ahead: 0.35, fresh: 1.15, light: 0.95, tone: 1, gain: 0.5 };
const LANTERN = { radius: 2.6, light: 0.34 };
const FOE_GLOW = 2.4;
const GLASS = { open: 0.26, closed: 0.17, thin: 0.66, table: 0.86 };
const CALM_GLASS = { light: 0.8, quiet: 0.8, tone: 0.8 };
const AWAKE_GLASS = { light: 0.88, quiet: 0.4, tone: 0.8 };
const SHINING_GLASS = { light: 1.2, quiet: 0, tone: 0.5 };
const RIM = { room: 1.06, board: 1.03, alpha: 0.8 };
const PATCH = { radius: 2.5, light: -0.72 };
const WAKE = { seconds: 0.95, ragged: 60, gone: 0.3 };
const BACKDROP = { board: 0.24, awake: 0.25, room: 0.5, won: 0.3, light: 0.9, tone: 0.35, zoom: 0.1, step: 0.13, soft: 1.6 };
const BESIDE = { room: 0.36, soft: 2.4 };
const DEPTH = { first: 0.4, layer: 0.15, last: 0.8 };
const SHADE = { top: 104, bottom: 176, light: 0.24 };
const OPENING = { tone: 0.5, ragged: 110, title: 310, eyes: 10 };
const AWARD = { zoom: 0.07, tone: 0.15, table: 0.62 };
const STILL = { x: 0, y: 0 };
const cornersOf = ({ width, height }) => [[0, 0], [width, 0], [width, height], [0, height]];
const middleOf = ({ width, height }) => [width / 2, height / 2];
function placeOf({ camera, size, shift }, { x: left, y: top, k }) {
const wide = wideOf(camera);
return {
wide, at: [(left - camera.x) * camera.s * wide + size.width / 2 + shift.x, (top - camera.y) * camera.s + size.height / 2 + shift.y],
unit: k * camera.s,
};
}
const pixelIn = ({ at, unit, wide = 1 }) => ([left, top]) => [at[0] + left * unit * wide, at[1] + top * unit];
const rimOf = (shape, grown, toPixel) => shape.map(([left, top]) => toPixel([left * grown, top * grown]));
const isGoingHome = ({ flight }) => flight?.kind === 'out';
function spreadOf({ state, calm }) {
const layer = state.run?.layers.at(-1);
if (!layer?.last || layer.room.over !== 'won') return 0;
if (isGoingHome(state)) return calm ? 0 : 1 - smooth(Math.min(1, state.flight.elapsed / WAKE.gone));
return calm ? 1 : Math.min(1, layer.since / WAKE.seconds);
}
function depthOf({ state, passed }) {
const layers = state.run?.layers ?? [];
return layers.slice(1).reduce((sum, layer, i) => sum + passed(layers[i], layer), 0);
}
const awakeMap = (size, zone) => screenMap(size, { shape: ZONES[zone].shape, view: ZONES[zone].view });
function layerMap(view, layer, now) {
const { size } = view.stage;
const { sector, id } = view.state.run;
const rest = placeOf({ camera: view.restOf(layer), size, shift: STILL }, layer.frame);
const own = roomMap(rest, layer.room.shape, { shape: ZONES[sector].shape, view: spotOf(sector, id, layer.index) });
const share = smooth(view.spread);
const map = share ? mixMaps(own, awakeMap(size, sector), { share, pixel: middleOf(size) }) : own;
return carriedMap(map, { rest, now });
}
function wakeMap(view) {
const { stage, state, spread } = view;
const layer = state.run.layers.at(-1);
const near = layerMap({ ...view, spread: 1 }, layer, placeOf(stage, layer.frame));
if (!isGoingHome(state)) return near;
return mixMaps(near, awakeMap(stage.size, state.run.sector), { share: 1 - spread, pixel: middleOf(stage.size) });
}
function frontInPixels(front, { at, unit }) {
const { kind, head, ragged } = front;
const line = kind === FRONTS.ring
? [...pixelIn({ at, unit })(front.at), 0]
: [...front.at, -(at[0] * front.at[0] + at[1] * front.at[1] + front.line * unit)];
return { kind, line, head: head * unit, ragged: ragged * unit };
}
function partPane(cell, part) {
const age = cell.view.timeOf(cell.layer.room) - part.born;
const front = cell.view.calm ? null : frontOf(part, age, cell.layer.hole);
const fresh = cell.view.calm ? 0 : freshLight(age);
return {
...cell.base, points: part.shape.map(cell.toPixel), lit: 1, light: mix(cell.base.light, GROUND.fresh, fresh),
quiet: cell.base.quiet * mix(1, ZONES[cell.base.zone].fresh, fresh), ahead: GROUND.ahead, front: front && frontInPixels(front, cell.now),
};
}
function gainPanes({ view, layer, base, toPixel }) {
const { state } = view;
const live = state.mode === 'room' && layer === state.run.layers.at(-1);
const { preview } = aimOf(layer.room, { live, aim: state.aim });
if (!preview || preview.hits.length) return [];
return preview.gains.map((shape) => ({ ...base, points: shape.map(toPixel), lit: GROUND.gain }));
}
function groundPane({ view, layer, base, now, toPixel }) {
const { room } = layer;
const foes = room.foes.map((foe) => [...toPixel([foe.x, foe.y]), FOE_GLOW * now.unit]);
const lantern = view.hero && { at: view.hero, radius: LANTERN.radius * now.unit, light: LANTERN.light };
return { ...base, points: room.shape.map(toPixel), lit: 0, foes, lantern: room.over ? null : lantern };
}
function shadeOnLight({ spread, hero }, { unit }) {
return { rim: RIM.alpha * spread, patch: hero && spread ? { at: hero, radius: PATCH.radius * unit, light: PATCH.light * spread } : null };
}
function layerPanes(view, layer) {
const { stage, state } = view;
const next = state.run.layers[layer.index + 1];
const alpha = layerShare(state.flight) * (next ? 1 - view.passed(layer, next) : 1);
const now = placeOf(stage, layer.frame);
if (now.unit > MOST_PIXELS || alpha <= 0) return [];
now.unit *= view.calm ? 1 : Math.max(layer.grow, 1 / MOST_PIXELS);
const light = mix(GROUND.light, BACKDROP.light, view.spread);
const tone = mix(GROUND.tone, BACKDROP.tone, view.spread);
const { rim, patch } = shadeOnLight(view, now);
const base = {
zone: state.run.sector, map: layerMap(view, layer, now), light, tone, quiet: 1 - view.spread, alpha: alpha * view.veil, lantern: patch,
};
const cell = { view, layer, base, now, toPixel: pixelIn(now) };
const edge = { ...base, points: rimOf(layer.room.shape, RIM.room, cell.toPixel), lit: 0, lantern: null, alpha: base.alpha * rim };
const panes = [groundPane(cell), ...layer.room.claimed.map((part) => partPane(cell, part)), ...gainPanes(cell)];
return rim ? [edge, ...panes] : panes;
}
function awardRing({ act, stage }) {
const { width, height } = stage.size;
const room = PIECES.find(({ id }) => id === act.room);
return { at: placeOf(stage, room).at, head: act.spread * (Math.hypot(width, height) + WAKE.ragged) };
}
const isAward = ({ act }) => act?.name === 'award';
const shineOf = (view) => (isAward(view) ? view.act.glory * smooth(view.act.spread) : 0);
const mixLooks = (from, to, share) => Object.fromEntries(Object.keys(from).map((name) => [name, mix(from[name], to[name], share)]));
function glassOf(view, { sector }, [left, top]) {
const rest = isAwake(sector, view.state) ? AWAKE_GLASS : CALM_GLASS;
if (!isAward(view) || ![sector, KERNEL_ZONE].includes(view.act.zone)) return rest;
const { zone, glory } = view.act;
const { at, head } = awardRing(view);
const share = hold((head - Math.hypot(left - at[0], top - at[1])) / WAKE.ragged, 0, 1);
return mixLooks(zone === sector ? CALM_GLASS : rest, mixLooks(rest, SHINING_GLASS, glory), share);
}
function piecePane(view, room, alpha) {
const light = view.lightOf(room.id);
const isOpen = view.state.board.open.includes(room.id);
const now = placeOf(view.stage, room);
return {
zone: room.sector, map: boardMap(view.stage, room.sector), points: room.shape.map(pixelIn(now)),
lit: Math.max(light, isOpen ? GLASS.open : GLASS.closed), alpha: alpha * (isOpen ? 1 : mix(GLASS.thin, 1, light)),
...glassOf(view, room, now.at),
};
}
function boardPanes(view) {
const { run } = view.state;
const alpha = view.veil * (run ? 1 - view.passed(null, run.layers[0]) : 1);
if (alpha <= 0 || !view.showsBoard) return [];
const toPixel = pixelIn(placeOf(view.stage, BOARD_FRAME));
const table = {
zone: KERNEL_ZONE, map: boardMap(view.stage, KERNEL_ZONE), points: BOARD.map(toPixel), lit: 0, light: 1, tone: 0,
alpha: alpha * mix(GLASS.table, AWARD.table, shineOf(view)),
};
const edge = { ...table, points: rimOf(BOARD, RIM.board, toPixel), alpha: alpha * RIM.alpha };
return [edge, table, ...PIECES.map((room) => piecePane(view, room, alpha))];
}
function wakeFront(view) {
const layer = view.state.run.layers.at(-1);
const at = pixelIn(placeOf(view.stage, layer.frame))(layer.hole ?? [0, 0]);
const { width, height } = view.stage.size;
const head = view.spread * (Math.hypot(width, height) + WAKE.ragged);
return { kind: FRONTS.ring, line: [...at, 0], head, ragged: WAKE.ragged };
}
const restLook = ({ state }, depth) => ({
down: Math.min(DEPTH.last, DEPTH.first + depth * DEPTH.layer), zoom: 1 + (state.run ? BACKDROP.zoom : 0) + depth * BACKDROP.step,
});
function wonShare({ run }) {
if (!run) return 0;
const { claimed, total } = run.layers.at(-1).room;
return claimed.reduce((sum, { shape }) => sum + areaOf(shape), 0) / total;
}
function shadeOf({ stage }) {
const scale = wordScale(stage.size);
return { top: SHADE.top * scale, bottom: stage.size.height - SHADE.bottom * scale, light: SHADE.light };
}
function sleepingPane(view, zone, alpha) {
const { size } = view.stage;
const { run } = view.state;
const { down, zoom } = restLook(view, depthOf(view));
const { restShape, restView, restLight } = ZONES[zone];
const { room, soft } = isWide(size) ? BESIDE : BACKDROP;
return {
zone, points: cornersOf(size), alpha, lit: 0, map: awakeMap(size, zone), light: BACKDROP.light, tone: BACKDROP.tone,
rest: screenMap(size, { shape: restShape, view: [restView, down], zoom }),
restLight: restLight * (run ? room + BACKDROP.won * view.won : BACKDROP.board), soft: run ? soft : 0, shade: shadeOf(view),
};
}
function wokenPane(view, pane) {
const { spread, state } = view;
const light = isGoingHome(state) ? { lit: spread, soft: mix(pane.soft, 0, spread) } : { lit: 1, soft: 0, front: wakeFront(view) };
return { ...pane, ...light, map: wakeMap(view) };
}
function backdropPane(view, zone, alpha) {
const pane = sleepingPane(view, zone, alpha);
if (view.state.run) return view.spread > 0 ? wokenPane(view, pane) : pane;
return isAwake(zone, view.state) ? { ...pane, lit: 1, light: BACKDROP.awake, tone: 1, soft: BACKDROP.soft } : pane;
}
function darkLook({ act: { dark }, stage: { size } }) {
const { ragged } = OPENING;
if (!dark || dark === 1) return { lit: 1 - dark };
return { lit: 1, front: { kind: FRONTS.line, line: [0, -1, size.height], head: mix(size.height + ragged, -ragged, dark), ragged } };
}
function hallPane(view) {
const { act, stage: { size } } = view;
const pane = sleepingPane(view, act.zone, 1);
const { shade } = pane;
const top = isWide(size) ? shade.top : mix(OPENING.title * wordScale(size), shade.top, act.dark);
return { ...pane, light: act.light, tone: OPENING.tone, shade: { ...shade, top }, ...darkLook(view) };
}
function openingPanes(view) {
const { act: { light, dark, stare }, hero, stage, state } = view;
const [{ frame, room }] = state.run.layers;
const now = placeOf(stage, frame);
const toPixel = pixelIn(now);
const hall = hallPane(view);
const { rim, patch } = shadeOnLight({ spread: light * (1 - dark), hero }, now);
const eyes = OPENING.eyes * wordScale(stage.size);
const foes = room.foes.map((foe) => [...toPixel([foe.x, foe.y]), eyes]);
return [
hall, { ...hall, points: rimOf(room.shape, RIM.room, toPixel), lit: 0, front: null, restLight: 0, alpha: rim },
{ ...hall, points: room.shape.map(toPixel), lantern: patch, foes, stare },
];
}
function awardPane(view) {
const { act: { spread, glory, zone }, stage: { size } } = view;
const pane = sleepingPane(view, zone, 1);
if (!spread) return pane;
const { at, head } = awardRing(view);
const front = spread < 1 ? { kind: FRONTS.ring, line: [...at, 0], head, ragged: WAKE.ragged } : null;
const zoom = 1 + AWARD.zoom * glory;
return {
...pane, lit: 1, front, light: mix(BACKDROP.awake, 1, glory), tone: mix(1, AWARD.tone, glory), soft: mix(BACKDROP.soft, 0, glory),
map: screenMap(size, { shape: ZONES[zone].shape, view: ZONES[zone].view, zoom }),
};
}
const ACT_PANES = { opening: openingPanes, award: (view) => [awardPane(view)] };
function frameOf(view) {
const { act, moods, veil, state } = view;
const seen = { ...view, spread: spreadOf(view) };
const backdrop = act ? ACT_PANES[act.name](seen) : moods.map(({ zone, alpha }) => backdropPane(seen, zone, alpha));
if (!veil) return backdrop;
return [...backdrop, ...boardPanes(seen), ...(state.run?.layers ?? []).flatMap((layer) => layerPanes(seen, layer))];
}
const zoneOf = ({ run, board }) => run?.sector ?? PIECES.find((room) => room.id === board.here)?.sector ?? 0;
function zonesInSight({ run, board }) {
if (run) return [run.sector];
const isLit = (id) => board.solved.includes(id) || board.open.includes(id);
return ZONES.map((_, zone) => zone).filter((zone) => roomsOf(zone).some(isLit));
}
Object.assign($out, { zoneOf });
},
'src/world/sheet.js': ($out, $need, $part, $here) => {
Object.assign($out, { boardMap, screenMap, roomMap, carriedMap, mixMaps });
const { KERNEL, ROOMS } = $need('src/core/levels.js');
const { wideOf } = $need('src/view/stage.js');
const { ZONES } = $need('src/world/zones.js');
const SPARE = { board: 1.03, screen: 1.08 };
const UNDER_ROOM = 0.56;
const PIECES = [...ROOMS, KERNEL];
const HALF = 0.5;
const cornersOf = ({ x: midX, y: midY, k, shape }, wide) => shape.map(([left, top]) => [(midX + left * k) * wide, midY + top * k]);
const mix = (from, to, share) => from + (to - from) * share;
function boxAround(points) {
const [across, down] = [0, 1].map((axis) => points.map((point) => point[axis]));
const [left, top] = [Math.min(...across), Math.min(...down)];
return { left, top, width: Math.max(...across) - left, height: Math.max(...down) - top };
}
function sheetOnBoard(sector, wide) {
const { shape, crop } = ZONES[sector];
const box = boxAround(PIECES.filter((room) => room.sector === sector).flatMap((room) => cornersOf(room, wide)));
const height = Math.max(box.height, box.width / shape) * SPARE.board;
const width = height * shape;
return { left: box.left - (width - box.width) * crop[0], top: box.top - (height - box.height) * crop[1], width, height };
}
const sheets = [];
function sheetOf(sector, wide) {
if (sheets[sector]?.wide !== wide) sheets[sector] = { ...sheetOnBoard(sector, wide), wide };
return sheets[sector];
}
function boardMap({ camera, size, shift }, zone) {
const wide = wideOf(camera);
const { left, top, width, height } = sheetOf(zone, wide);
return [
1 / (camera.s * width), 1 / (camera.s * height),
(camera.x * wide - (size.width * HALF + shift.x) / camera.s - left) / width,
(camera.y - (size.height * HALF + shift.y) / camera.s - top) / height,
];
}
function keepInside(middle, share) {
const room = Math.max(0, (1 - share) / 2);
return HALF + Math.max(-room, Math.min(room, middle - HALF));
}
function mapAround({ width, height }, [wide, high], view) {
const across = keepInside(view[0], width / wide);
const down = keepInside(view[1], height / high);
return [1 / wide, 1 / high, across - (width * HALF) / wide, down - (height * HALF) / high];
}
function screenMap(size, { shape, view, zoom = 1 }) {
const high = Math.max(size.height, size.width / shape) * SPARE.screen * zoom;
return mapAround(size, [high * shape, high], view);
}
function shiftInside(middle, start, end) {
const [least, most] = [-start, 1 - end];
return least > most ? (least + most) * HALF : Math.max(least, Math.min(most, middle));
}
function roomMap({ at, unit }, corners, { shape, view }) {
const { left, top, width, height } = boxAround(corners);
const across = UNDER_ROOM / width;
const down = across * shape;
const middle = [shiftInside(view[0], left * across, (left + width) * across), shiftInside(view[1], top * down, (top + height) * down)];
return lookAt([across / unit, down / unit], middle, at);
}
function lookAt([perX, perY], view, [left, top]) {
return [perX, perY, view[0] - left * perX, view[1] - top * perY];
}
function carriedMap([perX, perY, fromX, fromY], { rest, now }) {
const zoom = rest.unit / now.unit;
const across = (zoom * (rest.wide ?? 1)) / (now.wide ?? 1);
return [
perX * across, perY * zoom,
fromX + (rest.at[0] - now.at[0] * across) * perX, fromY + (rest.at[1] - now.at[1] * zoom) * perY,
];
}
const placeAt = ([perX, perY, fromX, fromY], [left, top]) => [left * perX + fromX, top * perY + fromY];
function mixMaps(from, to, { share, pixel }) {
const per = [0, 1].map((axis) => from[axis] * (to[axis] / from[axis]) ** share);
const [start, end] = [placeAt(from, pixel), placeAt(to, pixel)];
return lookAt(per, [mix(start[0], end[0], share), mix(start[1], end[1], share)], pixel);
}
Object.assign($out, { placeAt });
},
'src/world/art.js': ($out, $need, $part, $here) => {
Object.assign($out, { createArt });
const { anew } = $need('src/again.js');
const FOLDER = new URL('../../assets/world/', $here);
const COMING = 0.5;
const AGAIN = 12;
async function fetchFile({ win, moved }, name) {
const address = new URL(`${name}.webp`, FOLDER);
const answer = await win.fetch(moved.get(name) ?? address);
if (answer.ok) return answer.blob();
moved.set(name, anew(address));
throw new Error(`The painting ${name} did not load: ${answer.status}`);
}
async function load(store, name, entry) {
const { painter, win, known, files } = store;
try {
const file = (await files.get(name)) ?? (await fetchFile(store, name));
const picture = await win.createImageBitmap(file);
if (known.get(name) === entry) painter.add(name, picture);
picture.close?.();
files.delete(name);
entry.age = 0;
} catch (error) {
console.warn(error);
entry.again = AGAIN;
}
}
function fetchEarly(store, name) {
const { known, files } = store;
if (!known.has(name) && !files.has(name)) files.set(name, fetchFile(store, name).catch(() => null));
}
function pass(known, seconds) {
for (const [name, entry] of known) {
if (entry.age !== null) entry.age += seconds;
if (entry.again !== null) entry.again -= seconds;
if (entry.again < 0) known.delete(name);
}
}
function createArt(painter, win) {
const known = new Map();
const store = { painter, win, known, files: new Map(), moved: new Map() };
return {
bring: (name) => fetchEarly(store, name),
ask(name) {
if (known.has(name)) return;
known.set(name, { age: null, again: null });
load(store, name, known.get(name));
},
drop(name) {
if (known.delete(name)) painter.remove(name);
},
step: (seconds) => pass(known, seconds),
shown: (name) => Math.min(1, (known.get(name)?.age ?? 0) / COMING),
};
}
},
'src/world/acts.js': ($out, $need, $part, $here) => {
Object.assign($out, { createActs });
const { sectorColour } = $need('src/view/palette.js');
const { awardAt } = $need('src/world/award.js');
const { marginsOf } = $need('src/world/margins.js');
const { openingAt } = $need('src/world/opening.js');
const { createSign } = $need('src/world/sign.js');
const { ZONES } = $need('src/world/zones.js');
const PATIENCE = 0.7;
const NOTHING = { veil: 1, holds: false };
const ACTS = {
opening: { at: openingAt, kind: 'caption', waiting: { veil: 0, holds: true }, modes: ['room'] },
award: { at: awardAt, kind: 'name', waiting: NOTHING, modes: ['board', 'ending', 'flight'] },
};
function begin(stage, { words, colour, ...act }) {
stage.sign.write(words, { kind: ACTS[act.name].kind, colour });
stage.act = { age: 0, waited: 0, left: 0, isLeft: false, ...act };
}
function end(stage) {
stage.sign.clear();
stage.act = null;
return NOTHING;
}
const nowOf = ({ name, age, left }) => ACTS[name].at(age, left);
const lookOf = ({ act }) => act && { ...nowOf(act), zone: act.zone, room: act.room };
function waitOf(stage, seconds) {
const { act, ready } = stage;
if (act.isLeft) return end(stage);
if (ready(act.zone)) return null;
act.waited += seconds;
return act.waited < act.patience ? ACTS[act.name].waiting : end(stage);
}
function step(stage, seconds, mode) {
const { act, sign } = stage;
if (!act) return NOTHING;
if (!ACTS[act.name].modes.includes(mode)) return end(stage);
act.isLeft ||= mode === 'flight';
const wait = act.age === 0 && waitOf(stage, seconds);
if (wait) return wait;
act.age += seconds;
if (act.isLeft) act.left += seconds;
const now = nowOf(act);
sign.show(now?.words ?? 0);
return now ?? end(stage);
}
function skip(stage) {
const { act } = stage;
if (!act) return false;
const { holds } = ACTS[act.name].waiting;
if (holds) end(stage);
else act.isLeft ||= nowOf(act).spread > 0;
return holds;
}
function yieldAward({ act }) {
if (act?.name === 'award') act.isLeft = true;
}
function stand({ act, sign }, { roomBox, stage, state }) {
if (act?.name === 'opening' && roomBox) sign.stand(roomBox.bottom);
if (act?.name === 'award' && state.mode !== 'flight') sign.fill(marginsOf(stage));
}
const speaks = ({ act, ready }) => act?.name === 'award' && (act.age > 0 || ready(act.zone));
function createActs({ win, canvas, ready }) {
const stage = { act: null, sign: createSign(win, canvas), ready };
return {
step: (seconds, mode) => step(stage, seconds, mode),
stand: (pen) => stand(stage, pen),
look: () => lookOf(stage),
speaks: () => speaks(stage),
open: (patience) => begin(stage, { name: 'opening', zone: 0, patience, words: ['THE MACHINE', 'BEFORE THE DARK'] }),
award(zone, room) {
const words = [ZONES[zone].name, 'IS AWAKE'];
begin(stage, { name: 'award', zone, room, patience: PATIENCE, words, colour: sectorColour(zone) });
},
skip: () => skip(stage),
yieldAward: () => yieldAward(stage),
stop: stage.sign.stop,
};
}
},
'src/world/sign.js': ($out, $need, $part, $here) => {
Object.assign($out, { createSign });
const LETTERS = { most: 118, least: 28, width: 0.4, row: 0.9, fills: 0.9 };
const SPACE = { wide: 0.12, close: 0.03 };
const LOOKS = {
sign: {
position: 'fixed', display: 'flex', justifyContent: 'center', textAlign: 'center', whiteSpace: 'nowrap', pointerEvents: 'none',
opacity: '0', color: '#ffffff', textShadow: '0 0 10px #04080f, 0 3px 0 #04080f',
},
part: { margin: '0', fontWeight: '400' },
};
const KINDS = {
name: {
alignItems: 'center', columnGap: '.4em', lineHeight: String(LETTERS.row),
background: '#04080fa0', borderRadius: '12px', boxShadow: '0 0 14px 14px #04080fa0',
},
caption: {
left: '0', right: '0', flexWrap: 'wrap', columnGap: '.5em', padding: '16px 0 22px', lineHeight: '1',
fontSize: 'min(11vw, max(40px, 5.5vh))', background: 'linear-gradient(#04080f00, #04080fe0 32% 72%, #04080f00)',
},
};
const SETS = [
{ rowsOf: ([name, state]) => [`${name} ${state}`], flexDirection: 'row', whiteSpace: 'nowrap' },
{ rowsOf: (words) => words, flexDirection: 'column', whiteSpace: 'nowrap' },
{ rowsOf: ([name, state]) => [...name.split(' '), state], flexDirection: 'column', whiteSpace: 'normal' },
];
const px = (value) => `${Math.round(value)}px`;
function add(win, parent) {
const node = win.document.createElement('p');
Object.assign(node.style, LOOKS.part);
parent.append(node);
return node;
}
function clear({ box, name, line }) {
box.style.opacity = '0';
name.textContent = line.textContent = '';
}
function write(sign, words, { kind, colour }) {
Object.assign(sign.box.style, KINDS[kind]);
sign.name.style.color = colour ?? '';
sign.words = words;
[sign.name.textContent, sign.line.textContent] = words;
}
function settingIn(ground, words, set) {
const rows = set.rowsOf(words);
const long = Math.max(...rows.map(({ length }) => length)) * (LETTERS.width + SPACE.close);
const high = rows.length * LETTERS.row;
const size = Math.min(LETTERS.most, (ground.width * LETTERS.fills) / long, (ground.height * LETTERS.fills) / high);
return { set, ground, size, width: size * long, height: size * high };
}
const largestIn = (grounds, words) => grounds.flatMap((ground) => SETS.map((set) => settingIn(ground, words, set)))
.reduce((best, other) => (other.size > best.size ? other : best));
function change({ style }, look) {
for (const [name, value] of Object.entries(look)) if (style[name] !== value) style[name] = value;
}
function fill({ box, name, words }, { free, last }) {
const best = largestIn(free, words);
const { set, ground, size, width, height } = best.size < LETTERS.least ? largestIn([last], words) : best;
const [left, top] = [ground.left + (ground.width - width) / 2, ground.top + (ground.height - height) / 2];
change(box, {
left: px(left), top: px(top), width: px(width), height: px(height), fontSize: px(size), flexDirection: set.flexDirection,
});
change(name, { width: 'min-content', whiteSpace: set.whiteSpace });
}
function show(sign, part) {
const { box, name, line } = sign;
if (box.style.opacity === String(part)) return;
box.style.opacity = String(part);
const space = `${SPACE.close + (SPACE.wide - SPACE.close) * (1 - part)}em`;
name.style.letterSpacing = line.style.letterSpacing = space;
if (!part) clear(sign);
}
function createSign(win, canvas) {
const box = win.document.createElement('div');
box.setAttribute('role', 'status');
Object.assign(box.style, LOOKS.sign);
const sign = { box, name: add(win, box), line: add(win, box), words: [] };
canvas.after(box);
return {
write: (words, look) => write(sign, words, look),
stand: (pixel) => change(box, { top: px(pixel) }),
fill: (margins) => fill(sign, margins),
show: (part) => show(sign, part),
clear: () => clear(sign),
stop: () => box.remove(),
};
}
},
'src/world/opening.js': ($out, $need, $part, $here) => {
Object.assign($out, { openingAt });
const { smooth } = $need('src/view/cast/springs.js');
const { partAt } = $need('src/world/timeline.js');
const OVER = 1.8;
const PARTS = {
rise: { from: 0, takes: 0.35 }, words: { from: 0.1, takes: 0.25 }, gone: { from: 1.2, takes: 0.25 },
pour: { from: 1.05, takes: 0.7 }, open: { from: 1.45, takes: 0.3 }, veil: { from: 1.5, takes: 0.25 },
};
function openingAt(age) {
if (age >= OVER) return null;
return {
name: 'opening', light: smooth(partAt(age, PARTS.rise)), dark: smooth(partAt(age, PARTS.pour)),
words: smooth(partAt(age, PARTS.words)) * (1 - smooth(partAt(age, PARTS.gone))),
stare: smooth(partAt(age, PARTS.open)), veil: smooth(partAt(age, PARTS.veil)), holds: true,
};
}
},
'src/world/timeline.js': ($out, $need, $part, $here) => {
const { hold } = $need('src/view/cast/springs.js');
const partAt = (age, { from, takes }) => hold((age - from) / takes, 0, 1);
Object.assign($out, { partAt });
},
'src/world/margins.js': ($out, $need, $part, $here) => {
Object.assign($out, { marginsOf });
const { BOARD, BOARD_FRAME } = $need('src/core/board.js');
const { BUTTON_ROW, TOP_LINE, wordScale } = $need('src/view/layout.js');
const { boxOf } = $need('src/view/scene/pen.js');
const STRIP = 56;
function marginsOf(stage) {
const { width, height } = stage.size;
const scale = wordScale(stage.size);
const top = TOP_LINE * scale;
const map = boxOf(stage, BOARD_FRAME, BOARD);
const strip = { left: 0, top, width };
return {
free: [{ left: 0, top, width: map.left, height: height - top - BUTTON_ROW }, { ...strip, height: map.top - top }],
last: { ...strip, height: STRIP * scale },
};
}
},
'src/world/award.js': ($out, $need, $part, $here) => {
Object.assign($out, { awardAt });
const { smooth } = $need('src/view/cast/springs.js');
const { partAt } = $need('src/world/timeline.js');
const PARTS = {
spread: { from: 0.5, takes: 0.8 }, name: { from: 0.5, takes: 0.2 }, dusk: { from: 1.75, takes: 0.4 }, gone: { from: 2.05, takes: 0.2 },
};
const OVER = 2.25;
const AWAY = { from: 0, takes: 0.25 };
const isOver = (age, left) => age >= OVER || left >= AWAY.takes || (left > 0 && age - left < PARTS.spread.from);
function awardAt(age, left = 0) {
if (isOver(age, left)) return null;
const stays = 1 - smooth(partAt(left, AWAY));
return {
name: 'award', spread: partAt(age, PARTS.spread), glory: (1 - smooth(partAt(age, PARTS.dusk))) * stays,
words: smooth(partAt(age, PARTS.name)) * (1 - smooth(partAt(age, PARTS.gone))) * stays, veil: 1, holds: false,
};
}
},
};
