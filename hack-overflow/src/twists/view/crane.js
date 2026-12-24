import { holds } from '../../core/geometry.js';
import { roomById } from '../../core/levels.js';
import { drawFoeSign } from '../../view/cast/foe/index.js';
import { createSpring, follow, hold, mix } from '../../view/cast/springs.js';
import { COLOURS, FONT, foeColour } from '../../view/palette.js';
import { TURN, addLine, line, paint, traceLine } from '../../view/room/trace.js';
import { craneOf, dropOf } from '../crane.js';
import { boxAlong, createMemory, drawPlate, rimmed, swingIn } from './signs.js';
const BEAM = { rise: 2.1, inset: 0.3, width: 0.07, alpha: 0.45 };
const TROLLEY = { long: 0.62, deep: 0.2, rest: 0.9, width: 0.06, alpha: 0.7 };
const CRATE = { wide: 1.96, high: 1.36, hang: 1.02, edge: 0.1, face: -0.44, faceSize: 1.02, number: 0.5, font: 1.08, rim: 0.14 };
const ROPE = { width: 0.05, alpha: 0.5, half: 0.4 };
const BEAT = { every: 1.4, flash: 0.2, move: 0.12, seconds: 0.4 };
const TRAVEL = { rate: 30, damping: 0.85 };
const HOOK_SECONDS = 0.3;
const HOOK_FROM = 0.5;
const FALL_SECONDS = 0.55;
const SHRINK = 0.55;
const CORNERS = { half: 0.62, arm: 0.3, width: 0.09, quiet: 0.55 };
const RAYS = { count: 8, from: 0.5, to: 0.86, width: 0.09 };
const END = { seconds: 0.4, dust: 6, from: 0.45, to: 1.1, width: 0.08, far: 1.3, spin: 4 };
const PLANK = { long: 0.6, deep: 0.18 };
const WAYS = [{ across: -0.9, down: -0.45 }, { across: 0.85, down: -0.55 }, { across: -0.6, down: 0.8 }, { across: 0.75, down: 0.65 }];
const WORDS = { most: 2, text: 'BROKEN', reach: { up: 0.9, down: 0.9, side: 0.9 }, size: 1.1 };
const HARBOUR_SECTOR = 2;
const RATTLE = { seconds: 0.05, volume: 0.13, highpass: 1600, lowpass: 6000 };
const RATTLES = [{ delay: 0 }, { delay: 0.07 }, { delay: 0.14 }];
const THUD = { to: 40, seconds: 0.24, type: 'triangle', volume: 0.34 };
const THUD_FROM = 120;
const CRACK = { seconds: 0.22, volume: 0.35, highpass: 500, lowpass: 7000, to: 600 };
const NOTE = { seconds: 0.2, type: 'square', volume: 0.12 };
const NOTES = [{ step: 2, delay: 0.06 }, { step: 4, delay: 0.17 }];
const NOTE_BASE = 392;
const HEARD = { kick: 4, freeze: 0.08, ring: { radius: 1.1, seconds: 0.3, width: 0.1 }, sparks: { count: 14, speed: 9 } };
export function addShape(ctx, [first, ...rest]) {
ctx.moveTo(...first);
for (const corner of rest) ctx.lineTo(...corner);
ctx.closePath();
}
const memoryOf = createMemory(() => ({
trolley: createSpring(), placed: false, goal: 0, used: false, said: 0, hook: HOOK_SECONDS, fall: FALL_SECONDS, ends: [],
}));
export function ceilingAt(shape, left) {
let top = Infinity;
shape.forEach(([fromLeft, fromTop], i) => {
const [toLeft, toTop] = shape[(i + 1) % shape.length];
if ((left - fromLeft) * (left - toLeft) > 0 || fromLeft === toLeft) return;
top = Math.min(top, fromTop + ((toTop - fromTop) * (left - fromLeft)) / (toLeft - fromLeft));
});
return top;
}
function yardOf({ shape }) {
const lefts = shape.map(([left]) => left);
const [from, to] = [Math.min(...lefts) + BEAM.inset, Math.max(...lefts) - BEAM.inset];
const [near, far] = [from + TROLLEY.rest, to - TROLLEY.rest];
return {
y: Math.min(...shape.map(([, down]) => down)) - BEAM.rise, from, to,
rest: ceilingAt(shape, far) >= ceilingAt(shape, near) ? far : near,
};
}
function drawBeam({ ctx, colour }, { from, to, y }) {
traceLine(ctx, [from, y], [to, y]);
line(ctx, { colour, width: BEAM.width, alpha: BEAM.alpha });
}
function drawTrolley({ ctx, colour }, at) {
drawPlate(ctx, boxAlong(at, [1, 0], { long: TROLLEY.long, deep: TROLLEY.deep }),
{ face: COLOURS.wall, edge: colour, width: TROLLEY.width, alpha: TROLLEY.alpha });
}
function drawRopes({ ctx, colour }, from, { at: [left, top], size }) {
const [aside, high] = [CRATE.wide * size * ROPE.half, (CRATE.high * size) / 2];
ctx.beginPath();
addLine(ctx, from, [left - aside, top - high]);
addLine(ctx, from, [left + aside, top - high]);
line(ctx, { colour, width: ROPE.width, alpha: ROPE.alpha });
}
function drawNumber({ ctx }, [left, top], { order, size }) {
ctx.save();
ctx.font = `${size}px ${FONT}`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.strokeStyle = COLOURS.bg;
ctx.lineWidth = CRATE.rim;
ctx.strokeText(String(order), left, top);
ctx.fillStyle = COLOURS.ink;
ctx.fillText(String(order), left, top);
ctx.restore();
}
export function drawCrate(pen, { at: [left, top], size, foe, sector, white }) {
const corners = boxAlong([left, top], [1, 0], { long: CRATE.wide * size, deep: CRATE.high * size });
const paper = foeColour(foe.key);
drawPlate(pen.ctx, corners, { face: paper, edge: white ? COLOURS.ink : paper, width: CRATE.edge });
drawFoeSign(pen.ctx, { at: [left + CRATE.face * size, top], size: CRATE.faceSize * size, paper, sector });
if (foe.order !== undefined) drawNumber(pen, [left + CRATE.number * size, top], { order: foe.order, size: CRATE.font * size });
}
function beatOf({ time, calm }, { used }) {
if (used) return { dip: 0, white: false };
if (calm) return { dip: 0, white: true };
const phase = time % BEAT.every;
const dip = phase < BEAT.seconds ? Math.sin((phase / BEAT.seconds) * Math.PI) * BEAT.move : 0;
return { dip, white: phase < BEAT.flash };
}
function goalOf({ preview, room }, yard) {
const { falling, due } = craneOf(room);
const at = falling?.at ?? due ?? (preview && dropOf(preview)?.at);
return at ? hold(at[0], yard.from + TROLLEY.long / 2, yard.to - TROLLEY.long / 2) : yard.rest;
}
function placeTrolley(pen, scene, yard) {
const mem = memoryOf(scene.room);
mem.goal = goalOf(scene, yard);
if (pen.calm || !mem.placed) Object.assign(mem.trolley, { value: mem.goal, speed: 0 });
mem.placed = true;
return mem.trolley.value;
}
export const sectorOf = ({ layer }) => roomById(layer.spec.id)?.sector ?? HARBOUR_SECTOR;
function drawHooked(pen, scene, { yard, left }) {
const mem = memoryOf(scene.room);
const { waiting: [foe], falling } = craneOf(scene.room);
if (!foe || falling) return;
const { dip, white } = beatOf(pen, mem);
const come = pen.calm ? 1 : swingIn(mem.hook / HOOK_SECONDS);
const at = [left, yard.y + CRATE.hang - HOOK_FROM * (1 - come) + dip];
drawRopes(pen, [left, yard.y], { at, size: 1 });
drawCrate(pen, { at, size: 1, foe, sector: sectorOf(scene), white: white || Boolean(scene.preview?.mark) });
}
function traceCorners(ctx, [left, top]) {
ctx.beginPath();
for (const [across, down] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
const [cornerLeft, cornerTop] = [left + across * CORNERS.half, top + down * CORNERS.half];
ctx.moveTo(cornerLeft - across * CORNERS.arm, cornerTop);
ctx.lineTo(cornerLeft, cornerTop);
ctx.lineTo(cornerLeft, cornerTop - down * CORNERS.arm);
}
}
function traceRays(ctx, [left, top]) {
ctx.beginPath();
for (let i = 0; i < RAYS.count; i += 1) {
const angle = ((i + 1 / 2) / RAYS.count) * TURN;
const [across, down] = [Math.cos(angle), Math.sin(angle)];
addLine(ctx, [left + across * RAYS.from, top + down * RAYS.from], [left + across * RAYS.to, top + down * RAYS.to]);
}
}
function drawDue(pen, room) {
const { falling, due } = craneOf(room);
const at = falling?.at ?? due;
if (!at || !room.pockets.some(({ shape }) => holds(shape, at))) return;
traceCorners(pen.ctx, at);
line(pen.ctx, { colour: pen.colour, width: CORNERS.width, alpha: CORNERS.quiet });
}
function floor(pen, scene) {
const yard = yardOf(scene.room);
const left = placeTrolley(pen, scene, yard);
drawDue(pen, scene.room);
drawBeam(pen, yard);
drawTrolley(pen, [left, yard.y]);
drawHooked(pen, scene, { yard, left });
}
function aim(pen, { preview }) {
const drop = dropOf(preview);
if (!drop) return;
if (drop.breaks) traceRays(pen.ctx, drop.at);
else traceCorners(pen.ctx, drop.at);
rimmed(pen.ctx, { colour: COLOURS.ink, width: drop.breaks ? RAYS.width : CORNERS.width });
}
function drawDust({ ctx }, { at: [left, top], age }) {
const done = age / END.seconds;
ctx.beginPath();
for (let i = 0; i < END.dust; i += 1) {
const angle = (i / END.dust) * TURN;
const [from, to] = [mix(END.from, END.to, done), mix(END.from, END.to, hold(2 * done, 0, 1))];
addLine(ctx, [left + Math.cos(angle) * from, top + Math.sin(angle) * from], [left + Math.cos(angle) * to, top + Math.sin(angle) * to]);
}
line(ctx, { colour: COLOURS.pale, width: END.width, alpha: 1 - done });
}
function drawPlanks({ ctx, colour }, { at: [left, top], age }) {
const done = age / END.seconds;
const out = (1 - (1 - done) ** 2) * END.far;
ctx.beginPath();
WAYS.forEach(({ across, down }, i) => {
const turn = i + END.spin * done;
addShape(ctx, boxAlong([left + across * out, top + down * out], [Math.cos(turn), Math.sin(turn)], PLANK));
});
paint(ctx, colour, 1 - done);
}
function drawEnds(pen, room) {
for (const end of memoryOf(room).ends) {
if (end.broke) drawPlanks(pen, end);
else drawDust(pen, end);
}
}
function drawFall(pen, scene) {
const { falling } = craneOf(scene.room);
const foe = falling && scene.room.stock.find(({ id }) => id === falling.id);
if (!foe) return;
const mem = memoryOf(scene.room);
const done = pen.calm ? 1 : hold(1 - falling.left / mem.fall, 0, 1);
const yard = yardOf(scene.room);
const from = [mem.trolley.value, yard.y + CRATE.hang];
const at = [mix(from[0], falling.at[0], done), mix(from[1], falling.at[1], done * done)];
const size = mix(1, SHRINK, done);
drawRopes(pen, [from[0], yard.y], { at, size });
drawCrate(pen, { at, size, foe, sector: sectorOf(scene), white: false });
}
function over(pen, scene) {
drawFall(pen, scene);
drawEnds(pen, scene.room);
}
function step(room, seconds) {
const mem = memoryOf(room);
if (mem.placed) follow(mem.trolley, mem.goal, { ...TRAVEL, seconds });
mem.hook = Math.min(HOOK_SECONDS, mem.hook + seconds);
for (const end of mem.ends) end.age += seconds;
mem.ends = mem.ends.filter(({ age }) => age < END.seconds);
}
function hearLower({ sound }, mem, { seconds }) {
mem.fall = seconds;
for (const delay of RATTLES) sound.noise({ ...RATTLE, ...delay });
}
function endFall({ effects, sound, calm, colour }, mem, { at, broke }) {
if (!calm) mem.ends.push({ at, broke, age: 0 });
mem.hook = 0;
sound.tone(THUD_FROM, THUD);
effects.kick([0, 1], HEARD.kick);
effects.ring(at, { ...HEARD.ring, colour });
}
function hearBreak(scene, mem, event) {
const { effects, sound, colour, say } = scene;
const at = [event.x, event.y];
endFall(scene, mem, { at, broke: true });
effects.freeze(HEARD.freeze);
effects.burst(at, HEARD.sparks.count, { colour, speed: HEARD.sparks.speed });
sound.noise(CRACK);
for (const { step: note, delay } of NOTES) sound.tone(sound.note(note, NOTE_BASE), { ...NOTE, delay });
if (mem.said >= WORDS.most) return;
mem.said += 1;
say(at, WORDS);
}
const HEARS = {
cut: (scene, mem, { mark }) => {
if (mark) mem.used = true;
},
lower: hearLower,
release: (scene, mem, { x, y }) => endFall(scene, mem, { at: [x, y], broke: false }),
break: hearBreak,
};
function hear(scene, event) {
HEARS[event.type]?.(scene, memoryOf(scene.layer.room), event);
}
export const CRANE_VIEW = { floor, aim, over, step, hear };
