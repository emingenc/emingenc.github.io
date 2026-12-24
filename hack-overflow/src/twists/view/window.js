import { halfOf, sideOf } from '../../core/geometry.js';
import { radiusOf } from '../../core/room/rules.js';
import { hold } from '../../view/cast/springs.js';
import { COLOURS, foeColour } from '../../view/palette.js';
import { line, paint, traceCircle, traceLine, traceShape } from '../../view/room/trace.js';
import { windowOf } from '../window.js';
import { createMemory, drawInside, rimmed } from './signs.js';
const LIGHT = { alpha: 0.13, strip: 0.09, step: 0.2, strips: 2, line: 0.07, lineAlpha: 0.75 };
const NEXT = { alpha: 0.08, strip: 0, step: 0, strips: 0, line: 0.06, lineAlpha: 0.4 };
const BEAT = { every: 1.4, white: 0.3 };
const CUT = { reach: 2.2, width: 0.12 };
const HALVES = { seconds: 0.4, open: 0.2, gap: 0.5, far: 0.55, slide: 0.4, turn: 0.45, fall: 0.4, most: 3 };
const BLADE = { seconds: 0.16, long: 2.6, wide: 0.26 };
const HOOD = { wide: 0.62, waist: -0.1, shoulder: 0.5, high: -0.47, brow: 0.27, top: -0.68, tip: -0.75 };
const HEM = { low: 0.66, cut: 0.42, point: 0.31, middle: 0.7 };
const rightSide = [
[HOOD.brow, HOOD.top], [HOOD.shoulder, HOOD.high], [HOOD.wide, HOOD.waist], [HOOD.wide, HEM.low], [HEM.point, HEM.cut],
];
const mirrored = rightSide.map(([across, down]) => [-across, down]).reverse();
const GHOST = [[0, HOOD.tip], ...rightSide, [0, HEM.middle], ...mirrored];
const BODY = { dark: '#0b1020', tint: 0.5, rim: 0.14, cut: 0.11 };
const EYE = { apart: 0.22, high: -0.17, radius: 0.11 };
const EYES = [[-EYE.apart, EYE.high], [EYE.apart, EYE.high]];
const ON_CUT = 0.001;
const TRIANGLE = 3;
const SOUND = {
cut: { seconds: 0.08, volume: 0.5, highpass: 2600 },
note: { from: 1568, look: { seconds: 0.22, type: 'triangle', volume: 0.2 } },
click: { seconds: 0.025, volume: 0.2, highpass: 1800, to: 900 },
later: 0.08,
hum: { from: 220, look: { to: 90, seconds: 0.3, type: 'sine', volume: 0.14 } },
};
const SPARKS = { colour: COLOURS.ink, speed: 15, spread: 0.5, life: 0.35 };
const SPARK_COUNT = 7;
const memoryOf = createMemory(() => ({ used: false, looks: new Map(), slices: [] }));
function drawLight(ctx, room, { middle, colour, edge = colour, look }) {
const { width } = windowOf(room);
const downs = room.shape.map(([, down]) => down);
const [top, low] = [Math.min(...downs), Math.max(...downs)];
const [left, right] = [middle - width / 2, middle + width / 2];
drawInside(ctx, room.shape, () => {
ctx.fillStyle = colour;
ctx.globalAlpha = look.alpha;
ctx.fillRect(left, top, width, low - top);
ctx.globalAlpha = look.strip;
for (let i = 1; i <= look.strips; i += 1) {
ctx.fillRect(left, top, i * look.step, low - top);
ctx.fillRect(right - i * look.step, top, i * look.step, low - top);
}
for (const side of [left, right]) {
traceLine(ctx, [side, top], [side, low]);
line(ctx, { colour: edge, width: look.line, alpha: look.lineAlpha });
}
});
}
const calls = (pen, room) => !memoryOf(room).used && (pen.calm || pen.time % BEAT.every < BEAT.white);
function floor(pen, { room }) {
const shown = windowOf(room);
if (!shown || room.over) return;
drawLight(pen.ctx, room, {
middle: pen.calm ? shown.to : shown.x,
colour: COLOURS.ice, edge: calls(pen, room) ? COLOURS.ink : COLOURS.ice, look: LIGHT,
});
}
function aim({ ctx }, { room, preview }) {
if (preview.mark) drawLight(ctx, room, { middle: preview.mark.window, colour: COLOURS.ink, look: NEXT });
}
function drawCut(ctx, foe, { from, dir: [dirX, dirY] }) {
const along = (foe.x - from[0]) * dirX + (foe.y - from[1]) * dirY;
const reach = CUT.reach * radiusOf(foe);
const pointAt = (far) => [from[0] + dirX * far, from[1] + dirY * far];
traceLine(ctx, pointAt(along - reach), pointAt(along + reach));
rimmed(ctx, { colour: COLOURS.ink, width: CUT.width });
}
function drawFace(ctx, part, cut) {
const ends = part.filter((corner) => Math.abs(sideOf(cut, corner)) < ON_CUT);
if (ends.length < 2) return;
traceLine(ctx, ends[0], ends.at(-1));
line(ctx, { colour: COLOURS.ink, width: BODY.cut });
}
function drawHalf(ctx, { colour, cut }, side) {
const part = halfOf(GHOST, cut, side);
if (part.length < TRIANGLE) return;
traceShape(ctx, part);
paint(ctx, BODY.dark);
ctx.globalAlpha *= BODY.tint;
ctx.fillStyle = colour;
ctx.fill();
ctx.globalAlpha /= BODY.tint;
ctx.strokeStyle = colour;
ctx.lineWidth = BODY.rim;
ctx.stroke();
for (const eye of EYES.filter((at) => sideOf(cut, at) * side > 0)) {
traceCircle(ctx, eye, EYE.radius);
ctx.fillStyle = COLOURS.ink;
ctx.fill();
}
drawFace(ctx, part, cut);
}
function drawHalves(ctx, { at, dir, colour, age }) {
const open = 1 - (1 - hold(age / HALVES.open, 0, 1)) ** 2;
const fade = hold((HALVES.seconds - age) / (HALVES.seconds - HALVES.open), 0, 1);
const cut = { from: [0, 0], to: dir };
for (const side of [1, -1]) {
const gap = side * (HALVES.gap + HALVES.far * open);
const along = side * HALVES.slide * open;
ctx.save();
ctx.globalAlpha = fade;
ctx.translate(at[0] - dir[1] * gap + dir[0] * along, at[1] + dir[0] * gap + dir[1] * along + HALVES.fall * open * open);
ctx.rotate(side * HALVES.turn * open);
drawHalf(ctx, { colour, cut }, side);
ctx.restore();
}
}
function drawBlade(ctx, { at: [left, top], dir: [dirX, dirY], age }) {
if (age >= BLADE.seconds) return;
const done = age / BLADE.seconds;
const [long, wide] = [BLADE.long, BLADE.wide * (1 - done)];
traceShape(ctx, [
[left - dirX * long, top - dirY * long], [left - dirY * wide, top + dirX * wide],
[left + dirX * long, top + dirY * long], [left + dirY * wide, top - dirX * wide],
]);
paint(ctx, COLOURS.ink, 1 - done * done);
}
function drawSlices(pen, room) {
if (pen.calm) return;
for (const slice of memoryOf(room).slices) {
drawHalves(pen.ctx, slice);
drawBlade(pen.ctx, slice);
}
}
function over(pen, { room, preview }) {
if (!windowOf(room)) return;
drawSlices(pen, room);
for (const foe of preview?.slices ?? []) drawCut(pen.ctx, foe, preview.paths[0]);
}
function step(room, seconds) {
if (!windowOf(room)) return;
const memory = memoryOf(room);
for (const { id, key, boss } of room.foes) memory.looks.set(id, { colour: foeColour(key), boss });
for (const slice of memory.slices) slice.age += seconds;
memory.slices = memory.slices.filter(({ age }) => age < HALVES.seconds);
}
function hearSlice({ effects, sound }, room, event) {
const memory = memoryOf(room);
memory.used = true;
const at = [event.x, event.y];
const look = memory.looks.get(event.id);
if (look && !look.boss && !room.foes.some(({ id }) => id === event.id)) {
memory.slices.push({ at, dir: event.dir, colour: look.colour, age: 0 });
memory.slices.splice(0, memory.slices.length - HALVES.most);
}
const angle = Math.atan2(event.dir[1], event.dir[0]);
for (const dir of [angle, angle + Math.PI]) effects.burst(at, SPARK_COUNT, { ...SPARKS, dir });
sound.noise(SOUND.cut);
sound.tone(SOUND.note.from, SOUND.note.look);
}
function hearMove({ sound }, room) {
memoryOf(room).used = true;
for (const delay of [0, SOUND.later]) sound.noise({ ...SOUND.click, delay });
sound.tone(SOUND.hum.from, SOUND.hum.look);
}
function hear(scene, event) {
const { room } = scene.layer;
if (!windowOf(room)) return;
if (event.type === 'slice') hearSlice(scene, room, event);
if (event.type === 'cut' && event.mark) hearMove(scene, room);
}
export const WINDOW_VIEW = { floor, aim, over, step, hear };
