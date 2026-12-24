import { edgesOf } from '../../../core/geometry.js';
import { hold, mix, smooth } from '../../../view/cast/springs.js';
import { COLOURS, foeColour } from '../../../view/palette.js';
import { addLine, line, paint } from '../../../view/room/trace.js';
import { signOf } from '../../boss/keeper.js';
import { drawersOf } from '../../drawers.js';
import { numbers } from '../../numbers.js';
import { windOf } from '../../strike.js';
import { bodySpring, bossLook, bossShown, drawPart, withBoss } from '../boss.js';
import { drawFrontSign, drawerBeat, drawersView } from '../drawers.js';
import { inTurn } from '../in-turn.js';
import { boxAlong, createMemory, drawPlate, rimmed, swingIn } from '../signs.js';
import { withStrike } from '../strike.js';
const ROW_TOPS = numbers('0 57 98 139 182 223 268 348');
const ROWS = ROW_TOPS.length - 1;
const HALF = { wide: 112, right: 148, lap: 2 };
const SPINE = numbers('106 0 48 348');
const SIDES = [-1, 1];
const EYE_ROW = 3;
const MOVE = { every: 1, out: 0.42, slide: 0.36, pull: 0.2, shoot: 0.6, blow: 0.16, hang: 0.2, more: 0.14 };
const ORDER = numbers('2 5 3 6 4');
const SPRING = { rate: 20, damping: 0.5 };
const SQUASH = { wind: 0.12, blow: -0.16, rate: 24, damping: 0.45 };
const TREMBLE = { far: 0.045, rate: 31, step: 1.9 };
const INSIDE = { colour: COLOURS.bg, inset: 20, reach: 20 };
const SIGN = { grow: 0.95, lift: 1.55, half: 0.95, high: 0.5, clear: 0.1 };
const FLIP = { shut: 0.12, open: 0.26, thin: 0.04 };
const FALL = { seconds: 0.6, drop: 3.2, turn: 1.3 };
const NOD = { deep: 0.16, rate: 11 };
const SHAKE = { wide: 0.16, rate: 26, alpha: 0.5 };
const YES = { edge: COLOURS.ink, grow: SIGN.grow, alpha: 1 };
const NO = { edge: COLOURS.pale, grow: SIGN.grow, alpha: SHAKE.alpha };
const BEAT_GROW = 0.08;
const HEARD = {
note: { seconds: 0.12, type: 'triangle', volume: 0.14 },
notes: { base: 523, steps: numbers('0 4'), gap: 0.09 },
shut: { seconds: 0.05, volume: 0.22, highpass: 1800 },
fall: { to: 110, seconds: 0.4, type: 'triangle', volume: 0.14, from: 330 },
};
const THING = {
from: 0.6, out: 0.28, stand: 0.72, end: 0.5, front: 0.5, body: 0.72, plate: 0.92, width: 0.16, back: 2,
files: 4, apart: 1.3, file: 0.1, fileAlpha: 0.55, grip: 0.3, gripHalf: 0.42,
};
const isOpen = (room) => signOf(room) === null;
function idleOf({ time }, row) {
const turn = Math.floor(time / MOVE.every);
const isOut = time % MOVE.every < MOVE.out && ORDER[turn % ORDER.length] === row;
return isOut ? (turn % 2 ? 1 : -1) * MOVE.slide : 0;
}
function goalOf(rig, { row, side }) {
if (!rig.room) return 0;
const { wind, past } = windOf(rig.room);
if (past < MOVE.blow) return side * MOVE.shoot;
if (wind > 0) return wind * ROWS > row ? -side * MOVE.pull : 0;
if (isOpen(rig.room)) return side * (MOVE.hang + (row % 2) * MOVE.more);
return rig.calm ? 0 : idleOf(rig, row);
}
const HALVES = ROW_TOPS.slice(0, ROWS).flatMap((top, row) => SIDES.map((side) => ({
row, side, valueOf: bodySpring((rig) => goalOf(rig, { row, side }), SPRING),
box: [side < 0 ? 0 : HALF.right, top, HALF.wide, ROW_TOPS[row + 1] - top + HALF.lap],
})));
function trembleOf(rig, row) {
if (rig.calm || !rig.room || !isOpen(rig.room)) return 0;
return TREMBLE.far * Math.sin(rig.time * TREMBLE.rate + row * TREMBLE.step);
}
const shiftOf = (rig, { row, side, valueOf }) => valueOf(rig) + side * trembleOf(rig, row);
const squashOf = bodySpring((rig) => {
if (!rig.room) return 0;
const { wind, past } = windOf(rig.room);
return past < MOVE.blow ? SQUASH.blow : wind * SQUASH.wind;
}, SQUASH);
function drawInside(ctx, { unit, high }, shifts) {
ctx.beginPath();
for (let row = 0; row < ROWS; row += 1) {
const [left, right] = [shifts[2 * row], shifts[2 * row + 1]];
const top = Math.max(ROW_TOPS[row], INSIDE.inset);
const low = Math.min(ROW_TOPS[row + 1], ROW_TOPS[ROWS] - INSIDE.inset);
const from = Math.min(left, 0) - INSIDE.reach * unit;
const wide = Math.max(right, 0) + INSIDE.reach * unit - from;
if (left < 0 || right > 0) ctx.rect(from, top * unit - high / 2, wide, (low - top) * unit);
}
paint(ctx, INSIDE.colour);
}
function drawCabinet(ctx, picture) {
const shifts = HALVES.map((half) => shiftOf(picture.rig, half));
const squash = squashOf(picture.rig);
ctx.save();
ctx.scale(1 + squash, 1 - squash);
drawInside(ctx, picture, shifts);
drawPart(ctx, picture, SPINE);
let moved = 0;
HALVES.forEach(({ box }, i) => {
if (shifts[i] !== moved) ctx.translate(shifts[i] - moved, 0);
moved = shifts[i];
drawPart(ctx, picture, box);
});
ctx.restore();
}
function eyesOf(rig, eyes) {
const squash = squashOf(rig);
return eyes.map((eye, i) => {
const shift = shiftOf(rig, HALVES[2 * EYE_ROW + i]);
return eye.map(([left, top]) => [(left + shift) * (1 + squash), top * (1 - squash)]);
});
}
export const KEEPER_LOOK = bossLook('keeper', { draw: drawCabinet, eyes: eyesOf });
const memoryOf = createMemory((room) => ({ key: signOf(room), was: null, since: Infinity, clock: 0, at: null, told: signOf(room) }));
function turnSign(memory, room) {
const key = signOf(room);
if (key === memory.key) return;
Object.assign(memory, { was: memory.key, key, since: 0 });
}
function step(room, seconds) {
const memory = memoryOf(room);
Object.assign(memory, { clock: memory.clock + seconds, since: memory.since + seconds });
turnSign(memory, room);
}
function ceilingAt(shape, left) {
const tops = edgesOf(shape)
.filter(([from, to]) => (from[0] - left) * (to[0] - left) <= 0 && from[0] !== to[0])
.map(([from, to]) => mix(from[1], to[1], (left - from[0]) / (to[0] - from[0])));
return tops.length ? Math.min(...tops) : -Infinity;
}
function placeOf({ shape }, [left, top]) {
const ceiling = Math.max(...[-SIGN.half, 0, SIGN.half].map((aside) => ceilingAt(shape, left + aside)));
return [left, Math.max(top - SIGN.lift, ceiling + SIGN.high + SIGN.clear)];
}
function answerOf(preview, key) {
const aimed = preview?.mark?.call;
if (aimed === undefined) return null;
return aimed === key ? 'yes' : 'no';
}
function beatOf(pen, room, key) {
const wanted = drawersOf(room).find((drawer) => drawer.key === key);
return wanted && !wanted.called ? drawerBeat(pen, room) : { pulse: 0, white: false };
}
function poseOf(pen, { room, preview }, { key, clock }) {
const answer = answerOf(preview, key);
const beat = beatOf(pen, room, key);
const sway = pen.calm ? 0 : 1;
if (answer === 'yes') return { ...YES, move: [0, sway * NOD.deep * Math.abs(Math.sin(clock * NOD.rate))] };
if (answer === 'no') return { ...NO, move: [sway * SHAKE.wide * Math.sin(clock * SHAKE.rate), 0] };
const edge = beat.white ? COLOURS.ink : foeColour(key);
return { edge, grow: SIGN.grow * (1 + beat.pulse * BEAT_GROW), alpha: 1, move: [0, 0] };
}
function drawFlap(ctx, sign, open) {
ctx.save();
ctx.translate(...sign.at);
ctx.scale(1, Math.max(FLIP.thin, open));
drawFrontSign(ctx, { ...sign, at: [0, 0] });
ctx.restore();
}
function drawFall(ctx, { was, since }, at) {
const done = since / FALL.seconds;
if (was === null || done >= 1) return;
ctx.save();
ctx.translate(at[0], at[1] + FALL.drop * done * done);
ctx.rotate(FALL.turn * done);
drawFrontSign(ctx, { at: [0, 0], key: was, grow: SIGN.grow, alpha: 1 - done });
ctx.restore();
}
function drawSign(pen, scene, memory) {
const { since, was, key, at } = memory;
const isShutting = !pen.calm && was !== null && since < FLIP.shut;
if (isShutting) return drawFlap(pen.ctx, { at, key: was, grow: SIGN.grow }, 1 - since / FLIP.shut);
const { move, ...pose } = poseOf(pen, scene, memory);
const open = pen.calm ? 1 : swingIn((since - FLIP.shut) / FLIP.open);
return drawFlap(pen.ctx, { ...pose, key, at: [at[0] + move[0], at[1] + move[1]] }, open);
}
function over(pen, scene) {
const memory = memoryOf(scene.room);
const shown = bossShown(pen, scene.room);
if (!shown) return;
if (!memory.at) memory.since = Math.min(memory.since, FLIP.shut);
memory.at = placeOf(scene.room, shown);
if (memory.key !== null) drawSign(pen, scene, memory);
else if (!pen.calm) drawFall(pen.ctx, memory, memory.at);
}
function playNotes(sound) {
const { base, steps, gap } = HEARD.notes;
sound.noise(HEARD.shut);
steps.forEach((note, i) => sound.tone(sound.note(note, base), { ...HEARD.note, delay: FLIP.shut + i * gap }));
}
function hear({ sound, layer }, event) {
const memory = memoryOf(layer.room);
if (event.type !== 'burst') return;
turnSign(memory, layer.room);
if (memory.told === memory.key || !memory.at) return;
memory.told = memory.key;
const { from, ...fall } = HEARD.fall;
if (memory.key === null) sound.tone(from, fall);
else playNotes(sound);
}
const SIGN_VIEW = { step, over, hear };
function reachOf(done, deep) {
const far = deep - THING.end;
if (done < THING.out) return mix(deep * THING.from, far, done / THING.out);
return mix(far, 0, smooth((done - THING.stand) / (1 - THING.stand)));
}
function drawFiles(ctx, tip, half) {
ctx.beginPath();
for (let i = 1; i <= THING.files; i += 1) {
const at = tip - THING.front - i * THING.apart;
addLine(ctx, [at, -half], [at, half]);
}
line(ctx, { colour: COLOURS.red, width: THING.file, alpha: THING.fileAlpha });
}
export function drawLongDrawer({ ctx }, { deep, half, done }) {
const tip = reachOf(hold(done, 0, 1), deep);
const look = { face: COLOURS.wall, edge: COLOURS.red, width: THING.width };
const body = half * THING.body;
drawPlate(ctx, [[-THING.back, -body], [tip - THING.front, -body], [tip - THING.front, body], [-THING.back, body]], look);
drawFiles(ctx, tip, body - THING.width);
drawPlate(ctx, boxAlong([tip - THING.front / 2, 0], [1, 0], { long: THING.front, deep: 2 * half * THING.plate }), look);
ctx.beginPath();
ctx.moveTo(tip, -THING.gripHalf);
ctx.lineTo(tip + THING.grip, -THING.gripHalf);
ctx.lineTo(tip + THING.grip, THING.gripHalf);
ctx.lineTo(tip, THING.gripHalf);
rimmed(ctx, { colour: COLOURS.red, width: THING.width });
}
export const keeperView = ({ title }) => inTurn(
withBoss(withStrike(drawersView(signOf), { drawThing: drawLongDrawer }), { title }),
SIGN_VIEW,
);
