import { radiusOf } from '../../core/room.js';
import { hold, mixPoint, smooth } from '../../view/cast/springs.js';
import { COLOURS } from '../../view/palette.js';
import { addLine, line, paint, traceCircle, traceShape } from '../../view/room/trace.js';
import { LONGEST_LIGHT, isLit, lampOf, lightLeft } from '../halve.js';
import { boxAlong, createMemory, drawInside, rimmed } from './signs.js';
export const WARM = '#ffe3a3';
const COLD = COLOURS.ice;
const GLASS = '#111829';
const LAMP = { reach: 0.42, edge: 0.09, rest: 0.9 };
const BODY = [[0, -LAMP.reach], [LAMP.reach, 0], [0, LAMP.reach], [-LAMP.reach, 0]];
const CAP = { half: 0.16, top: -0.5 };
const FLAME = { reach: 0.17 };
const CORE = BODY.map(([left, top]) => [(left * FLAME.reach) / LAMP.reach, (top * FLAME.reach) / LAMP.reach]);
const RING = { radius: 0.82, width: 0.07, rest: 0.6, track: 0.3, lit: 0.1 };
const LATE = { seconds: 0.7, every: 0.2, beat: 0.1 };
const BEAT = { every: 1.4, white: 0.2, swell: 0.35, grow: 0.12 };
const CUT = { from: 1.05, to: 1.95, width: 0.08, alpha: 0.6, dash: 0.22, gap: 0.16, flow: 1.2 };
const SHOWN = { clear: 0.16, width: 0.06, alpha: 0.85, hidden: 0.1 };
const SWEEP = { seconds: 0.25, wide: 0.9, alpha: 0.2, reach: 14, long: 40 };
const GLOW = { alpha: 0.11, fade: 0.6, flare: 0.09, settle: 0.4 };
const GLIDE = 0.3;
const SHAKE = { seconds: 0.25, reach: 0.12, rate: 55 };
const TOLD_MOST = 2;
const WORDS = { text: 'TOO FAR FROM THE LAMP', reach: { up: 1.2, down: 1.2, side: 1.2 }, size: 0.8 };
const PUFF = { colour: COLOURS.pale, speed: 3, size: 0.14, life: 0.3 };
const PUFFS = 6;
const SPARKS = { colour: WARM, speed: 7, life: 0.3, size: 0.12 };
const SPARK_COUNT = 10;
const FLASH = { inner: 0.5, radius: 1.7, seconds: 0.3, colour: WARM, width: 0.1 };
const CHORD = { notes: [0, 1, 2], apart: 2, base: 262, higher: 0.5, gap: 0.03, look: { seconds: 0.6, type: 'triangle', volume: 0.09 } };
const MATCH = { seconds: 0.25, volume: 0.22, highpass: 1800, to: 500 };
const KNOCK = { from: 130, look: { to: 70, seconds: 0.14, type: 'sine', volume: 0.3 } };
const QUARTER = Math.PI / 2;
const TURN = Math.PI * 2;
const memoryOf = createMemory((room) => {
const at = lampOf(room);
return { from: at, to: at, age: GLIDE, used: false, told: 0, sweep: null, shake: 0 };
});
const shownAt = ({ from, to, age }) => mixPoint(from, to, smooth(age / GLIDE));
function lampShown(pen, room) {
const goal = lampOf(room);
const memory = memoryOf(room);
if (!goal || pen.calm || !memory.to) return goal;
return shownAt(memory);
}
function step(room, seconds) {
if (!room.spec.dark) return;
const memory = memoryOf(room);
const goal = lampOf(room);
if (goal && (goal[0] !== memory.to?.[0] || goal[1] !== memory.to[1])) {
Object.assign(memory, { from: memory.to ? shownAt(memory) : goal, to: goal, age: 0 });
}
memory.age += seconds;
memory.shake = Math.max(0, memory.shake - seconds);
if (memory.sweep) memory.sweep.age += seconds;
}
function beatOf(pen, room) {
if (memoryOf(room).used || isLit(room)) return { white: false, scale: 1 };
if (pen.calm) return { white: true, scale: 1 };
const time = pen.time % BEAT.every;
const swell = Math.sin(Math.PI * hold(time / BEAT.swell, 0, 1));
return { white: time < BEAT.white, scale: 1 + BEAT.grow * swell };
}
function wayFrom({ x, y }, [left, top]) {
const far = Math.hypot(left - x, top - y) || 1;
return [(left - x) / far, (top - y) / far];
}
function drawCut(ctx, [across, down], { flow, colour }) {
ctx.setLineDash([CUT.dash, CUT.gap]);
ctx.lineDashOffset = -flow * CUT.flow;
ctx.beginPath();
for (const side of [-1, 1]) {
addLine(ctx, [across * CUT.from * side, down * CUT.from * side], [across * CUT.to * side, down * CUT.to * side]);
}
line(ctx, { colour, width: CUT.width, alpha: CUT.alpha });
ctx.setLineDash([]);
ctx.lineDashOffset = 0;
}
function toneOf(state, beat) {
if (state.aimed) return { face: COLOURS.ink, edge: COLOURS.ink, alpha: 1 };
if (state.share > 0) return { face: WARM, edge: COLOURS.amber, alpha: 1 };
return { face: GLASS, edge: beat.white ? COLOURS.ink : COLOURS.amber, alpha: beat.white ? 1 : LAMP.rest };
}
function drawBody(ctx, state, tone) {
traceShape(ctx, BODY);
paint(ctx, tone.face);
rimmed(ctx, { colour: tone.edge, width: LAMP.edge, alpha: tone.alpha });
ctx.beginPath();
addLine(ctx, [-CAP.half, CAP.top], [CAP.half, CAP.top]);
line(ctx, { colour: tone.edge, width: LAMP.edge, alpha: tone.alpha });
if (state.aimed || state.share <= 0) return;
traceShape(ctx, CORE);
paint(ctx, COLOURS.amber);
}
function drawArc(ctx, share, look) {
ctx.beginPath();
ctx.arc(0, 0, RING.radius, -QUARTER, -QUARTER + TURN * share);
line(ctx, look);
}
function drawRing(ctx, state, tone) {
if (state.aimed) {
drawArc(ctx, state.level, { colour: COLOURS.ink, width: RING.lit });
return;
}
traceCircle(ctx, [0, 0], RING.radius);
if (state.share <= 0) {
line(ctx, { colour: tone.edge, width: RING.width, alpha: tone.alpha * RING.rest });
return;
}
line(ctx, { colour: COLOURS.amber, width: RING.width, alpha: RING.track });
drawArc(ctx, state.share, { colour: state.late?.white ? COLOURS.ink : WARM, width: RING.lit });
}
function drawLamp(pen, room, state) {
const at = lampShown(pen, room);
if (!at) return;
const { ctx } = pen;
const memory = memoryOf(room);
const beat = beatOf(pen, room);
const tone = toneOf(state, beat);
const shake = pen.calm ? 0 : Math.sin(memory.shake * SHAKE.rate) * SHAKE.reach * (memory.shake / SHAKE.seconds);
ctx.save();
ctx.translate(at[0] + shake, at[1]);
const asks = !memory.used && !state.aimed && state.share <= 0 && !room.foes.some((foe) => foe.boss);
if (asks) drawCut(ctx, wayFrom(room.hero, at), { flow: pen.time, colour: tone.edge });
drawRing(ctx, state, tone);
ctx.scale(beat.scale, beat.scale);
drawBody(ctx, state, tone);
ctx.restore();
}
function lateOf(pen, left) {
if (left <= 0 || left > LATE.seconds) return null;
return { white: pen.calm || pen.time % LATE.every < LATE.beat };
}
function restOf(pen, room) {
const left = lightLeft(room);
return { aimed: false, level: 0, share: hold(left / LONGEST_LIGHT, 0, 1), late: lateOf(pen, left) };
}
function fillPockets(ctx, pockets, { colour, alpha }) {
for (const { shape } of pockets) {
traceShape(ctx, shape);
paint(ctx, colour, alpha);
}
}
function drawBands(ctx, pockets, { path, age }) {
const gone = (age / SWEEP.seconds) * SWEEP.reach;
const [dx, dy] = path.dir;
const bands = [1, -1].map((side) => boxAlong(
[path.from[0] - dy * gone * side, path.from[1] + dx * gone * side], path.dir, { long: SWEEP.long, deep: SWEEP.wide },
));
for (const { shape } of pockets) {
drawInside(ctx, shape, () => {
for (const band of bands) {
traceShape(ctx, band);
paint(ctx, COLD, SWEEP.alpha);
}
});
}
}
function glowOf(left, sweep) {
const flare = sweep ? GLOW.flare * hold(1 - sweep.age / GLOW.settle, 0, 1) : 0;
return (GLOW.alpha + flare) * hold(left / GLOW.fade, 0, 1);
}
function drawLight(pen, room) {
const left = lightLeft(room);
if (room.over || left <= 0) return;
const { sweep } = memoryOf(room);
fillPockets(pen.ctx, room.pockets, { colour: COLD, alpha: pen.calm ? GLOW.alpha : glowOf(left, sweep) });
if (!pen.calm && sweep && sweep.age < SWEEP.seconds) drawBands(pen.ctx, room.pockets, sweep);
}
function floor(pen, { room, preview }) {
if (!room.spec.dark) return;
drawLight(pen, room);
if (!preview) drawLamp(pen, room, restOf(pen, room));
}
function drawShown(ctx, room) {
ctx.beginPath();
for (const foe of room.foes) {
if (foe.boss || foe.seen > SHOWN.hidden) continue;
const radius = radiusOf(foe) + SHOWN.clear;
ctx.moveTo(foe.x + radius, foe.y);
ctx.arc(foe.x, foe.y, radius, 0, TURN);
}
line(ctx, { colour: COLOURS.pale, width: SHOWN.width, alpha: SHOWN.alpha });
}
function aim(pen, { room, preview }) {
if (!room.spec.dark || !lampOf(room)) return;
const level = preview.mark?.light ?? 0;
const rest = restOf(pen, room);
if (level <= 0 || rest.share > level) {
drawLamp(pen, room, rest);
return;
}
drawLamp(pen, room, { aimed: true, level, share: 0, late: null });
if (!isLit(room)) drawShown(pen.ctx, room);
}
function hearLight({ effects, sound, calm }, room, { paths, mark }) {
const memory = memoryOf(room);
memory.used = true;
memory.sweep = { path: paths[0], age: 0 };
const at = memory.to && !calm ? shownAt(memory) : lampOf(room);
if (at) {
effects.burst(at, SPARK_COUNT, SPARKS);
if (!calm) effects.ring(at, FLASH);
}
sound.noise(MATCH);
const base = CHORD.base * (1 + CHORD.higher * mark.even);
CHORD.notes.forEach((i) => sound.tone(sound.note(i * CHORD.apart, base), { ...CHORD.look, delay: i * CHORD.gap }));
}
function hearDark({ effects, sound, say }, room) {
const at = lampOf(room);
if (!at || room.over) return;
const memory = memoryOf(room);
memory.shake = SHAKE.seconds;
effects.burst(at, PUFFS, PUFF);
sound.tone(KNOCK.from, KNOCK.look);
if (memory.told >= TOLD_MOST) return;
memory.told += 1;
say(at, WORDS);
}
function hear(scene, event) {
const { room } = scene.layer;
if (event.type !== 'cut' || !room.spec.dark) return;
if (event.mark) hearLight(scene, room, event);
else if (!isLit(room)) hearDark(scene, room);
}
function over() {}
export const HALVE_VIEW = { floor, aim, over, step, hear };
