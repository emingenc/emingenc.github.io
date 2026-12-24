import { stroke } from '../../view/room/trace.js';
const BOLT = { step: 0.8, least: 3, swing: 0.32, width: 0.13 };
const sideOf = (i, last) => (i % last === 0 ? 0 : (-1) ** i * BOLT.swing);
export function boltBetween(from, to) {
const [across, down] = [to[0] - from[0], to[1] - from[1]];
const far = Math.hypot(across, down) || 1;
const last = Math.max(BOLT.least, Math.round(far / BOLT.step));
return Array.from({ length: last + 1 }, (_, i) => {
const [part, side] = [i / last, sideOf(i, last) / far];
return [from[0] + across * part - down * side, from[1] + down * part + across * side];
});
}
export function drawBolt(ctx, corners, colour) {
ctx.beginPath();
ctx.moveTo(...corners[0]);
for (const corner of corners.slice(1)) ctx.lineTo(...corner);
stroke(ctx, colour, BOLT.width);
}
