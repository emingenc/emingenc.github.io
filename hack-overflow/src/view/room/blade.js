import { mixColour } from '../cast/ink.js';
import { COLOURS } from '../palette.js';
import { fill } from './trace.js';
const BLADE = { core: 0.28, glow: 0.9, glowAlpha: 0.24, white: 0.35, fade: 3 };
function traceLens(ctx, { from, to }, width) {
const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
const length = Math.hypot(dx, dy) || 1;
const [nx, ny] = [(-dy / length) * width, (dx / length) * width];
const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
ctx.beginPath();
ctx.moveTo(from[0], from[1]);
ctx.quadraticCurveTo(mx + nx, my + ny, to[0], to[1]);
ctx.quadraticCurveTo(mx - nx, my - ny, from[0], from[1]);
ctx.closePath();
}
export function drawBlade(ctx, beam, { cool, most }) {
const heat = Math.max(0, Math.min(1, beam.left / beam.seconds));
const alpha = Math.min(1, heat * BLADE.fade);
const white = Math.max(0, (heat - BLADE.white) / (1 - BLADE.white));
traceLens(ctx, beam, Math.min(most, BLADE.glow * heat));
fill(ctx, cool, BLADE.glowAlpha * alpha);
traceLens(ctx, beam, Math.min(most, BLADE.core * heat));
fill(ctx, mixColour(cool, COLOURS.ink, white), alpha);
}
