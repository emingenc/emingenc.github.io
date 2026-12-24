import { centerOf, reach } from '../geometry.js';
import { RULES, speedFactor } from './rules.js';
const NO_AIM = 1e-6;
const OFF_WALL = 0.001;
const KEPT_WAY = 0.55;
const TO_MIDDLE = 0.45;
export const SHORT_DASH = 0.7;
function unit(dx, dy) {
const length = Math.hypot(dx, dy);
return [dx / length, dy / length];
}
const spanFrom = (shape, body, dir) => reach(shape, [body.x + dir[0] * OFF_WALL, body.y + dir[1] * OFF_WALL], dir);
function toMiddle(shape, body) {
const center = centerOf(shape);
return unit(center[0] - body.x, center[1] - body.y);
}
function bentToMiddle(shape, body, way) {
const middle = toMiddle(shape, body);
return unit(way[0] * KEPT_WAY + middle[0] * TO_MIDDLE, way[1] * KEPT_WAY + middle[1] * TO_MIDDLE);
}
function pathFrom(shape, { who, body, ways }) {
const tries = ways.map((dir) => ({ dir, length: spanFrom(shape, body, dir) }));
const { dir, length } = tries.find((found) => found.length >= SHORT_DASH) ?? tries.at(-1);
const to = [body.x + dir[0] * length, body.y + dir[1] * length];
return { who, from: [body.x, body.y], to, dir, length, done: 0 };
}
function twinPath({ shape, twin }, way) {
const back = [-way[0], -way[1]];
return pathFrom(shape, { who: 'twin', body: twin, ways: [back, bentToMiddle(shape, twin, back), toMiddle(shape, twin)] });
}
export function aimPaths(room, target) {
const { shape, hero } = room;
const spot = room.twist.spotAt(room, target);
const [toX, toY] = spot ?? target;
const length = Math.hypot(toX - hero.x, toY - hero.y);
if (length < NO_AIM) return null;
const way = unit(toX - hero.x, toY - hero.y);
const first = spot
? { who: 'hero', from: [hero.x, hero.y], to: spot, dir: way, length, done: 0 }
: pathFrom(shape, { who: 'hero', body: hero, ways: [way, bentToMiddle(shape, hero, way)] });
return room.twin ? [first, twinPath(room, first.dir)] : [first];
}
export function closestPass(room, path, foe) {
if (path.done >= path.length) return Infinity;
const speed = speedFactor(room, foe) * room.heat * foe.speed;
const wx = path.dir[0] * RULES.dash - foe.dx * speed;
const wy = path.dir[1] * RULES.dash - foe.dy * speed;
const [rx, ry] = [path.from[0] - foe.x, path.from[1] - foe.y];
const closest = -(rx * wx + ry * wy) / (wx * wx + wy * wy);
const time = Math.max(0, Math.min(path.length / RULES.dash, closest));
return Math.hypot(rx + wx * time, ry + wy * time);
}
export function drifted(room, foe, seconds) {
const travel = speedFactor(room, foe) * room.heat * foe.speed * seconds;
return { ...foe, x: foe.x + foe.dx * travel, y: foe.y + foe.dy * travel };
}
