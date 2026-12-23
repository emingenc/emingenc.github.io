import { TURN } from '../../view/room/trace.js';
import { hold } from '../../view/cast/springs.js';
const BODY = 0.38;
const APART = 0.23;
const PLACES = [-APART, 0, APART];
const HALF = 0.055;
const SIDES = 4;
const PINS = SIDES * PLACES.length;
const FRAMES = [
{ along: [1, 0], out: [0, -1] }, { along: [0, 1], out: [1, 0] },
{ along: [-1, 0], out: [0, 1] }, { along: [0, -1], out: [-1, 0] },
];
const [TOP, RIGHT, BOTTOM] = [0, 1, 2];
const PIN = { rest: 0.135, least: 0.095, most: 0.18 };
const STEP = { size: 0.032, rounds: 2 };
const TIP_REST = -0.61;
const SIDE_TAIL = 0.42;
const MIDDLE_TAIL = 0.53;
const TAIL_REST = [SIDE_TAIL, MIDDLE_TAIL, SIDE_TAIL];
const TRAIL = { side: 0.4, upper: 1.4, lower: 0.45 };
const CORE = { half: 0.25, width: 0.035, shade: 0.45, dot: 0.035, mark: -0.175 };
const WIRE = { beside: 0.12, edge: 0.25 };
const WIRES = [
{ from: [WIRE.edge, -WIRE.beside], to: [BODY, -WIRE.beside] },
{ from: [-WIRE.edge, WIRE.beside], to: [-BODY, WIRE.beside] },
{ from: [WIRE.beside, WIRE.edge], to: [WIRE.beside, BODY] },
];
const isStill = (shape) => Boolean(shape.still || shape.calm);
function trailOf({ tip, tails }, side, place) {
if (side === BOTTOM) return Math.max(0, tails[place][1] - TAIL_REST[place]) * TRAIL.lower;
if (side === TOP) return tails[1][1] < TAIL_REST[1] ? (tip[1] - TIP_REST) * TRAIL.upper : 0;
return Math.max(0, side === RIGHT ? tip[0] : -tip[0]) * TRAIL.side;
}
function lengthOf(shape, pin) {
if (isStill(shape)) return PIN.rest;
const [side, place] = [Math.floor(pin / PLACES.length), pin % PLACES.length];
const step = STEP.size * Math.sin(shape.wave - (pin / PINS) * STEP.rounds * TURN);
return hold(PIN.rest + step + trailOf(shape, side, place), PIN.least, PIN.most);
}
function pointOf(side, along, out) {
const frame = FRAMES[side];
return [frame.along[0] * along + frame.out[0] * out, frame.along[1] * along + frame.out[1] * out];
}
function trace(ctx, shape) {
ctx.beginPath();
ctx.rect(-BODY, -BODY, BODY * 2, BODY * 2);
for (let pin = 0; pin < PINS; pin++) {
const [side, place] = [Math.floor(pin / PLACES.length), PLACES[pin % PLACES.length]];
const [left, top] = pointOf(side, place - HALF, BODY);
const [right, bottom] = pointOf(side, place + HALF, BODY + lengthOf(shape, pin));
ctx.rect(left, top, right - left, bottom - top);
}
}
function outline(shape) {
return Array.from({ length: PINS }, (_, pin) => {
const side = Math.floor(pin / PLACES.length);
return pointOf(side, PLACES[pin % PLACES.length], BODY + lengthOf(shape, pin));
});
}
function drawWires(ctx) {
ctx.beginPath();
for (const { from, to } of WIRES) {
ctx.moveTo(...from);
ctx.lineTo(...to);
}
ctx.stroke();
}
function drawMark(ctx, rim) {
ctx.beginPath();
ctx.arc(CORE.mark, CORE.mark, CORE.dot, 0, TURN);
ctx.fillStyle = rim;
ctx.fill();
}
function wear(ctx, shape, rim) {
ctx.save();
drawMark(ctx, rim);
ctx.strokeStyle = rim;
ctx.globalAlpha *= CORE.shade;
ctx.lineWidth = CORE.width;
ctx.strokeRect(-CORE.half, -CORE.half, CORE.half * 2, CORE.half * 2);
if (!shape.still) drawWires(ctx);
ctx.restore();
}
export const CHIP = { trace, outline, wear, face: { top: 0.18, size: 1.1, hole: false } };
