import { distance, segmentDistance } from '../geometry.js';
import { isPassed } from './powers.js';
import { radiusOf, sizeOf } from './rules.js';
import { SHORT_DASH, aimPaths, closestPass, drifted } from './way.js';
const HIT_SLACK = 0.06;
const SEEN_ENOUGH = 0.15;
const AT_FOE = 0.74;
const LOOK = { late: 0.3, steps: 2, pause: 0.4, clear: 0.3 };
const ASIDE = { step: 2, most: 4 };
const HALF_TURN = 180;
const LOOKS = Array.from({ length: LOOK.steps + 1 }, (_, i) => (i / LOOK.steps) * LOOK.late);
const SIDESTEPS = Array.from({ length: ASIDE.most }, (_, i) => (i + 1) * ASIDE.step * (Math.PI / HALF_TURN))
.flatMap((angle) => [angle, -angle]);
export const isSeen = (room, foe) => !room.spec.dark || foe.seen > SEEN_ENOUGH;
const seenFoes = (room) => room.foes.filter((foe) => isSeen(room, foe) && !isPassed(room, foe));
export const foesTouched = (room, paths) => seenFoes(room)
.filter((foe) => paths.some((path) => closestPass(room, path, foe) < radiusOf(foe) + HIT_SLACK));
function longPaths(room, target) {
const paths = aimPaths(room, target);
return paths && paths[0].length >= SHORT_DASH ? paths : null;
}
function turned({ x: heroX, y: heroY }, target, angle) {
const [dx, dy] = [target[0] - heroX, target[1] - heroY];
const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
return [heroX + dx * cos - dy * sin, heroY + dx * sin + dy * cos];
}
const pointsAtFoe = (room, target) => seenFoes(room).some((foe) => distance([foe.x, foe.y], target) < AT_FOE * sizeOf(foe));
function wasClear(room, paths) {
const passes = (ago) => (foe) => {
const { x: footX, y: footY } = drifted(room, foe, -ago);
return paths.every((path) => segmentDistance([footX, footY], path) >= LOOK.clear * sizeOf(foe));
};
return LOOKS.some((ago) => seenFoes(room).every(passes(ago)));
}
export function dashPaths(room, target) {
const straight = longPaths(room, target);
if (!straight || !foesTouched(room, straight).length || pointsAtFoe(room, target)) return straight;
if (room.time - room.landed < LOOK.pause || !wasClear(room, straight)) return straight;
const tries = SIDESTEPS.map((angle) => longPaths(room, turned(room.hero, target, angle)));
return tries.find((paths) => paths && !foesTouched(room, paths).length) ?? straight;
}
