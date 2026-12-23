import { hold, mix } from '../../view/cast/springs.js';
import { TURN } from '../../view/room/trace.js';
const REACH = 0.63;
const TOP = { rest: -0.61, down: 0.01, follow: 0.3, forward: 0.06 };
const TURN_OVER = { past: 0.02, quick: 50 };
const PLAIN = [
{ bend: { x: 0.08, y: -0.57 }, end: { x: 0.14, y: -0.5 } },
{ bend: { x: 0.19, y: -0.46 }, end: { x: 0.23, y: -0.41 } },
{ bend: { x: 0.27, y: -0.37 }, end: { x: 0.29, y: -0.33 } },
{ bend: { x: 0.42, y: -0.18 }, end: { x: 0.42, y: 0.05 } },
];
const CREST = [
{ bend: { x: 0.38, y: -0.62 }, end: { x: 0.48, y: -0.35 } },
{ bend: { x: 0.49, y: -0.17 }, end: { x: 0.32, y: -0.2 } },
{ bend: { x: 0.29, y: -0.41 }, end: { x: 0.14, y: -0.36 } },
{ bend: { x: 0.23, y: -0.14 }, end: { x: 0.42, y: 0.05 } },
];
const HIP = { x: 0.48, y: 0.22 };
const DRIP = { side: 0.095, middle: 0.11, inward: 0.86 };
const LIGHT = { x: -0.21, top: -0.31, low: 0.2, outer: -0.47, inner: -0.34, middle: -0.04, shade: 0.75 };
const BUBBLES = [
{ x: 0.23, from: 0.27, to: -0.04, radius: 0.07, start: 0.4 },
{ x: 0.04, from: 0.37, to: 0.15, radius: 0.06, start: 0.6 },
];
const BUBBLE = { line: 0.035, speed: 0.22, grow: 4 };
const curlOf = ({ tip }) => hold((tip[0] + TURN_OVER.past) * TURN_OVER.quick, -1, 1);
const topOf = (shape) => [shape.tip[0] * TOP.follow + curlOf(shape) * TOP.forward, shape.tip[1] + TOP.down];
function flankOf(shape, side) {
const amount = Math.max(0, curlOf(shape) * side);
const [left, top] = topOf(shape);
const sink = shape.tip[1] - TOP.rest;
const last = PLAIN.length - 1;
const placed = (plain, crest, share) => [
side * mix(plain.x, crest.x, amount) + left * share,
mix(plain.y, crest.y, amount) + sink * share,
];
return PLAIN.map(({ bend, end }, i) => [
placed(bend, CREST[i].bend, 1 - i / last),
placed(end, CREST[i].end, Math.max(0, 1 - (i + 1) / last)),
]);
}
function dripOf({ tails }, i) {
const radius = i === 1 ? DRIP.middle : DRIP.side;
const [left, top] = [tails[i][0] * DRIP.inward, tails[i][1] - radius];
const near = Math.min(1, (REACH - radius) / Math.hypot(left, top));
return { left: left * near, top: top * near, radius };
}
function traceEnd(ctx, { left, top, radius }) {
ctx.quadraticCurveTo(left + radius, top + radius, left, top + radius);
ctx.quadraticCurveTo(left - radius, top + radius, left - radius, top);
}
function traceDrips(ctx, shape) {
const drips = shape.tails.map((tail, i) => dripOf(shape, i));
ctx.quadraticCurveTo(HIP.x + shape.sway, HIP.y, drips[0].left + drips[0].radius, drips[0].top);
drips.forEach((drip, i) => {
traceEnd(ctx, drip);
const next = drips[i + 1];
if (!next) return;
const [left, top] = shape.gaps[i];
ctx.quadraticCurveTo(drip.left - drip.radius, top, left, top);
ctx.quadraticCurveTo(next.left + next.radius, top, next.left + next.radius, next.top);
});
const { end } = PLAIN.at(-1);
ctx.quadraticCurveTo(shape.sway - HIP.x, HIP.y, -end.x, end.y);
}
function trace(ctx, shape) {
const top = topOf(shape);
ctx.beginPath();
ctx.moveTo(...top);
for (const [bend, end] of flankOf(shape, 1)) ctx.quadraticCurveTo(...bend, ...end);
traceDrips(ctx, shape);
const back = flankOf(shape, -1);
for (let i = back.length - 1; i >= 0; i--) ctx.quadraticCurveTo(...back[i][0], ...(back[i - 1]?.[1] ?? top));
ctx.closePath();
}
function sidePoints(shape, side) {
const flank = flankOf(shape, side);
const top = topOf(shape);
const [bend, end] = flank[0];
const middle = [0, 1].map((axis) => (top[axis] + end[axis]) / 2 / 2 + bend[axis] / 2);
return [middle, ...flank.map((curve) => curve[1])];
}
function dripPoints(shape, i) {
const { left, top, radius } = dripOf(shape, i);
return [[left, top + radius], [left + radius, top], [left - radius, top]];
}
const outline = (shape) => [
topOf(shape),
...sidePoints(shape, 1),
...sidePoints(shape, -1),
...shape.tails.flatMap((tail, i) => dripPoints(shape, i)),
];
function drawLight(ctx, rim) {
const { x: left, top, low, outer, inner, middle } = LIGHT;
ctx.beginPath();
ctx.moveTo(left, top);
ctx.quadraticCurveTo(outer, middle, left, low);
ctx.quadraticCurveTo(inner, middle, left, top);
ctx.globalAlpha *= LIGHT.shade;
ctx.fillStyle = rim;
ctx.fill();
}
function drawBubbles(ctx, time) {
ctx.beginPath();
for (const { x: left, from, to, radius, start } of BUBBLES) {
const way = (start + time * BUBBLE.speed) % 1;
const size = radius * Math.min(1, way * BUBBLE.grow, (1 - way) * BUBBLE.grow);
const top = mix(from, to, way);
ctx.moveTo(left + size, top);
ctx.arc(left, top, size, 0, TURN);
}
ctx.stroke();
}
function wear(ctx, shape, rim) {
const time = shape.calm || shape.still ? 0 : shape.time + (shape.phase ?? 0);
ctx.save();
ctx.strokeStyle = rim;
ctx.lineWidth = BUBBLE.line;
drawBubbles(ctx, time);
drawLight(ctx, rim);
ctx.restore();
}
export const WATER = { trace, outline, wear, face: { top: 0.06, size: 1.05, hole: false } };
