import { distance } from '../../../core/geometry.js';
import { hold, mix, mixPoint, smooth } from '../../../view/cast/springs.js';
import { COLOURS } from '../../../view/palette.js';
import { TURN, addLine, line, paint, traceShape } from '../../../view/room/trace.js';
import { bossIn } from '../../boss/boss.js';
import { isLit, lampOf } from '../../halve.js';
import { numberLists } from '../../numbers.js';
import { windOf } from '../../strike.js';
import { bossLook, bossShown, drawPart, withBoss } from '../boss.js';
import { HALVE_VIEW, WARM } from '../halve.js';
import { inTurn } from '../in-turn.js';
import { createMemory, drawArrow, drawPlate } from '../signs.js';
import { withStrike } from '../strike.js';
const WIDE_PIXELS = 348;
const mirrored = (points) => points.map(([left, top]) => [WIDE_PIXELS - left, top]);
const UPPER_WING = numberLists('0 0, 108 0, 114 46, 134 80, 154 100, 168 100, 168 192, 0 192');
const HEAD = numberLists('108 0, 240 0, 234 46, 198 100, 204 125, 196 190, 152 190, 144 125, 150 100, 114 46');
const [LOWER_WING, TAIL] = numberLists('0 186 160 149, 150 186 48 149');
const [LEFT, TOP, WIDE, HIGH] = LOWER_WING;
const RIGHT_LOWER_WING = [WIDE_PIXELS - LEFT - WIDE, TOP, WIDE, HIGH];
const ROOT = { upper: -0.17, lower: 0.31 };
const LAG = 0.9;
const BEAT = { rest: 4.2, lit: 17, deep: 0.3 };
const FOLD = { wide: 0.4, turn: 0.38 };
const SWEEP = { seconds: 0.45, wide: 0.24, turn: -0.14 };
const beatMemory = createMemory((rig) => ({ time: rig.time, phase: 0 }));
function phaseOf(rig) {
const memory = beatMemory(rig);
memory.phase += (rig.time - memory.time) * (isLit(rig.room) ? BEAT.lit : BEAT.rest);
memory.time = rig.time;
return memory.phase;
}
function wingsOf(rig, lag) {
const { wind, past } = windOf(rig.room);
if (rig.calm) return { wide: wind > 0 ? FOLD.wide : 1, turn: wind > 0 ? FOLD.turn : 0 };
const beat = 1 - (BEAT.deep * (1 - Math.cos(phaseOf(rig) - lag))) / 2;
const sweep = hold(1 - past / SWEEP.seconds, 0, 1) ** 2;
const folded = smooth(wind);
return { wide: mix(beat + SWEEP.wide * sweep, FOLD.wide, folded), turn: mix(SWEEP.turn * sweep, FOLD.turn, folded) };
}
function inWing(ctx, { wide, turn, side, root }, draw) {
ctx.save();
ctx.translate(0, root);
ctx.rotate(-side * turn);
ctx.scale(wide, 1);
ctx.translate(0, -root);
draw();
ctx.restore();
}
function wingPoint([left, top], { wide, turn, side, root }) {
const [across, down] = [left * wide, top - root];
const [cos, sin] = [Math.cos(-side * turn), Math.sin(-side * turn)];
return [across * cos - down * sin, root + across * sin + down * cos];
}
function drawCut(ctx, picture, outline) {
const { unit, wide, high } = picture;
ctx.save();
traceShape(ctx, outline.map(([left, top]) => [left * unit - wide / 2, top * unit - high / 2]));
ctx.clip();
drawPart(ctx, picture, [0, 0, WIDE_PIXELS, Math.max(...outline.map(([, top]) => top))]);
ctx.restore();
}
const SIDES = [
{ side: -1, upper: UPPER_WING, lower: LOWER_WING },
{ side: 1, upper: mirrored(UPPER_WING), lower: RIGHT_LOWER_WING },
];
function drawMoth(ctx, picture) {
const { rig } = picture;
const [lower, upper] = [wingsOf(rig, LAG), wingsOf(rig, 0)];
for (const { side, lower: box } of SIDES) {
inWing(ctx, { ...lower, side, root: ROOT.lower }, () => drawPart(ctx, picture, box));
}
for (const { side, upper: outline } of SIDES) {
inWing(ctx, { ...upper, side, root: ROOT.upper }, () => drawCut(ctx, picture, outline));
}
drawPart(ctx, picture, TAIL);
drawCut(ctx, picture, HEAD);
}
function eyesOnWings(rig, eyes) {
const pose = wingsOf(rig, 0);
return eyes.map((eye, i) => eye.map((point) => wingPoint(point, { ...pose, side: SIDES[i].side, root: ROOT.upper })));
}
export const MOTH_LOOK = bossLook('moth', { draw: drawMoth, eyes: eyesOnWings });
const RIGHT_HALF = numberLists('0 -0.95, 0.4 -0.85, 1.95 -1.6, 1.85 -0.45, 0.75 0.1, 1.45 0.55, 1.05 1.65, 0.25 0.95, 0 1.5');
const SHAPE = [...RIGHT_HALF, ...RIGHT_HALF.slice(1, -1).reverse().map(([left, top]) => [-left, top])];
const FEELERS = [-1, 1].map((side) => numberLists('0.15 -0.95, 0.75 -1.95').map(([left, top]) => [side * left, top]));
const EDGE = { width: 0.07, alpha: 0.8, called: 0.12, rate: 4.2, deep: 0.14, gain: 2 };
const WAY = { from: 1.7, to: 1.05, least: 0.6, width: 0.08, size: 1.1 };
const DUST = { every: 0.08, most: 5, small: 0.08, large: 0.22, stray: 0.35, turn: 2.4, alpha: 0.8 };
const NEAR = 1.3;
const CAUGHT = {
ring: { inner: 2.8, radius: 1.5, seconds: 0.3, colour: WARM, width: 0.1 },
note: { from: 660, look: { to: 880, seconds: 0.09, type: 'triangle', volume: 0.12 } },
};
const FLUTTER = { beats: 5, gap: 0.05, from: 150, look: { to: 110, seconds: 0.04, type: 'triangle', volume: 0.1 } };
const CLOSE = { from: 92, look: { to: 46, seconds: 0.3, type: 'triangle', volume: 0.3 } };
const signMemory = createMemory(() => ({ grains: [], age: 0, count: 0, lit: false, caught: false, scene: null }));
function traceEdge(ctx) {
traceShape(ctx, SHAPE);
for (const [root, tip] of FEELERS) addLine(ctx, root, tip);
}
function drawEdge(pen, [left, top], look) {
const { ctx } = pen;
const beat = pen.calm ? 0 : (EDGE.deep * (1 - Math.cos(pen.time * EDGE.rate))) / 2;
ctx.save();
ctx.translate(left, top);
ctx.scale(1 - beat, 1);
traceEdge(ctx);
ctx.restore();
line(ctx, look);
}
function wayBetween(at, lamp) {
const far = distance(at, lamp);
if (far < WAY.from + WAY.to + WAY.least) return null;
return { from: mixPoint(at, lamp, WAY.from / far), to: mixPoint(at, lamp, 1 - WAY.to / far) };
}
function drawDust(ctx, grains) {
ctx.beginPath();
grains.forEach(({ at: [left, top], turn }, i) => {
const radius = mix(DUST.small, DUST.large, (i + 1) / grains.length);
const [across, down] = [left + Math.cos(turn) * DUST.stray, top + Math.sin(turn) * DUST.stray];
ctx.moveTo(across + radius, down);
ctx.arc(across, down, radius, 0, TURN);
});
paint(ctx, COLOURS.pale, DUST.alpha);
}
function placesOf(pen, room) {
const at = room.spec.dark && !room.over ? bossShown(pen, room) : null;
const lamp = at && lampOf(room);
return lamp ? { at, lamp } : null;
}
const callsIt = (room, preview) => !isLit(room) && (preview?.mark?.light ?? 0) > 0;
function floor(pen, { room, preview }) {
const places = placesOf(pen, room);
if (!places) return;
const { grains } = signMemory(room);
if (grains.length && !pen.calm) drawDust(pen.ctx, grains);
if (isLit(room) || callsIt(room, preview)) return;
const alpha = EDGE.alpha * hold(1 - bossIn(room).seen * EDGE.gain, 0, 1);
if (alpha > 0) drawEdge(pen, places.at, { colour: COLOURS.pale, width: EDGE.width, alpha });
}
function aim(pen, { room, preview }) {
const places = placesOf(pen, room);
if (!places || !callsIt(room, preview)) return;
drawEdge(pen, places.at, { colour: COLOURS.ink, width: EDGE.called });
const way = wayBetween(places.at, places.lamp);
if (way) drawArrow(pen.ctx, way, { colour: COLOURS.ink, width: WAY.width, size: WAY.size, flow: pen.time });
}
function leaveGrain(memory, room, seconds) {
memory.age += seconds;
if (memory.age < DUST.every) return;
memory.age = 0;
const boss = bossIn(room);
const flies = isLit(room) && boss && !memory.caught;
if (flies) {
memory.count += 1;
memory.grains.push({ at: [boss.x, boss.y], turn: memory.count * DUST.turn });
}
if (!flies || memory.grains.length > DUST.most) memory.grains.shift();
}
function catchAtLamp(memory, room) {
const boss = bossIn(room);
const isNear = isLit(room) && boss && distance([boss.x, boss.y], lampOf(room)) < NEAR;
if (!isLit(room)) memory.caught = false;
if (!isNear || memory.caught) return;
memory.caught = true;
const { effects, sound, calm } = memory.scene ?? {};
if (effects && !calm) effects.ring(lampOf(room), CAUGHT.ring);
sound?.tone(CAUGHT.note.from, CAUGHT.note.look);
}
function step(room, seconds) {
const memory = signMemory(room);
if (memory.lit && !isLit(room) && !room.over && bossIn(room)) memory.scene?.sound.tone(CLOSE.from, CLOSE.look);
memory.lit = isLit(room);
catchAtLamp(memory, room);
leaveGrain(memory, room, seconds);
}
function hear(scene, event) {
if (event.type !== 'cut') return;
const { room } = scene.layer;
signMemory(room).scene = scene;
if (!event.mark || !bossIn(room) || signMemory(room).caught) return;
for (let beat = 0; beat < FLUTTER.beats; beat += 1) scene.sound.tone(FLUTTER.from, { ...FLUTTER.look, delay: beat * FLUTTER.gap });
}
const WING = { from: 0.72, to: 1.7, long: 0.68, across: 0.96, notch: 0.4, sweep: 1.5, edge: 0.16, rib: 0.1, ribs: 0.6 };
const LOBES = 4;
const GUST = { ahead: 0.35, long: 0.9, width: 0.14 };
function frontOf(tip, half) {
return Array.from({ length: 2 * LOBES + 1 }, (_, i) => {
const across = i / LOBES - 1;
const back = (i % 2 ? 0 : WING.notch) + WING.sweep * across * across;
return [tip - back, across * half];
});
}
function drawGust(ctx, lobes) {
ctx.beginPath();
for (const [left, top] of lobes) {
ctx.moveTo(left + GUST.ahead, top);
ctx.lineTo(left + GUST.ahead + GUST.long, top);
}
line(ctx, { colour: COLOURS.pale, width: GUST.width });
}
export function drawWing({ ctx }, { deep, half, done }) {
const tip = deep * mix(WING.from, WING.to, done);
const front = frontOf(tip, half * WING.across);
const root = [tip - deep * WING.long, 0];
drawPlate(ctx, [root, ...front], { face: COLOURS.wall, edge: COLOURS.red, width: WING.edge });
const lobes = front.filter((_, i) => i % 2);
ctx.beginPath();
for (const lobe of lobes) {
ctx.moveTo(...root);
ctx.lineTo(...lobe);
}
line(ctx, { colour: COLOURS.red, width: WING.rib, alpha: WING.ribs });
drawGust(ctx, lobes);
}
const SIGNS = inTurn(HALVE_VIEW, { floor, aim, step, hear });
export const mothView = ({ title }) => withBoss(withStrike(SIGNS, { drawThing: drawWing }), { title });
