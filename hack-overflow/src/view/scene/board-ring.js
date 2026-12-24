import { roomById } from '../../core/levels.js';
import { mix, smooth } from '../cast/springs.js';
import { wordScale } from '../layout.js';
import { COLOURS } from '../palette.js';
import { circle, clamp, line } from './pen.js';
const SELECT = { radius: 26, wide: 16, width: 3, under: 7, travel: 0.14 };
function pointOf(ring) {
const done = smooth(ring.age / SELECT.travel);
return [mix(ring.from[0], ring.to.x, done), mix(ring.from[1], ring.to.y, done)];
}
function stepRing(ring, seconds, selected) {
const room = roomById(selected) ?? null;
ring.age += seconds;
if (room === ring.to) return;
ring.fresh = !ring.to;
ring.from = ring.to && room ? pointOf(ring) : [room?.x, room?.y];
Object.assign(ring, { to: room, age: 0 });
}
function drawRing({ ctx, stage, calm }, ring) {
const pixel = wordScale(stage.size) / stage.camera.s;
const left = calm || !ring.fresh ? 0 : 1 - clamp(ring.age / SELECT.travel);
const at = calm ? [ring.to.x, ring.to.y] : pointOf(ring);
circle(ctx, at, (SELECT.radius + SELECT.wide * left) * pixel);
const alpha = 1 - left;
line(ctx, { colour: COLOURS.bg, width: SELECT.under * pixel, alpha });
line(ctx, { colour: COLOURS.ink, width: SELECT.width * pixel, alpha });
}
export function createRing() {
const ring = { to: null, from: [0, 0], age: 0, fresh: true };
return {
step: (seconds, state) => stepRing(ring, seconds, state.board.selected),
draw(pen) {
stepRing(ring, 0, pen.state.board.selected);
if (ring.to) drawRing(pen, ring);
},
};
}
