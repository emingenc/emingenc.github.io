import { COLOURS } from '../palette.js';
export const TURN = Math.PI * 2;
export function traceShape(ctx, shape, offset = [0, 0]) {
ctx.beginPath();
shape.forEach((corner, i) => {
const place = [corner[0] + offset[0], corner[1] + offset[1]];
if (i) ctx.lineTo(...place);
else ctx.moveTo(...place);
});
ctx.closePath();
}
export function addLine(ctx, from, to) {
ctx.moveTo(from[0], from[1]);
ctx.lineTo(to[0], to[1]);
}
const CROWN = { base: 0.85, side: 1, high: 0.95, dent: 0.45, low: 0.45, top: 1.2 };
export function traceCrown(ctx, at, half) {
const right = [[CROWN.dent, CROWN.low], [CROWN.side, CROWN.high], [CROWN.base, 0]];
const left = right.map(([across, up]) => [-across, up]).reverse();
traceShape(ctx, [...left, [0, CROWN.top], ...right].map(([across, up]) => [across * half, -up * half]), at);
}
export function traceLine(ctx, from, to) {
ctx.beginPath();
addLine(ctx, from, to);
}
export function traceCircle(ctx, at, radius) {
ctx.beginPath();
ctx.arc(at[0], at[1], radius, 0, TURN);
}
function traceCross(ctx, [across, down], reach) {
const [left, right, top, low] = [across - reach, across + reach, down - reach, down + reach];
ctx.beginPath();
addLine(ctx, [left, top], [right, low]);
addLine(ctx, [right, top], [left, low]);
}
export function fill(ctx, colour, alpha = 1) {
ctx.globalAlpha = alpha;
ctx.fillStyle = colour;
ctx.fill();
}
export function stroke(ctx, colour, width) {
ctx.strokeStyle = colour;
ctx.lineWidth = width;
ctx.stroke();
}
export function paint(ctx, colour, alpha = 1) {
fill(ctx, colour, alpha);
ctx.globalAlpha = 1;
}
export function line(ctx, { colour, width, alpha = 1 }) {
ctx.globalAlpha = alpha;
stroke(ctx, colour, width);
ctx.globalAlpha = 1;
}
export function drawCross(ctx, at, { reach, width, edge, colour }) {
ctx.lineCap = 'round';
traceCross(ctx, at, reach);
stroke(ctx, COLOURS.bg, width + edge);
stroke(ctx, colour, width);
ctx.lineCap = 'butt';
}
