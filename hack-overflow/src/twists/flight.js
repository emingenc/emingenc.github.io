import { centerOf, distance, holds, rimOf, rimPoint, rimPosition } from '../core/geometry.js';
import { radiusOf } from '../core/room/rules.js';
import { gapTo, wallsOf } from '../core/walls.js';
const CALL = { pace: 1.5, parked: 0.15, turn: 4, near: 0.9, inward: 0.8 };
const ROOM_TO_PARK = 0.25;
const FIT = 0.85;
const TURN_OFF = 3.2;
const clamp = (value, most) => Math.max(-most, Math.min(most, value));
const between = ([left, top], [toX, toY], part) => [left + (toX - left) * part, top + (toY - top) * part];
function insideNear(shape, point) {
const rim = rimOf(shape);
const edge = rimPoint(rim, rimPosition(rim, point)).slice(0, 2);
const middle = centerOf(shape);
const length = distance(edge, middle);
return between(edge, middle, Math.min(CALL.inward, length) / (length || 1));
}
function placeOf(foe, point) {
const { shape } = foe.pocket;
const near = holds(shape, point) ? point : insideNear(shape, point);
const walls = wallsOf(shape);
const clear = Math.min(radiusOf(foe) + ROOM_TO_PARK, ...walls.map((wall) => wall.depth * FIT));
const inward = walls.map((wall) => {
const gap = gapTo(wall, near);
return gap < clear ? (clear - gap) / (wall.depth - gap) : 0;
});
return between(near, centerOf(shape), Math.max(...inward));
}
function paceTo(room, foe, gap) {
if (gap <= CALL.near) return CALL.parked;
const tight = (CALL.turn * gap) / (2 * room.heat * foe.speed);
return Math.max(CALL.parked, Math.min(CALL.pace, tight));
}
function turnTo(foe, [across, down], most) {
const now = Math.atan2(foe.dy, foe.dx);
const want = Math.atan2(down, across);
const angle = now + clamp(Math.atan2(Math.sin(want - now), Math.cos(want - now)), most);
Object.assign(foe, { dx: Math.cos(angle), dy: Math.sin(angle) });
}
export function callTo(room, foe, { point, seconds }) {
const [left, top] = placeOf(foe, point);
turnTo(foe, [left - foe.x, top - foe.y], CALL.turn * seconds);
foe.pace = paceTo(room, foe, distance([foe.x, foe.y], [left, top]));
}
export function keepOff(foe, point, { far, seconds }) {
const gap = distance([foe.x, foe.y], point);
if (gap > 0 && gap < far) turnTo(foe, [foe.x - point[0], foe.y - point[1]], TURN_OFF * seconds);
}
