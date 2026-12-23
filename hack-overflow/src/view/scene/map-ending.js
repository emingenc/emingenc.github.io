import { ROOMS } from '../../core/levels.js';
import { smooth } from '../cast/springs.js';
import { sectorColour } from '../palette.js';
import { clamp, outline, paint } from './pen.js';
const FAR = 7.5;
const LIGHT = { seconds: 2.4, width: 0.4, alpha: 0.3, rest: 0.12 };
function lightRooms({ ctx, stage }, elapsed) {
const front = (elapsed / LIGHT.seconds) * (1 + LIGHT.width);
ctx.globalCompositeOperation = 'lighter';
for (const room of ROOMS) {
const passed = clamp((front - Math.hypot(room.x, room.y) / FAR) / LIGHT.width);
if (!passed) continue;
stage.useFrame({ x: room.x, y: room.y, k: room.k });
outline(ctx, room.shape);
paint(ctx, sectorColour(room.sector), LIGHT.rest * smooth(passed) + (LIGHT.alpha - LIGHT.rest) * Math.sin(passed * Math.PI));
}
ctx.globalCompositeOperation = 'source-over';
}
export function drawEndingLight(pen) {
const { ending } = pen.state;
if (ending && !pen.calm) lightRooms(pen, ending.elapsed);
}
