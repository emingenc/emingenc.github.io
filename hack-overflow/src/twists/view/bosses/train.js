import { sizeOf } from '../../../core/room.js';
import { createSpring, follow, hold, smooth } from '../../../view/cast/springs.js';
import { COLOURS } from '../../../view/palette.js';
import { addLine, line, paint, traceCircle, traceShape } from '../../../view/room/trace.js';
import { windOf } from '../../strike.js';
import { bossIn } from '../../boss/boss.js';
import { numberLists, numbers } from '../../numbers.js';
import { bossLook, bossShown, drawPart, withBoss } from '../boss.js';
import { inTurn } from '../in-turn.js';
import { createMemory, drawPlate, rimmed } from '../signs.js';
import { WINDOW_VIEW } from '../window.js';
import { withStrike } from '../strike.js';
const LEAN = { drive: 0.09, back: 0.16, punch: 0.2, shift: 0.45, jerk: 0.75, seconds: 0.45, pivot: 1.3 };
const RATTLE = { high: 0.045, rate: 9 };
const CAR = { step: 0.72, rise: 0.42, shrink: 0.07, edge: 0.1 };
const START = { train: { side: 0.1, up: 0 }, spider: { side: 1, up: 0.25 } };
const SIDE = { out: 0.9, least: 0.12 };
const APART = { side: 0.32, up: 0.18 };
const TAIL = { late: 6, keep: 40, rate: 7, turn: 0.2 };
const SHELL = numberLists('-0.9 -1, -0.64 -1.28, 0.64 -1.28, 0.9 -1, 0.9 0.95, -0.9 0.95');
const HALF_CAR = Math.max(...SHELL.map(([across]) => across));
const PANES = numberLists('-0.72 -0.86 0.36 0.42, -0.18 -0.86 0.36 0.42, 0.36 -0.86 0.36 0.42');
const WHEELS = numberLists('-0.72 0.95 0.42 0.24, 0.3 0.95 0.42 0.24');
const PAINT = { face: '#1d4a37', far: '#163a2c', edge: '#58b877', lamp: '#ffc94a', wheel: '#58b877' };
const TEAR = { seconds: 0.7, far: 3.4, lift: 2.4, fall: 3, turn: 2.6, shrink: 0.55 };
const SPARKS = [{ colour: COLOURS.ink, speed: 12, life: 0.4 }, { colour: PAINT.lamp, speed: 8, life: 0.55 }];
const SPARK_COUNT = 12;
const CLANK = { seconds: 0.16, volume: 0.5, highpass: 900, to: 2400 };
const KNOCK = { from: 196, look: { to: 72, seconds: 0.18, type: 'square', volume: 0.14 } };
const WHISTLE = { notes: numbers('784 988'), look: { seconds: 0.28, type: 'triangle', volume: 0.09, delay: 0.12 } };
const STEAM = { top: -1.5, rest: { count: 3, rate: 0.55, drift: 0.5 }, run: { count: 5, rate: 1.7, drift: 2.2 } };
const PUFF = { rise: 1.15, small: 0.17, grow: 0.27, alpha: 0.3 };
const GHOST = { from: 0.45, long: 7, high: 0.66, edge: 0.16, lamp: 0.24, car: 2.5, gap: 0.22, back: 2.4 };
const FRONT = numberLists('0 0.35, -0.35 -0.3, -0.9 -0.45, -1.05 -1, -2.4 -1, -2.4 1, -0.55 1');
const WINDOWS = { wide: 0.45, high: 0.55, top: -0.6, at: numbers('0.35 1.15 1.9') };
const SPEED = { rows: numbers('-1.3 -0.1 1.3'), start: 2.6, long: 2.4, width: 0.1, alpha: 0.6 };
const sideOf = (value, otherwise = 1) => (Math.abs(value) > TAIL.turn ? Math.sign(value) : otherwise);
const aimedWays = createMemory(() => ({ way: 1 }));
function strikeWay(rig) {
const kept = aimedWays(rig);
const parts = rig.room.own.strike?.parts;
if (parts) kept.way = Math.sign(parts[0].way[0]) || kept.way;
return kept.way;
}
export function trainPose(rig) {
const { wind, past } = windOf(rig.room);
const way = strikeWay(rig);
const punch = rig.calm ? 0 : (1 - hold(past / LEAN.seconds, 0, 1)) ** 2;
const rattle = rig.calm ? 0 : RATTLE.high * Math.abs(Math.sin(rig.time * RATTLE.rate));
const back = smooth(wind);
return {
angle: rig.lookX.value * LEAN.drive + way * (LEAN.punch * punch - LEAN.back * back),
shift: [way * (LEAN.jerk * punch - LEAN.shift * back), -rattle],
};
}
function moved([left, top], { angle, shift }) {
const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
const low = top - LEAN.pivot;
return [left * cos - low * sin + shift[0], left * sin + low * cos + LEAN.pivot + shift[1]];
}
function inPose(ctx, rig, { draw, unit = 1 }) {
const { angle, shift } = trainPose(rig);
ctx.save();
ctx.translate(shift[0] * unit, (shift[1] + LEAN.pivot) * unit);
ctx.rotate(angle);
ctx.translate(0, -LEAN.pivot * unit);
draw();
ctx.restore();
}
const LOOK = bossLook('train', {
draw: (ctx, picture) => {
const whole = [0, 0, picture.image.width, picture.image.height];
inPose(ctx, picture.rig, { draw: () => drawPart(ctx, picture, whole) });
},
eyes: (rig, eyes) => eyes.map((eye) => eye.map((point) => moved(point, trainPose(rig)))),
});
const bodyPose = (ctx, rig, draw) => inPose(ctx, rig, { draw: () => draw(ctx, rig), unit: 1 / sizeOf(rig.foe) });
export const TRAIN_LOOK = {
...LOOK,
trace: (ctx, rig) => bodyPose(ctx, rig, LOOK.trace),
flash: (ctx, rig) => bodyPose(ctx, rig, LOOK.flash),
};
const memoryOf = createMemory(() => ({ trail: [], swing: createSpring(1), way: 1, places: [], torn: null }));
function record(memory, room, seconds) {
const boss = bossIn(room);
if (!boss) return;
memory.way = sideOf(boss.dx, memory.way);
const side = follow(memory.swing, -memory.way, { rate: TAIL.rate, seconds });
memory.trail.push({ at: [boss.x, boss.y], side });
if (memory.trail.length > TAIL.keep) memory.trail.shift();
}
function lateOf(memory, pen, i) {
const { trail } = memory;
if (pen.calm || !trail.length) return { lag: [0, 0], side: -memory.way };
const now = trail.at(-1);
const then = trail[Math.max(0, trail.length - 1 - i * TAIL.late)];
return { lag: [then.at[0] - now.at[0], then.at[1] - now.at[1]], side: then.side };
}
function stepFor(room, { shown, side, count, start }) {
const across = room.shape.map(([right]) => right);
const free = side > 0 ? Math.max(...across) + SIDE.out - shown[0] : shown[0] - Math.min(...across) + SIDE.out;
const wide = hold((free - HALF_CAR - start) / count, SIDE.least, CAR.step);
return [wide, Math.sqrt(CAR.step ** 2 + CAR.rise ** 2 - wide ** 2)];
}
function placesOf(pen, room, { shown, count, doomed }) {
const memory = memoryOf(room);
const start = room.spec.twist === 'train' ? START.train : START.spider;
return Array.from({ length: count }, (_, index) => {
const i = index + 1;
const { lag, side } = lateOf(memory, pen, i);
const [wide, high] = stepFor(room, { shown, side: Math.sign(side) || 1, count, start: start.side });
const apart = doomed && i === count ? APART : { side: 0, up: 0 };
const at = [
shown[0] + lag[0] + side * (start.side + wide * i + apart.side),
shown[1] + lag[1] - start.up - high * i - apart.up,
];
return { at, size: 1 - CAR.shrink * i };
});
}
function rects(ctx, { at, size }, { boxes, colour }) {
ctx.beginPath();
for (const [left, top, wide, high] of boxes) ctx.rect(at[0] + left * size, at[1] + top * size, wide * size, high * size);
paint(ctx, colour);
}
function drawCar(ctx, place, { face, edge, lamp }) {
const { at, size } = place;
rects(ctx, place, { boxes: WHEELS, colour: PAINT.wheel });
traceShape(ctx, SHELL.map(([left, top]) => [at[0] + left * size, at[1] + top * size]));
rimmed(ctx, { colour: edge, width: CAR.edge });
paint(ctx, face);
rects(ctx, place, { boxes: PANES, colour: lamp });
}
const paintOf = (index) => ({ face: index % 2 ? PAINT.far : PAINT.face, edge: PAINT.edge, lamp: PAINT.lamp });
const DOOMED = { face: COLOURS.ink, edge: COLOURS.ink, lamp: PAINT.lamp };
function drawCars(pen, room, { shown, preview }) {
const count = room.own.cars - 1;
const doomed = Boolean(preview) && preview.after.own.cars < room.own.cars;
const places = placesOf(pen, room, { shown, count, doomed });
memoryOf(room).places = places;
for (let i = places.length - 1; i >= 0; i -= 1) {
drawCar(pen.ctx, places[i], doomed && i === count - 1 ? DOOMED : paintOf(i));
}
}
function drawSteam(pen, room, shown) {
const kind = room.own.shaken ? STEAM.run : STEAM.rest;
const way = memoryOf(room).way;
for (let i = 0; i < kind.count; i += 1) {
const age = (pen.time * kind.rate + i / kind.count) % 1;
const at = [shown[0] - way * age * kind.drift, shown[1] + STEAM.top - age * PUFF.rise];
traceCircle(pen.ctx, at, PUFF.small + PUFF.grow * age);
paint(pen.ctx, COLOURS.ink, PUFF.alpha * (1 - age));
}
}
function floor(pen, { room, preview }) {
const shown = bossShown(pen, room);
if (!shown || room.over) return;
if (room.spec.twist === 'train') drawSteam(pen, room, shown);
drawCars(pen, room, { shown, preview });
}
function drawTorn(pen, room) {
const { torn } = memoryOf(room);
if (!torn || pen.calm) return;
const done = torn.age / TEAR.seconds;
const size = torn.size * hold((1 - done) / (1 - TEAR.shrink), 0, 1);
const { ctx } = pen;
ctx.save();
ctx.translate(torn.at[0] + torn.side * TEAR.far * done, torn.at[1] - TEAR.lift * done + TEAR.fall * done * done);
ctx.rotate(torn.side * TEAR.turn * done);
drawCar(ctx, { at: [0, 0], size }, DOOMED);
ctx.restore();
}
function step(room, seconds) {
const memory = memoryOf(room);
record(memory, room, seconds);
if (!memory.torn) return;
memory.torn.age += seconds;
if (memory.torn.age >= TEAR.seconds) memory.torn = null;
}
function soundTear(sound) {
sound.noise(CLANK);
sound.tone(KNOCK.from, KNOCK.look);
for (const note of WHISTLE.notes) sound.tone(note, WHISTLE.look);
}
function hear({ sound, effects, layer: { room } }, event) {
if (event.type !== 'car') return;
const memory = memoryOf(room);
const place = memory.places[event.left - 1];
soundTear(sound);
if (!place) return;
memory.torn = { ...place, side: Math.sign(place.at[0] - event.x) || 1, age: 0 };
for (const look of SPARKS) effects.burst(place.at, SPARK_COUNT, look);
}
const TAIL_VIEW = { step, floor, over: (pen, { room }) => drawTorn(pen, room), hear };
function drawGhostCars(ctx, { tip, high }) {
const ends = [1, 2].map((i) => tip - GHOST.back - i * (GHOST.car + GHOST.gap));
ctx.beginPath();
for (const left of ends) ctx.rect(left, -high, GHOST.car, 2 * high);
rimmed(ctx, { colour: COLOURS.red, width: GHOST.edge });
paint(ctx, COLOURS.wall);
ctx.beginPath();
for (const left of ends) {
for (const at of WINDOWS.at) ctx.rect(left + at, WINDOWS.top * high, WINDOWS.wide, WINDOWS.high * high);
}
paint(ctx, COLOURS.red);
}
function drawSpeed(ctx, { tip, half }) {
ctx.beginPath();
for (const row of SPEED.rows) {
const start = tip - GHOST.back - SPEED.start - Math.abs(row);
addLine(ctx, [start, row * half * GHOST.high], [start - SPEED.long, row * half * GHOST.high]);
}
line(ctx, { colour: COLOURS.red, width: SPEED.width, alpha: SPEED.alpha });
}
export function drawGhostTrain({ ctx }, { deep, half, way, done }) {
const high = half * GHOST.high;
const tip = deep * GHOST.from + (deep * (1 - GHOST.from) + GHOST.long) * done;
ctx.save();
if (way[0] < 0) ctx.scale(1, -1);
drawSpeed(ctx, { tip, half });
drawGhostCars(ctx, { tip, high });
drawPlate(ctx, FRONT.map(([left, top]) => [tip + left, top * high]), { face: COLOURS.wall, edge: COLOURS.red, width: GHOST.edge });
traceCircle(ctx, [tip - GHOST.lamp, 0], GHOST.lamp);
paint(ctx, COLOURS.red);
ctx.restore();
}
export const trainView = ({ title }) => withBoss(withStrike(inTurn(WINDOW_VIEW, TAIL_VIEW), { drawThing: drawGhostTrain }), { title });
