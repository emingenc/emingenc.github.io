import { hold } from '../../view/cast/springs.js';
import { TURN } from '../../view/room/trace.js';
const NIGHT = '#05070d';
const BOXES = [
{ top: -0.46, low: -0.18, half: 0.36 },
{ top: -0.11, low: 0.17, half: 0.43 },
{ top: 0.24, low: 0.49, half: 0.365 },
];
const NECK = 0.275;
const REACH = 0.63;
const SHIFT = { top: -0.065, middle: 0.085, low: -0.025 };
const LAG = { top: 0.8, low: 0.15 };
const WOBBLE = { top: 0.9, low: -0.4 };
const LIFT = { radius: 0.11, hole: 0.05, rise: 0.03 };
const SLOT = { top: -0.43, tall: 0.22, half: 0.27, follow: 0.5, line: 0.025, shade: 0.5 };
const SEAM = { line: 0.065, shade: 0.8 };
const RIB = { line: 0.04, shade: 0.45, apart: 0.19, inset: 0.065 };
const EYE_SIZE = 1.1;
const EYE_HIGH = -0.2;
function within({ top, low, half }, side) {
const most = Math.sqrt(REACH ** 2 - Math.max(-top, low) ** 2) - half;
return hold(side, -most, most);
}
function sidesOf({ tip, tails, sway }) {
const hem = tails.reduce((sum, [left]) => sum + left, 0) / tails.length;
const top = within(BOXES[0], SHIFT.top + tip[0] * LAG.top + sway * WOBBLE.top);
const low = within(BOXES[2], SHIFT.low + hem * LAG.low + sway * WOBBLE.low);
return [top, within(BOXES[1], (top + low) / 2 + SHIFT.middle), low];
}
function traceRight(ctx, sides) {
BOXES.forEach(({ top, low, half }, i) => {
ctx.lineTo(sides[i] + half, top);
ctx.lineTo(sides[i] + half, low);
const next = BOXES[i + 1];
if (!next) return;
const neck = (sides[i] + sides[i + 1]) / 2 + NECK;
ctx.lineTo(neck, low);
ctx.lineTo(neck, next.top);
});
}
function traceLeft(ctx, sides) {
for (let i = BOXES.length - 1; i >= 0; i--) {
const { top, low, half } = BOXES[i];
ctx.lineTo(sides[i] - half, low);
const next = BOXES[i - 1];
if (!next) return;
ctx.lineTo(sides[i] - half, top);
const neck = (sides[i] + sides[i - 1]) / 2 - NECK;
ctx.lineTo(neck, top);
ctx.lineTo(neck, next.low);
}
}
function trace(ctx, shape) {
const sides = sidesOf(shape);
const [{ top, half }] = BOXES;
ctx.beginPath();
ctx.moveTo(sides[0] - half, top);
ctx.arc(sides[0], top, LIFT.radius, TURN / 2, TURN);
traceRight(ctx, sides);
traceLeft(ctx, sides);
ctx.closePath();
}
function outline(shape) {
const sides = sidesOf(shape);
const corners = BOXES.flatMap(({ top, low, half }, i) => [-half, half].flatMap((side) => [
[sides[i] + side, top], [sides[i] + side, low],
]));
return [...corners, [sides[0], BOXES[0].top - LIFT.radius]];
}
function strokeRim(ctx, { rim, full }, { line, shade }) {
ctx.globalAlpha = full * shade;
ctx.strokeStyle = rim;
ctx.lineWidth = line;
ctx.stroke();
}
function drawSeams(ctx, sides, pen) {
ctx.beginPath();
for (let i = 1; i < BOXES.length; i++) {
const [upper, lower] = [BOXES[i - 1], BOXES[i]];
const middle = (upper.low + lower.top) / 2;
ctx.moveTo(Math.max(sides[i - 1] - upper.half, sides[i] - lower.half), middle);
ctx.lineTo(Math.min(sides[i - 1] + upper.half, sides[i] + lower.half), middle);
}
strokeRim(ctx, pen, SEAM);
}
function drawRibs(ctx, sides, pen) {
ctx.beginPath();
for (let i = 1; i < BOXES.length; i++) {
const { top, low } = BOXES[i];
for (let place = -1; place <= 1; place++) {
ctx.moveTo(sides[i] + place * RIB.apart, top + RIB.inset);
ctx.lineTo(sides[i] + place * RIB.apart, low - RIB.inset);
}
}
strokeRim(ctx, pen, RIB);
}
function drawHoles(ctx, sides, pen) {
ctx.fillStyle = NIGHT;
ctx.beginPath();
ctx.arc(sides[0], BOXES[0].top - LIFT.rise, LIFT.hole, 0, TURN);
ctx.rect(sides[0] * SLOT.follow - SLOT.half, SLOT.top, SLOT.half * 2, SLOT.tall);
ctx.fill();
strokeRim(ctx, pen, SLOT);
}
function wear(ctx, shape, rim) {
const sides = sidesOf(shape);
ctx.save();
const pen = { rim, full: ctx.globalAlpha };
drawSeams(ctx, sides, pen);
if (!shape.still) drawRibs(ctx, sides, pen);
drawHoles(ctx, sides, pen);
ctx.restore();
}
const face = { top: SLOT.top + SLOT.tall / 2 - EYE_HIGH * EYE_SIZE, size: EYE_SIZE, hole: false };
export const CRATE = { trace, outline, wear, face };
