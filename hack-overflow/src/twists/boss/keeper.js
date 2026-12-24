import { keyOfLetter } from '../../core/levels.js';
import { release } from '../../core/room/twists.js';
import { gapTo, wallsOf } from '../../core/walls.js';
import { DRAWERS, drawersOf } from '../drawers.js';
import { turnRuns } from '../turn.js';
import { bossOf, heroAt, laneOf } from './boss.js';
const GROUPS = 2;
const ASIDE = 0.6;
const signsOf = ({ spec }) => [...(spec.plan?.signs ?? 'a')].map(keyOfLetter);
export const signOf = (room) => signsOf(room).find((key) => [...room.foes, ...room.stock].some((foe) => foe.key === key)) ?? null;
function step(room) {
const [next] = room.stock;
const out = new Set(room.foes.filter((foe) => !foe.boss).map((foe) => foe.key));
if (!next || turnRuns(room) || out.size >= GROUPS) return;
const { mouth, normal } = drawersOf(room).find(({ key }) => key === next.key);
room.stock.filter(({ key }) => key === next.key).forEach((foe, i) => {
const aside = (i % 2 ? 1 : -1) * ASIDE;
release(room, foe, [mouth[0] - normal[1] * aside, mouth[1] + normal[0] * aside]);
});
}
function partsOf(room) {
const gaps = wallsOf(room.shape).map((wall) => ({ wall, gap: Math.abs(gapTo(wall, heroAt(room))) }));
const { wall } = gaps.reduce((best, one) => (one.gap < best.gap ? one : best));
return laneOf(room, wall.normal);
}
const isWanted = (room, { key }) => key === room.own.called && key === signOf(room);
const HELD = { ...DRAWERS, opens: (room, foe) => foe.boss || isWanted(room, foe) };
const isCalled = (room) => signOf(room) !== null && room.own.called === signOf(room);
export const KEEPER = bossOf(HELD, {
name: 'keeper',
words: { title: 'THE KEEPER', line: 'LAND ON THE SIGN THAT IT WEARS' },
advice: (room) => (isCalled(room) ? 'NOW SQUEEZE THE GHOSTS YOU CALLED' : null),
opens: (room) => signOf(room) === null,
step,
partsOf,
});
