import { createSpring, follow, mix, smooth } from '../../../view/cast/springs.js';
import { COLOURS } from '../../../view/palette.js';
import { line, paint, traceLine, traceShape } from '../../../view/room/trace.js';
import { TIGHT, mouthOf } from '../../boss/jaws.js';
import { gatesOf } from '../../gates.js';
import { sidesOf } from '../../sides.js';
import { windOf } from '../../strike.js';
import { bodySpring, bossLook, bossShown, drawPart, withBoss } from '../boss.js';
import { GATES_VIEW } from '../gates.js';
import { inTurn } from '../in-turn.js';
import { createMemory, drawInside } from '../signs.js';
import { withStrike } from '../strike.js';
const HALF = { wide: 155, high: 348 };
const HALVES = [{ box: [0, 0, HALF.wide, HALF.high], side: -1 }, { box: [HALF.wide, 0, HALF.wide, HALF.high], side: 1 }];
const OUT = { shut: -0.127, open: 0.273, wide: 0.46 };
const MOTION = { rate: 12, damping: 0.55 };
const SNAP = { seconds: 0.45, held: 0.35, shake: 0.13, rate: 70 };
const THROAT = { colour: COLOURS.bg, high: 1.25 };
const CORE = { wide: 0.5, high: 1.15, closed: 0.5, least: 0.05, beat: 0.1, rate: 9 };
const CORE_LAYERS = [
{ size: 1, colour: COLOURS.red },
{ size: 0.68, colour: COLOURS.amber },
{ size: 0.34, colour: COLOURS.ink },
];
const LINE = { width: 0.07, alpha: 0.5, flash: 0.45, past: 0.02 };
const LINE_MOTION = { rate: 11, damping: 0.6 };
const OPENED = 0.3;
const SIDES = ['left', 'right'];
const SOUND = {
crack: { seconds: 0.1, volume: 0.5, highpass: 900, lowpass: 7000 },
clack: { pitch: 1700, look: { to: 220, seconds: 0.08, type: 'square', volume: 0.16 } },
};
const JAW = { teeth: 4, nose: 0.5, from: 0.6, bite: 0.14, leave: 0.6, behind: 1, fill: 0.55 };
const mouthSpring = bodySpring((rig) => mouthOf(rig.room), MOTION);
function poseOf(rig) {
const rest = mix(OUT.open, OUT.shut, mouthSpring(rig));
const { wind, past } = windOf(rig.room);
if (wind > 0) return { out: mix(rest, OUT.wide, smooth(wind)), aside: 0 };
const done = past / SNAP.seconds;
if (rig.calm || done >= 1) return { out: rest, aside: 0 };
const back = smooth((done - SNAP.held) / (1 - SNAP.held));
return { out: mix(OUT.shut, rest, back), aside: SNAP.shake * Math.sin(past * SNAP.rate) * (1 - done) };
}
function drawCore(ctx, rig, aside) {
const open = 1 - mouthSpring(rig);
if (open < CORE.least) return;
const beat = rig.calm ? 0 : CORE.beat * Math.sin(rig.time * CORE.rate);
const grown = mouthOf(rig.room) > 0 ? CORE.closed : 1;
for (const { size, colour } of CORE_LAYERS) {
const [wide, high] = [CORE.wide * open * grown * size * (1 + beat), CORE.high * grown * size];
traceShape(ctx, [[aside, -high], [aside + wide, 0], [aside, high], [aside - wide, 0]]);
paint(ctx, colour);
}
}
function drawThroat(ctx, { out, aside }) {
if (out <= 0) return;
ctx.beginPath();
ctx.rect(aside - out, -THROAT.high, 2 * out, 2 * THROAT.high);
paint(ctx, THROAT.colour);
}
function drawMouth(ctx, picture) {
const pose = poseOf(picture.rig);
const { out, aside } = pose;
drawThroat(ctx, pose);
drawCore(ctx, picture.rig, aside);
for (const { box, side } of HALVES) {
ctx.save();
ctx.translate(aside + side * out, 0);
drawPart(ctx, picture, box);
ctx.restore();
}
}
function eyesOf(rig, eyes) {
const { out, aside } = poseOf(rig);
return eyes.map((eye, i) => eye.map(([across, down]) => [across + aside + HALVES[i].side * out, down]));
}
export const JAWS_LOOK = bossLook('jaws', { draw: drawMouth, eyes: eyesOf });
function goalsOf(room) {
const [start, end] = sidesOf(room);
const reach = (end - start) * TIGHT;
const gates = gatesOf(room);
const fixed = { left: (start + end - reach) / 2, right: (start + end + reach) / 2 };
const lit = { left: gates.left >= fixed.left - LINE.past, right: gates.right <= fixed.right + LINE.past };
if (lit.left === lit.right) return { at: fixed, lit };
const at = lit.left ? { left: gates.left, right: gates.left + reach } : { left: gates.right - reach, right: gates.right };
return { at, lit };
}
const memoryOf = createMemory((room) => {
const { at } = goalsOf(room);
return { opened: null, springs: { left: createSpring(at.left), right: createSpring(at.right) } };
});
const heightsOf = ({ shape }) => {
const downs = shape.map(([, down]) => down);
return [Math.min(...downs), Math.max(...downs)];
};
function drawGoals(pen, room) {
const { at, lit } = goalsOf(room);
const { springs } = memoryOf(room);
const [top, bottom] = heightsOf(room);
drawInside(pen.ctx, room.shape, () => {
for (const side of SIDES.filter((one) => !lit[one])) {
const across = pen.calm ? at[side] : springs[side].value;
traceLine(pen.ctx, [across, top], [across, bottom]);
line(pen.ctx, { colour: pen.colour, width: LINE.width, alpha: LINE.alpha });
}
});
}
function drawWhite(pen, room, { places, left }) {
const [top, bottom] = heightsOf(room);
drawInside(pen.ctx, room.shape, () => {
for (const across of places) {
traceLine(pen.ctx, [across, top], [across, bottom]);
line(pen.ctx, { colour: COLOURS.ink, width: LINE.flash * left, alpha: left });
}
});
}
function drawMarks(pen, { room }) {
const { opened, springs } = memoryOf(room);
if (opened !== null) {
const left = 1 - opened / OPENED;
if (!pen.calm && left > 0) drawWhite(pen, room, { places: SIDES.map((side) => springs[side].value), left });
} else if (mouthOf(room) > 0 && bossShown(pen, room)) drawGoals(pen, room);
}
function stepMarks(room, seconds) {
const memory = memoryOf(room);
if (memory.opened !== null) {
memory.opened += seconds;
return;
}
const { at } = goalsOf(room);
for (const side of SIDES) follow(memory.springs[side], at[side], { ...LINE_MOTION, seconds });
}
function hearMarks({ sound, layer: { room } }, { type }) {
if (type !== 'cut' || mouthOf(room) > 0) return;
const memory = memoryOf(room);
if (memory.opened !== null) return;
memory.opened = 0;
sound.noise(SOUND.crack);
sound.tone(SOUND.clack.pitch, SOUND.clack.look);
}
const MARKS = { floor: drawMarks, step: stepMarks, hear: hearMarks };
function biteOf(done) {
if (done < JAW.bite) return mix(JAW.from, 1, done / JAW.bite);
return 1 - smooth((done - JAW.leave) / (1 - JAW.leave));
}
export function drawJaw({ ctx }, { deep, half, way, done }) {
const front = deep * biteOf(done);
const points = JAW.teeth * 2;
const tipAt = way[0] > 0 ? 1 : 0;
const teeth = Array.from({ length: points + 1 }, (_, i) => [i % 2 === tipAt ? front : front - JAW.nose, -half + (2 * half * i) / points]);
traceShape(ctx, [[-JAW.behind, -half], ...teeth, [-JAW.behind, half]]);
paint(ctx, COLOURS.red, JAW.fill);
}
export const jawsView = (words) => withBoss(withStrike(inTurn(GATES_VIEW, MARKS), { drawThing: drawJaw }), words);
