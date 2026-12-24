import { radiusOf } from '../../core/room/rules.js';
import { hold, mix } from '../../view/cast/springs.js';
import { COLOURS } from '../../view/palette.js';
import { drawCross, line, paint, traceLine, traceShape } from '../../view/room/trace.js';
import { gateAt, gatesOf, handleOf, heldOf, nextGate } from '../gates.js';
import { boxAlong, chevronAt, createMemory, drawInside, drawPlate, rimmed } from './signs.js';
const INWARD = { left: 1, right: -1 };
const SIDES = Object.keys(INWARD);
const RAIL = { width: 0.34 };
const KNOB = { near: 0.05, far: 0.9, high: 1.5, edge: 0.1 };
const PRINT = { high: 0.86, ahead: 0.21 };
const BEAT = { every: 1.4, seconds: 0.4, move: 0.15, white: 0.2 };
const GRIP = { half: 0.7 };
const BAR = { width: 0.32 };
const SLAM = { wind: 0.04, back: 0.14, run: 0.11, speed: 3, flash: 0.24, shake: 0.18, jump: 0.16, rate: 52, push: 0.2 };
const HIT = SLAM.wind + SLAM.run;
const SHAKE = { seconds: 0.2, reach: 0.1, rate: 80 };
const LATCH = { past: 0.75, out: 0.08, rim: 0.16 };
const COMING = { width: 0.12 };
const CLICK_AFTER = 0.05;
const CROSS = { reach: 0.34, width: 0.18, edge: 0.14 };
const SOUND = {
slide: { seconds: HIT, volume: 0.3, highpass: 60, lowpass: 500, to: 2400 },
crash: { seconds: 0.2, volume: 0.44, highpass: 40, lowpass: 2600, to: 160, delay: HIT },
thud: { pitch: 82, look: { to: 38, seconds: 0.34, type: 'sine', volume: 0.42, delay: HIT } },
latch: { pitch: 1900, look: { to: 700, seconds: 0.05, type: 'square', volume: 0.07, delay: HIT + CLICK_AFTER } },
knock: { pitch: 140, look: { to: 90, seconds: 0.09, type: 'triangle', volume: 0.2 } },
kick: 6,
};
const memoryOf = createMemory(() => ({ age: 0, used: false, moves: {}, shake: {} }));
const spanOf = (values) => [Math.min(...values), Math.max(...values)];
const heightsOf = ({ shape }) => spanOf(shape.map(([, down]) => down));
function wallAt(pieces, height) {
const piece = pieces.find(([from, to]) => (from[1] - height) * (to[1] - height) <= 0 && from[1] !== to[1]);
if (!piece) return null;
const [from, to] = piece;
return mix(from[0], to[0], (height - from[1]) / (to[1] - from[1]));
}
function handleLook(room, side) {
const pieces = handleOf(room, side);
if (!pieces.length) return null;
const [top, bottom] = spanOf(pieces.flat().map(([, down]) => down));
const middle = (top + bottom) / 2;
const walls = [-GRIP.half, 0, GRIP.half].map((off) => wallAt(pieces, middle + off)).filter((across) => across !== null);
const out = side === 'left' ? Math.min(...walls) : Math.max(...walls);
return { side, way: INWARD[side], pieces, middle, out };
}
function beatOf({ calm }, { used, age }) {
if (used) return { shift: 0, lit: false };
if (calm) return { shift: 0, lit: true };
const now = age % BEAT.every;
return { shift: BEAT.move * Math.sin(Math.PI * hold(now / BEAT.seconds, 0, 1)), lit: now < BEAT.white };
}
function shakeOf({ calm }, { shake }, side) {
const left = shake[side] ?? 0;
return calm || left <= 0 ? 0 : SHAKE.reach * Math.sin(left * SHAKE.rate);
}
function pushOf({ calm }, { moves }, side) {
const age = moves[side]?.age ?? Infinity;
return calm ? 0 : SLAM.push * (1 - hold(age / (HIT + SLAM.shake), 0, 1));
}
function drawRail({ ctx, colour }, { pieces }, shift) {
ctx.lineCap = 'round';
for (const [from, to] of pieces) {
traceLine(ctx, [from[0] + shift, from[1]], [to[0] + shift, to[1]]);
rimmed(ctx, { colour, width: RAIL.width });
}
ctx.lineCap = 'butt';
}
function drawKnob({ ctx, colour }, { way, out, middle }, { shift, lit }) {
const centre = [out + shift - (way * (KNOB.near + KNOB.far)) / 2, middle];
const corners = boxAlong(centre, [way, 0], { long: KNOB.far - KNOB.near, deep: KNOB.high });
drawPlate(ctx, corners, { face: colour, edge: lit ? COLOURS.ink : colour, width: KNOB.edge });
traceShape(ctx, chevronAt([centre[0] + way * PRINT.ahead, middle], [way, 0], PRINT.high));
paint(ctx, COLOURS.bg);
}
function jumpOf(since) {
const left = 1 - since / SLAM.shake;
return left <= 0 ? 0 : SLAM.jump * left * Math.abs(Math.sin(since * SLAM.rate));
}
function shownAt(pen, room, side) {
const to = gatesOf(room)[side];
const move = memoryOf(room).moves[side];
if (!move || pen.calm) return to;
const way = INWARD[side];
if (move.age < SLAM.wind) return move.from - way * SLAM.back * Math.sin((Math.PI * move.age) / SLAM.wind);
if (move.age < HIT) return mix(move.from, to, ((move.age - SLAM.wind) / SLAM.run) ** SLAM.speed);
return to - way * jumpOf(move.age - HIT);
}
function hasMoved(room, side) {
const [left, right] = spanOf(room.shape.map(([across]) => across));
return Math.abs(gatesOf(room)[side] - (side === 'left' ? left : right)) > KNOB.near;
}
const stripOf = ([from, to], [top, bottom]) => [[from, top], [to, top], [to, bottom], [from, bottom]];
function glowOf({ calm }, { age = Infinity } = {}) {
const since = age - HIT;
return calm || since < 0 || since > SLAM.flash ? 0 : 1 - since / SLAM.flash;
}
function latchOf(room, side) {
const held = heldOf(room).find(({ gate }) => gate === side);
if (!held) return null;
const half = (radiusOf(held.foe) + LATCH.past) * held.part;
return [held.foe.y - half, held.foe.y + half];
}
function drawLatch({ ctx }, { at, way }, span) {
traceShape(ctx, stripOf([at - way * BAR.width, at + way * LATCH.out], span));
line(ctx, { colour: COLOURS.bg, width: LATCH.rim });
paint(ctx, COLOURS.ink);
}
function drawGate(pen, room, { side, way }) {
if (!hasMoved(room, side)) return;
const { ctx, colour } = pen;
const move = memoryOf(room).moves[side];
const at = shownAt(pen, room, side);
const glow = glowOf(pen, move);
const latch = (move?.age ?? Infinity) < HIT && !pen.calm ? null : latchOf(room, side);
drawInside(ctx, room.shape, () => {
traceShape(ctx, stripOf([at - way * BAR.width, at], heightsOf(room)));
paint(ctx, colour);
if (glow > 0) paint(ctx, COLOURS.ink, glow);
if (latch) drawLatch(pen, { at, way }, latch);
});
}
const aimedAt = ({ preview, room }) => (preview?.paths.length ? gateAt(room, preview.paths[0].to) : null);
function blockedSide(scene) {
const side = aimedAt(scene);
return side && !scene.preview.mark && nextGate(scene.room, side) === null ? side : null;
}
function floor(pen, scene) {
const { room } = scene;
const memory = memoryOf(room);
const handles = SIDES.map((side) => handleLook(room, side)).filter(Boolean);
for (const handle of handles) drawGate(pen, room, handle);
const beat = beatOf(pen, memory);
for (const handle of handles) {
const moved = shakeOf(pen, memory, handle.side) + handle.way * pushOf(pen, memory, handle.side);
drawRail(pen, handle, moved);
const lit = beat.lit || scene.preview?.mark?.gate === handle.side;
drawKnob(pen, handle, { lit, shift: handle.way * beat.shift + moved });
}
}
function over(pen, scene) {
if (blockedSide(scene)) drawCross(pen.ctx, scene.preview.paths[0].to, { ...CROSS, colour: COLOURS.ink });
}
function aim(pen, { preview, room }) {
const { mark, after } = preview;
if (!mark?.gate) return;
const { ctx } = pen;
const [at, way] = [mark.to, INWARD[mark.gate]];
const [top, bottom] = heightsOf(room);
drawInside(ctx, room.shape, () => {
traceLine(ctx, [at, top], [at, bottom]);
line(ctx, { colour: COLOURS.ink, width: COMING.width });
const latch = latchOf(after, mark.gate);
if (latch) drawLatch(pen, { at, way }, latch);
});
}
const ageBy = (memory, seconds) => {
memory.age += seconds;
for (const move of Object.values(memory.moves)) move.age += seconds;
for (const side of Object.keys(memory.shake)) memory.shake[side] -= seconds;
};
const step = (room, seconds) => ageBy(memoryOf(room), seconds);
function hearSlam({ sound, effects, layer: { room } }, { gate, from }) {
const memory = memoryOf(room);
memory.used = true;
memory.moves[gate] = { from, age: 0 };
sound.noise(SOUND.slide);
sound.noise(SOUND.crash);
sound.tone(SOUND.thud.pitch, SOUND.thud.look);
if (latchOf(room, gate)) sound.tone(SOUND.latch.pitch, SOUND.latch.look);
effects.kick([INWARD[gate], 0], SOUND.kick);
}
function hearKnock({ sound, layer: { room } }, side) {
memoryOf(room).shake[side] = SHAKE.seconds;
sound.tone(SOUND.knock.pitch, SOUND.knock.look);
}
function hear(scene, { type, mark, paths }) {
if (type !== 'cut') return;
if (mark?.gate) {
hearSlam(scene, mark);
return;
}
const { room } = scene.layer;
const side = gateAt(room, paths[0].to);
if (side && nextGate(room, side) === null) hearKnock(scene, side);
}
export const GATES_VIEW = { floor, aim, over, step, hear };
