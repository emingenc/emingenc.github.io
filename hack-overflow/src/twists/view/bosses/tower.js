import { hold, mix } from '../../../view/cast/springs.js';
import { COLOURS } from '../../../view/palette.js';
import { TURN, addLine, line, paint } from '../../../view/room/trace.js';
import { loadOf } from '../../boss/tower.js';
import { windOf } from '../../strike.js';
import { numbers } from '../../numbers.js';
import { bodySpring, bossLook, bossShown, drawPart, withBoss } from '../boss.js';
import { CRANE_VIEW, addShape, ceilingAt } from '../crane.js';
import { inTurn } from '../in-turn.js';
import { boxAlong, createMemory, drawPlate, swingIn } from '../signs.js';
import { withStrike } from '../strike.js';
const PLATES = ['0 108', '97 171', '160 229', '217 279', '267 348'].map(numbers).map(([top, low]) => ({ top, low }));
const PICTURE_WIDE = 248;
const EYE_PLATE = 1;
const FOOT = 1.55;
const STILL_PLATE = 3;
const SWAY = { wide: 0.055, rate: 2.1, step: 1.4, shake: 0.09, fast: 38 };
const GAP = { open: 0.27, wind: -0.14, jump: 0.14, dip: -0.085 };
const HELD = { jump: 0.2, landed: 0.13, lighter: 0.14 };
const SPRING = { rate: 24, damping: 0.42 };
const LANDED = 0.75;
const STRETCH = { high: 1.1, wide: 0.9 };
const LIGHT = { rows: numbers('103 165 223 273'), wide: 1.5, extra: 0.1, least: 0.1, from: 1.16, to: 1.55, slope: 0.16, ray: 0.11 };
const MIDDLE_ROW = 174;
const STACK = { most: 6, wide: 1.3, deep: 0.22, pitch: 0.34, head: 1.66, spiderHead: 1.3, roof: 0.14, rim: 0.14, alpha: 0.6 };
const UNEVEN = numbers('0.05 -0.08 0.07 -0.05 0.08 -0.04');
const HOP = { press: 0.2, high: 0.25, seconds: 0.4 };
const DROP_SECONDS = 0.25;
const FLY = { seconds: 0.4, side: 1.9, rise: 1.1, fall: 0.9, turn: 4 };
const CLACK = { seconds: 0.07, volume: 0.3, highpass: 900, lowpass: 4200 };
const KNOCK = { from: 340, to: { to: 170, seconds: 0.09, type: 'square', volume: 0.14 } };
const rowsToUnits = (row, unit) => (row - MIDDLE_ROW) * unit;
const isLanding = (rig) => rig.time > LANDED && rig.time < LANDED + HELD.landed;
const loadMemory = createMemory((rig) => ({ load: loadOf(rig.room), at: -Infinity }));
function isLighter(rig) {
const mem = loadMemory(rig);
const load = loadOf(rig.room);
if (load < mem.load) mem.at = rig.time;
mem.load = load;
return rig.time - mem.at < HELD.lighter;
}
function gapGoal(rig) {
const open = loadOf(rig.room) === 0 ? GAP.open : 0;
if (rig.calm) return open;
const { wind, past } = windOf(rig.room);
const lighter = isLighter(rig);
if (wind > 0) return open + GAP.wind * wind;
if (past < HELD.jump) return open + GAP.jump;
return isLanding(rig) || lighter ? open + GAP.dip : open;
}
const gapOf = bodySpring(gapGoal, SPRING);
function poseOf(rig) {
const gap = gapOf(rig);
const open = loadOf(rig.room) === 0;
const pulse = open ? 0 : gap;
const { wind } = windOf(rig.room);
const rock = (i) => SWAY.wide * Math.sin(rig.time * SWAY.rate + i * SWAY.step);
const shake = (i) => SWAY.shake * wind * Math.sin(rig.time * SWAY.fast + i * Math.PI);
const sway = (i) => (rig.calm ? 0 : rock(i) + shake(i));
return {
gap,
open,
wide: 1 - pulse * STRETCH.wide,
high: 1 + pulse * STRETCH.high,
shifts: PLATES.map((plate, i) => [sway(i), (i - STILL_PLATE) * gap]),
};
}
function inFrame(ctx, { wide, high }, draw) {
ctx.save();
ctx.translate(0, FOOT);
ctx.scale(wide, high);
ctx.translate(0, -FOOT);
draw();
ctx.restore();
}
function drawRays(ctx, seams) {
ctx.beginPath();
seams.forEach((middle, i) => {
const down = (i - (seams.length - 1) / 2) * LIGHT.slope;
for (const way of [-1, 1]) addLine(ctx, [way * LIGHT.from, middle + down], [way * LIGHT.to, middle + 2 * down]);
});
line(ctx, { colour: COLOURS.ink, width: LIGHT.ray });
}
function drawLight(ctx, { open, gap, shifts }, unit) {
if (!open || gap < LIGHT.least) return;
const tall = gap + LIGHT.extra;
const seams = LIGHT.rows.map((row, i) => rowsToUnits(row, unit) + (shifts[i][1] + shifts[i + 1][1]) / 2);
ctx.beginPath();
for (const middle of seams) ctx.rect(-LIGHT.wide / 2, middle - tall / 2, LIGHT.wide, tall);
paint(ctx, COLOURS.ink);
drawRays(ctx, seams);
}
function drawBody(ctx, picture) {
const pose = poseOf(picture.rig);
inFrame(ctx, pose, () => {
drawLight(ctx, pose, picture.unit);
for (let i = PLATES.length - 1; i >= 0; i -= 1) {
const { top, low } = PLATES[i];
ctx.save();
ctx.translate(...pose.shifts[i]);
drawPart(ctx, picture, [0, top, PICTURE_WIDE, low - top]);
ctx.restore();
}
});
}
function movedEyes(rig, eyes) {
const { wide, high, shifts } = poseOf(rig);
const [side, down] = shifts[EYE_PLATE];
return eyes.map((eye) => eye.map(([left, top]) => [(left + side) * wide, FOOT + (top + down - FOOT) * high]));
}
export const TOWER_LOOK = bossLook('tower', { draw: drawBody, eyes: movedEyes });
const memoryOf = createMemory((room) => ({ load: loadOf(room), heard: loadOf(room), since: DROP_SECONDS, gone: [], top: null }));
function heaveOf({ calm }, room) {
if (calm) return 0;
const { wind, past } = windOf(room);
if (wind > 0) return HOP.press * wind;
return past < HOP.seconds ? -HOP.high * Math.sin((past / HOP.seconds) * Math.PI) : 0;
}
const headOf = ({ spec }) => (spec.twist.startsWith('guard') ? STACK.spiderHead : STACK.head);
function footOf(room, [left, top], count) {
const roof = ceilingAt(room.shape, left);
const least = Number.isFinite(roof) ? roof + STACK.roof + count * STACK.pitch : -Infinity;
return Math.max(least, top - headOf(room));
}
function slabsOf(pen, room, at) {
const mem = memoryOf(room);
const count = Math.min(STACK.most, loadOf(room));
const sunk = pen.calm ? 1 : swingIn(mem.since / DROP_SECONDS);
const foot = footOf(room, at, count) + heaveOf(pen, room) - STACK.pitch * (1 - sunk);
return Array.from({ length: count }, (_, i) => [at[0] + UNEVEN[i], foot - STACK.deep / 2 - i * STACK.pitch]);
}
function drawSlabs({ ctx, colour }, slabs, alpha = STACK.alpha) {
if (!slabs.length) return;
ctx.beginPath();
for (const { at, turn = 0 } of slabs) {
addShape(ctx, boxAlong(at, [Math.cos(turn), Math.sin(turn)], { long: STACK.wide, deep: STACK.deep }));
}
line(ctx, { colour: COLOURS.bg, width: STACK.rim, alpha });
paint(ctx, colour, alpha);
}
function drawStack(pen, { room }) {
const at = bossShown(pen, room);
if (!at) return;
const places = slabsOf(pen, room, at);
memoryOf(room).top = places.at(-1) ?? null;
drawSlabs(pen, places.map((place) => ({ at: place })));
}
function drawFlying(pen, { room }) {
if (pen.calm) return;
for (const { age, from, way } of memoryOf(room).gone) {
const done = age / FLY.seconds;
const at = [from[0] + way * FLY.side * done, from[1] - FLY.rise * Math.sin(done * Math.PI) + FLY.fall * done * done];
drawSlabs(pen, [{ at, turn: way * FLY.turn * done }], STACK.alpha * (1 - done * done));
}
}
function step(room, seconds) {
const mem = memoryOf(room);
const load = loadOf(room);
const isLighter = load < mem.load;
mem.load = load;
mem.since += seconds;
for (const flying of mem.gone) flying.age += seconds;
mem.gone = mem.gone.filter(({ age }) => age < FLY.seconds);
if (!isLighter || !mem.top) return;
mem.since = 0;
mem.gone.push({ age: 0, from: mem.top, way: mem.top[0] > 0 ? -1 : 1 });
}
function hear({ sound, layer: { room } }, event) {
if (event.type !== 'break' && event.type !== 'burst') return;
const mem = memoryOf(room);
const load = loadOf(room);
if (load < mem.heard) {
sound.noise(CLACK);
sound.tone(KNOCK.from, KNOCK.to);
}
mem.heard = load;
}
const LOAD_VIEW = {
floor: (pen, scene) => {
drawStack(pen, scene);
drawFlying(pen, scene);
},
step,
hear,
};
const CRATE = { most: 2.2, share: 0.78, start: 0.55, stands: 0.22, goes: 0.72, edge: 0.16, plank: 0.14, inner: 0.3, clear: 0.1 };
const TRAIL = { apart: 0.34, width: 0.2 };
const DUST = { from: 0.2, to: 0.8, small: 0.22, grow: 0.3, out: 0.2, rise: 0.9, alpha: 0.85 };
function drawTrail(ctx, { along, side, alpha }) {
ctx.beginPath();
for (const aside of [-TRAIL.apart, 0, TRAIL.apart]) addLine(ctx, [0, aside * side], [along - side / 2, aside * side]);
line(ctx, { colour: COLOURS.red, width: TRAIL.width, alpha });
}
function drawHeavy(ctx, { along, side, alpha }) {
const half = side / 2;
drawPlate(ctx, [[along - half, -half], [along + half, -half], [along + half, half], [along - half, half]],
{ face: COLOURS.wall, edge: COLOURS.red, width: CRATE.edge, alpha });
const inner = half - CRATE.inner;
ctx.beginPath();
addLine(ctx, [along - inner, -half], [along - inner, half]);
addLine(ctx, [along + inner, -half], [along + inner, half]);
addLine(ctx, [along - inner, inner], [along + inner, -inner]);
line(ctx, { colour: COLOURS.red, width: CRATE.plank, alpha });
}
function drawDust(ctx, { deep, side, done }) {
const part = (done - DUST.from) / (DUST.to - DUST.from);
if (part < 0 || part >= 1) return;
const radius = DUST.small + DUST.grow * part;
ctx.beginPath();
for (const way of [-1, 1]) {
for (const [up, out] of [[0, DUST.out * part], [DUST.rise * part, 0]]) {
const [along, across] = [deep - radius - up, way * (side / 2 + out)];
ctx.moveTo(along + radius, across);
ctx.arc(along, across, radius, 0, TURN);
}
}
paint(ctx, COLOURS.pale, DUST.alpha * (1 - part));
}
export function towerThing({ ctx }, { deep, half, done }) {
const side = Math.min(CRATE.most, 2 * half * CRATE.share);
const fall = hold(done / CRATE.stands, 0, 1);
const along = mix(deep * CRATE.start, deep - side / 2 - CRATE.clear, fall * fall);
const alpha = 1 - hold((done - CRATE.goes) / (1 - CRATE.goes), 0, 1);
if (fall < 1) drawTrail(ctx, { along, side, alpha: 1 - fall });
drawHeavy(ctx, { along, side, alpha });
drawDust(ctx, { deep, side, done });
}
export const towerView = ({ title }) => (
withBoss(withStrike(inTurn(CRANE_VIEW, LOAD_VIEW), { drawThing: towerThing }), { title })
);
