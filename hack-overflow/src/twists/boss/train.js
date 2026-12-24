import { take } from '../../core/room/burst.js';
import { radiusOf, speedFactor } from '../../core/room/rules.js';
import { closestPass } from '../../core/room/way.js';
import { setFree } from '../pace.js';
import { WINDOW, inWindow, windowOf } from '../window.js';
import { bossIn, bossOf, laneOf } from './boss.js';
const CARS = 3;
const RUN = { seconds: 0.9, speed: 6.5 };
export const trainOf = ({ own: { cars, shaken } }) => ({ cars, shaken });
const sideOf = (from, to) => (to < from ? -1 : 1);
const isLast = ({ own }) => own.cars === 1;
const canBeCut = (room, boss) => !room.own.shaken && inWindow(room, boss);
const withoutCar = ({ own }) => ({ cars: own.cars - 1, shaken: RUN.seconds });
function slice(room, foe) {
if (!foe.boss || isLast(room)) {
take(room, foe);
return;
}
room.own = { ...room.own, ...withoutCar(room) };
room.events.push({ type: 'car', x: foe.x, y: foe.y, left: room.own.cars });
}
function landing(room, paths) {
const plain = WINDOW.landing(room, paths);
const boss = bossIn(room);
const isCut = boss && !isLast(room) && TRAIN.slices(room, boss)
&& paths.some((path) => closestPass(room, path, boss) < radiusOf(boss));
return isCut ? { ...plain, patch: { ...plain.patch, own: { ...plain.patch.own, ...withoutCar(room) } } } : plain;
}
function run(room, boss) {
const way = sideOf(windowOf(room).to, boss.x);
const factor = speedFactor(room, { ...boss, pace: 1 }) * boss.speed * room.heat;
if (Math.abs(boss.dx) < 1) boss.dx = way;
Object.assign(boss, { dy: 0, pace: RUN.speed / factor });
}
function step(room, seconds) {
const boss = bossIn(room);
if (!boss || !room.own.shaken) return;
const shaken = Math.max(0, room.own.shaken - seconds);
room.own = { ...room.own, shaken };
if (shaken) run(room, boss);
else setFree(room, boss);
}
export const TRAIN = bossOf(WINDOW, {
name: 'train',
words: { title: 'THE NIGHT TRAIN', line: 'CUT IT IN YOUR WINDOW, CAR BY CAR' },
advice: (room) => (isLast(room) ? 'ONE CAR LEFT. CUT IT AGAIN.' : null),
state: ({ spec }) => ({ cars: spec.plan?.cars ?? CARS, shaken: 0 }),
opens: (room, boss) => isLast(room) && canBeCut(room, boss),
slices: (room, foe) => (foe.boss ? canBeCut(room, foe) : WINDOW.slices(room, foe)),
fells: (room, foe) => !foe.boss || isLast(room),
slice,
landing,
isDriven: ({ own }) => own.shaken > 0,
step,
partsOf: (room) => laneOf(room, [sideOf(bossIn(room)?.x ?? 0, room.hero.x), 0]),
});
