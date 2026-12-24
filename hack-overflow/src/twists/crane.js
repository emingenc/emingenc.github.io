import { centerOf, distance, holds } from '../core/geometry.js';
import { radiusOf } from '../core/room/rules.js';
import { PLAIN, release } from '../core/room/twists.js';
import { numberLists } from './numbers.js';
import { turnRuns } from './turn.js';
const FALL = 0.55;
const JUMPS_OUT = 1.3;
const ROOF = 2.3;
const PLACES = Object.freeze(numberLists('1.5 0, 1.5 1.2, 1.5 -1.2, 2.5 0, 3.5 0, 2.5 1.3, 2.5 -1.3, 4.5 0, 3.5 1.3, 3.5 -1.3'));
const BESIDE = 3;
const CLEAR = 0.7;
const waitingOf = (room) => room.stock.slice(room.own.falling ? 1 : 0);
function placeAt(room, point, [away, aside]) {
const middle = centerOf(room.shape);
const far = distance(point, middle);
const [across, down] = [(middle[0] - point[0]) / far, (middle[1] - point[1]) / far];
return [point[0] + across * away - down * aside, point[1] + down * away + across * aside];
}
const isOpenGround = ({ pockets }, at) => pockets.some(({ shape }) => holds(shape, at));
const isFree = (room, at) => isOpenGround(room, at) && room.foes.every((foe) => distance([foe.x, foe.y], at) > radiusOf(foe) + CLEAR);
function placeOf(room, point) {
const places = PLACES.map((place) => placeAt(room, point, place));
const beside = places.slice(0, BESIDE).find((at) => isOpenGround(room, at));
if (!beside) return places[0];
return places.find((at) => isFree(room, at)) ?? beside;
}
export function craneOf(room) {
const { falling, drops: [landing] } = room.own;
return { waiting: waitingOf(room), falling, due: landing && !falling ? placeOf(room, landing) : null };
}
export function dropOf({ mark, after, left, bursts }) {
if (!mark) return null;
const room = { ...after, pockets: left, foes: after.foes.filter((foe) => !bursts.includes(foe)) };
const at = placeOf(room, mark.point);
return { at, breaks: !isOpenGround(room, at) };
}
function landing(room, [{ to: point }]) {
const { own } = room;
const found = waitingOf(room)[own.drops.length];
const plain = PLAIN.landing();
if (!found) return plain;
return { ...plain, patch: { ...plain.patch, own: { ...own, drops: [...own.drops, point] } }, mark: { drop: found.id, point } };
}
function lower(room, at) {
const [{ id }] = room.stock;
room.own = { ...room.own, drops: room.own.drops.slice(1), falling: { id, at, left: FALL } };
room.events.push({ type: 'lower', id, x: at[0], y: at[1], seconds: FALL });
}
function land(room, [left, top]) {
const [foe] = room.stock;
if (room.pockets.some(({ shape }) => holds(shape, [left, top]))) {
release(room, Object.assign(foe, { speed: foe.speed * JUMPS_OUT }), [left, top]);
return;
}
room.stock.splice(0, 1);
room.events.push({ type: 'break', id: foe.id, x: left, y: top });
}
function fall(room, seconds) {
const { falling } = room.own;
const left = Math.max(0, falling.left - seconds);
const waits = left > 0 || turnRuns(room);
room.own = { ...room.own, falling: waits ? { ...falling, left } : null };
if (!waits) land(room, falling.at);
}
function step(room, seconds) {
if (room.own.falling) {
fall(room, seconds);
return;
}
if (turnRuns(room) || !room.stock.length) return;
const [point] = room.own.drops;
if (point) lower(room, placeOf(room, point));
else if (!room.foes.length) lower(room, centerOf(room.pockets[0].shape));
}
function advice(room) {
if (!room.stock.length) return 'NOW BURST THEM, LOWEST FIRST';
return room.claimed.length ? 'LAND ON WON GROUND: CRATE BREAKS' : null;
}
export const CRANE = {
...PLAIN,
name: 'crane',
words: { title: 'THE CRANE', line: 'IT DROPS A GHOST WHERE YOU LAND' },
advice,
ground: { ...PLAIN.ground, roof: ROOF, rows: 2 },
create: () => ({ drops: [], falling: null }),
step,
landing,
};
