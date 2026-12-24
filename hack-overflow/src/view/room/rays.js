import { COLOURS } from '../palette.js';
import { TURN, stroke } from './trace.js';
const RAYS = { count: 8, width: 0.08, from: 0.95, to: 1.35, spin: 1.5, alpha: 0.75, swing: 0.25, rate: 18 };
const CORNERS = { width: 0.14, reach: 1.05, swing: 0.1, rate: 16, inner: 0.6 };
const DIAGONALS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
export function drawRays({ ctx, time }, [left, top]) {
ctx.beginPath();
for (let i = 0; i < RAYS.count; i++) {
const angle = (i / RAYS.count) * TURN + time * RAYS.spin;
const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
ctx.moveTo(left + dx * RAYS.from, top + dy * RAYS.from);
ctx.lineTo(left + dx * RAYS.to, top + dy * RAYS.to);
}
ctx.globalAlpha = RAYS.alpha + RAYS.swing * Math.sin(time * RAYS.rate);
stroke(ctx, COLOURS.ink, RAYS.width);
ctx.globalAlpha = 1;
}
export function drawCorners({ ctx, time }, [left, top], size = 1) {
const reach = (CORNERS.reach + CORNERS.swing * Math.sin(time * CORNERS.rate)) * size;
ctx.globalAlpha = 1;
ctx.beginPath();
for (const [sx, sy] of DIAGONALS) {
ctx.moveTo(left + sx * reach, top + sy * reach);
ctx.lineTo(left + sx * reach * CORNERS.inner, top + sy * reach * CORNERS.inner);
}
stroke(ctx, COLOURS.red, CORNERS.width);
}
