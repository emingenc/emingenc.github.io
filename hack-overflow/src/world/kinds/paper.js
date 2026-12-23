import { TURN } from '../../view/room/trace.js';
import { keeperWithin } from './reach.js';
const NIGHT = '#05070d';
const TOP = { y: -0.52, half: 0.34, follow: 0.3, rest: -0.61 };
const FOLD = { along: 0.18, down: 0.18, shade: 0.6 };
const REACH = 0.63;
const keepIn = keeperWithin(REACH);
const ENDS = {
right: { x: -0.17, y: 0.08 }, middleRight: { x: 0.12, y: -0.04 }, middleLeft: { x: -0.12, y: -0.02 },
left: { x: 0.16, y: 0.08 },
};
const NOTCH = 0.03;
const HOLE = { y: -0.39, radius: 0.058, line: 0.042 };
const RULES = { left: -0.23, right: 0.23, short: 0.11, first: 0.06, apart: 0.11, line: 0.036, shade: 0.6 };
function cardOf({ tip, tails }) {
const [shift, sink] = [tip[0] * TOP.follow, tip[1] - TOP.rest];
const top = TOP.y + sink;
const corner = keepIn(TOP.half + shift, top);
const way = [tails[0][0] - corner[0], tails[0][1] - corner[1]];
const part = FOLD.down / Math.hypot(way[0], way[1]);
const cut = [corner[0] - FOLD.along, corner[1]];
const end = [corner[0] + way[0] * part, corner[1] + way[1] * part];
return { left: keepIn(shift - TOP.half, top), cut, end, flap: [cut[0], end[1]] };
}
const endOf = (tail, way) => keepIn(tail[0] + way.x, tail[1] + way.y);
function traceEnd(ctx, from, to) {
ctx.lineTo(from[0], from[1]);
ctx.lineTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - NOTCH);
ctx.lineTo(to[0], to[1]);
}
function traceStrips(ctx, { tails, gaps }) {
const [first, second, third] = tails;
traceEnd(ctx, first, endOf(first, ENDS.right));
ctx.lineTo(gaps[0][0], gaps[0][1]);
traceEnd(ctx, endOf(second, ENDS.middleRight), second);
const end = endOf(second, ENDS.middleLeft);
ctx.lineTo(end[0], end[1]);
ctx.lineTo(gaps[1][0], gaps[1][1]);
traceEnd(ctx, endOf(third, ENDS.left), third);
}
function trace(ctx, shape) {
const { left, cut, end } = cardOf(shape);
ctx.beginPath();
ctx.moveTo(left[0], left[1]);
ctx.lineTo(cut[0], cut[1]);
ctx.lineTo(end[0], end[1]);
traceStrips(ctx, shape);
ctx.closePath();
}
function outline(shape) {
const { left, cut, end } = cardOf(shape);
return [left, cut, end, ...shape.tails];
}
function drawFlap(ctx, { cut, end, flap }, rim) {
ctx.beginPath();
ctx.moveTo(cut[0], cut[1]);
ctx.lineTo(end[0], end[1]);
ctx.lineTo(flap[0], flap[1]);
ctx.closePath();
ctx.globalAlpha *= FOLD.shade;
ctx.fillStyle = rim;
ctx.fill();
}
function drawHolePunch(ctx, left, rim) {
ctx.beginPath();
ctx.arc(left, HOLE.y, HOLE.radius, 0, TURN);
ctx.fillStyle = NIGHT;
ctx.fill();
ctx.strokeStyle = rim;
ctx.lineWidth = HOLE.line;
ctx.stroke();
}
function drawRules(ctx, rim) {
const { left, right, short, first, apart } = RULES;
ctx.beginPath();
ctx.moveTo(left, first);
ctx.lineTo(right, first);
ctx.moveTo(left, first + apart);
ctx.lineTo(right - short, first + apart);
ctx.globalAlpha *= RULES.shade;
ctx.strokeStyle = rim;
ctx.lineWidth = RULES.line;
ctx.stroke();
}
function wear(ctx, shape, rim) {
ctx.save();
drawHolePunch(ctx, shape.tip[0] * TOP.follow, rim);
drawFlap(ctx, cardOf(shape), rim);
drawRules(ctx, rim);
ctx.restore();
}
export const PAPER = { trace, outline, wear, face: { top: 0, size: 1.08, hole: false } };
