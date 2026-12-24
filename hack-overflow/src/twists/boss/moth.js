import { centerOf, holds } from '../../core/geometry.js';
import { callTo, keepOff } from '../flight.js';
import { HALVE, isLit, lampOf } from '../halve.js';
import { setFree } from '../pace.js';
import { beyondOf } from '../strike.js';
import { bossIn, bossOf, heroAt } from './boss.js';
export const KEEPS_AWAY = 3;
const STARTS = [{ beside: 3.6, before: 0.8 }, { beside: 3, before: 0 }, { beside: 2.2, before: 0 }, { beside: 1.4, before: 0 }];
const RUSH = 1.6;
const unitOf = ([across, down]) => {
const far = Math.hypot(across, down) || 1;
return [across / far, down / far];
};
function startsOf(room, boss, lamp) {
const [across, down] = unitOf([lamp[0] - room.hero.x, lamp[1] - room.hero.y]);
const own = Math.sign((boss.x - lamp[0]) * -down + (boss.y - lamp[1]) * across) || -1;
return STARTS.flatMap(({ beside, before }) => [own, -own].map((side) => (
[lamp[0] - across * before - down * beside * side, lamp[1] - down * before + across * beside * side])));
}
function startAway(room) {
const boss = bossIn(room);
const lamp = boss && room.spec.dark ? lampOf(room) : null;
if (!lamp) return;
const place = startsOf(room, boss, lamp).find((point) => holds(room.shape, point));
if (!place) return;
const [dx, dy] = unitOf([place[0] - lamp[0], place[1] - lamp[1]]);
Object.assign(boss, { x: place[0], y: place[1], dx, dy });
}
function step(room, seconds) {
const boss = bossIn(room);
if (!boss) return;
const lamp = lampOf(room);
if (isLit(room)) {
callTo(room, boss, { point: lamp, seconds });
boss.pace *= RUSH;
return;
}
setFree(room, boss);
if (room.spec.dark) keepOff(boss, lamp, { far: KEEPS_AWAY, seconds });
}
function partsOf(room) {
const at = centerOf(room.shape);
const [across, down] = heroAt(room).map((place, axis) => place - at[axis]);
const way = Math.abs(across) > Math.abs(down) ? [Math.sign(across), 0] : [0, Math.sign(down) || 1];
return [{ shape: beyondOf(room, { at, into: way }), way }];
}
function state(room) {
startAway(room);
return {};
}
export const MOTH = bossOf(HALVE, {
name: 'moth',
words: { title: 'THE MOTH', line: 'LIGHT THE LAMP. IT FLIES IN.' },
state,
isDriven: isLit,
step,
partsOf,
});
