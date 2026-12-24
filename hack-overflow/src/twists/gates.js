import { edgesOf, reach } from '../core/geometry.js';
import { radiusOf } from '../core/room/rules.js';
import { PLAIN } from '../core/room/twists.js';
import { setFree } from './pace.js';
import { sidesOf } from './sides.js';
import { pressedOn } from './spots.js';
const HANDLE = 1.8;
const TAB = 1.2;
const GAP = 0.25;
const LEAST_MOVE = 0.3;
const HOLD = { seconds: 4, pace: 0.08 };
const PAST = 1;
const LEVEL = 1e-6;
const INWARD = { left: 1, right: -1 };
const spanOf = (values) => [Math.min(...values), Math.max(...values)];
const heightOf = ({ shape }) => spanOf(shape.map(([, down]) => down));
const clamp01 = (value) => Math.max(0, Math.min(1, value));
function gripOf(room) {
const [top, bottom] = heightOf(room);
const middle = (top + bottom) / 2;
return [middle - HANDLE, middle + HANDLE];
}
function sideAt({ shape }, [across, down]) {
const [left, right] = [-1, 1].map((way) => reach(shape, [across, down], [way, 0]));
return left < right ? 'left' : 'right';
}
function pieceOf([from, to], [top, bottom]) {
const fall = to[1] - from[1];
if (Math.abs(fall) < LEVEL) return null;
const [start, end] = spanOf([(top - from[1]) / fall, (bottom - from[1]) / fall].map(clamp01));
return end - start < LEVEL ? null : [start, end].map((part) => [from[0] + (to[0] - from[0]) * part, from[1] + fall * part]);
}
export const gatesOf = ({ own: { left, right } }) => ({ left, right });
export const heldOf = ({ foes, own }) => own.held
.map(({ id, seconds, gate }) => ({ foe: foes.find((foe) => foe.id === id), part: seconds / HOLD.seconds, gate }))
.filter(({ foe }) => foe);
export function gateAt(room, point) {
const [top, bottom] = gripOf(room);
const onHandle = point[1] >= top - LEVEL && point[1] <= bottom + LEVEL;
return onHandle ? sideAt(room, point) : null;
}
export function handleOf(room, side) {
const grip = gripOf(room);
const pieces = edgesOf(room.shape).map((edge) => pieceOf(edge, grip)).filter(Boolean);
return pieces.filter(([from, to]) => sideAt(room, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]) === side);
}
function moveOf(room, side) {
const gapTo = (foe) => INWARD[side] * (foe.x - room.own[side]) - radiusOf(foe) - GAP;
const caught = room.foes.reduce((best, foe) => (best && gapTo(best) <= gapTo(foe) ? best : foe), null);
return { move: caught ? gapTo(caught) : 0, caught };
}
export function nextGate(room, side) {
const { move } = moveOf(room, side);
return move < LEAST_MOVE ? null : room.own[side] + INWARD[side] * move;
}
function gateLine(room, at) {
const [top, bottom] = heightOf(room);
return { from: [at, top - PAST], to: [at, bottom + PAST], dir: [0, 1] };
}
function heldAfter(room, gate) {
const { caught } = moveOf(room, gate);
const others = room.own.held.filter((one) => one.id !== caught.id && one.gate !== gate);
return [...others, { id: caught.id, seconds: HOLD.seconds, gate }];
}
function landing(room, [{ to: point }]) {
const gate = gateAt(room, point);
const to = gate && nextGate(room, gate);
if (to === null) return PLAIN.landing();
return {
lines: [gateLine(room, to)],
patch: { ...PLAIN.landing().patch, own: { ...room.own, [gate]: to, held: heldAfter(room, gate) } },
mark: { gate, from: room.own[gate], to },
};
}
function step(room, seconds) {
if (!room.own.held.length) return;
const held = room.own.held.map((one) => ({ ...one, seconds: one.seconds - seconds })).filter((one) => one.seconds > 0);
room.own = { ...room.own, held };
for (const foe of room.foes) {
if (held.some(({ id }) => id === foe.id)) foe.pace = HOLD.pace;
else setFree(room, foe);
}
}
function create(room) {
const [left, right] = sidesOf(room);
return { left, right, held: [] };
}
export const GATES = {
...PLAIN,
name: 'gates',
words: { title: 'GATES', line: 'LAND ON A HANDLE TO SHUT ITS GATE' },
advice: (room) => (heldOf(room).length ? 'THE GATE HOLDS A GHOST. SQUEEZE IT.' : null),
ground: { ...PLAIN.ground, beside: TAB, rows: 2 },
create,
step,
spotAt: pressedOn(gateAt, TAB),
landing,
};
