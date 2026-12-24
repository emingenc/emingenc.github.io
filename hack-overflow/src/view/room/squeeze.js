import { foeIsOpen, sizeOf } from '../../core/room.js';
import { COLOURS } from '../palette.js';
import { bubbleOf, traceBubble } from './bubble.js';
import { RING_RADIUS } from './gauge.js';
import { fill, stroke, traceShape } from './trace.js';
const GLOW = { seconds: 0.35, width: 0.2, alpha: 0.7 };
const BLINK = { seconds: 0.5, alpha: 0.42 };
const LIFE = Math.max(GLOW.seconds, BLINK.seconds);
function drawGlow(ctx, foe, age) {
ctx.globalAlpha = GLOW.alpha * (1 - age / GLOW.seconds);
traceBubble(ctx, bubbleOf(foe, RING_RADIUS * sizeOf(foe)));
stroke(ctx, COLOURS.ink, GLOW.width);
}
function drawBlink(ctx, shape, age) {
const left = 1 - age / BLINK.seconds;
if (left <= 0) return;
traceShape(ctx, shape);
fill(ctx, COLOURS.dim, BLINK.alpha * left);
}
function drawRun(ctx, room, { pocket, age, between }) {
if (!room.pockets.includes(pocket)) return;
if (between) drawBlink(ctx, pocket.shape, age);
if (age >= GLOW.seconds) return;
for (const foe of room.foes) if (foe.pocket === pocket && foeIsOpen(room, foe)) drawGlow(ctx, foe, age);
}
export function createSqueeze(calm) {
const byRoom = new WeakMap();
const runsOf = (room) => byRoom.get(room) ?? [];
return {
hear(room, { parts, smaller, answered }) {
if (calm) return;
const between = !parts.length && !answered && smaller.length > 1;
byRoom.set(room, [...runsOf(room), ...smaller.map((pocket) => ({ pocket, between, age: 0 }))]);
},
step(room, seconds) {
const runs = runsOf(room);
for (const run of runs) run.age += seconds;
if (runs.some((run) => run.age >= LIFE)) byRoom.set(room, runs.filter((run) => run.age < LIFE));
},
draw(ctx, room) {
for (const run of runsOf(room)) drawRun(ctx, room, run);
ctx.globalAlpha = 1;
},
};
}
