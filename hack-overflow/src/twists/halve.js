import { areaOf, edgesOf, halfOf } from '../core/geometry.js';
import { SLIVER, cutPockets } from '../core/room/cut.js';
import { SEEN_FADE } from '../core/room/foes.js';
import { livePockets, pressureIn } from '../core/room/rules.js';
import { PLAIN } from '../core/room/twists.js';
import { turnRuns } from './turn.js';
export const LONGEST_LIGHT = 2.6;
const DARK_EVEN = 0.25;
const EVEN_SPAN = 0.35;
const TINY = { ghosts: 0.5, boss: 1 };
const CORNERS = 3;
const sidesOf = (line) => ({ shape }) => [1, -1].map((sign) => areaOf(halfOf(shape, line, sign)));
const lightOf = (even) => Math.max(0, Math.min(1, (even - DARK_EVEN) / EVEN_SPAN));
export function evenOf(room, path) {
const parts = livePockets(room).map(sidesOf(path));
const sides = [0, 1].map((side) => parts.reduce((sum, part) => sum + part[side], 0));
const larger = Math.max(...sides);
const even = larger ? Math.min(...sides) / larger : 0;
const isCut = parts.some((part) => Math.min(...part) > SLIVER);
return { even, light: isCut ? lightOf(even) : 0 };
}
const tinyPart = (foes) => (foes.some((foe) => foe.boss) ? TINY.boss : TINY.ghosts);
const isTiny = (room, { shape, foes }) => pressureIn({ ...room, need: room.need * tinyPart(foes) }, shape, foes.length) >= 1;
function leavesTiny(room, paths) {
const before = livePockets(room);
const after = paths.reduce((pockets, path) => cutPockets(pockets, path).kept, before);
return after.some((pocket) => !before.includes(pocket) && isTiny(room, pocket));
}
function lightOfCut(room, paths) {
const found = evenOf(room, paths[0]);
return leavesTiny(room, paths) ? { ...found, light: 1 } : found;
}
function middleOf(shape) {
const sum = { area: 0, left: 0, top: 0 };
for (const [from, to] of edgesOf(shape)) {
const area = from[0] * to[1] - to[0] * from[1];
sum.area += area;
sum.left += ((from[0] + to[0]) / CORNERS) * area;
sum.top += ((from[1] + to[1]) / CORNERS) * area;
}
return [sum.left / sum.area, sum.top / sum.area];
}
export function lampOf(room) {
const sum = { area: 0, left: 0, top: 0 };
for (const { shape } of livePockets(room)) {
const area = areaOf(shape);
const [left, top] = middleOf(shape);
sum.area += area;
sum.left += left * area;
sum.top += top * area;
}
return sum.area ? [sum.left / sum.area, sum.top / sum.area] : null;
}
function landing(room, paths) {
if (!room.spec.dark) return PLAIN.landing(room, paths);
const found = lightOfCut(room, paths);
const lit = LONGEST_LIGHT * found.light * SEEN_FADE;
const own = { ...room.own, left: Math.max(room.own.left, lit) };
return { lines: [], patch: { lit, own }, mark: found.light > 0 ? found : null };
}
export const lightLeft = ({ own }) => own.left / SEEN_FADE;
export const isLit = ({ own }) => own.left > 0;
function step(room, seconds) {
if (!isLit(room)) return;
const left = Math.max(0, room.own.left - (turnRuns(room) ? 0 : seconds * SEEN_FADE));
room.own = { ...room.own, left };
for (const foe of room.foes) foe.seen = Math.max(foe.seen, left);
}
const opens = (room) => !room.spec.dark || isLit(room);
export const HALVE = {
...PLAIN,
name: 'halve',
instead: 'dark',
words: { title: 'HALVE THE DARK', line: 'CUT THROUGH THE LAMP FOR LIGHT' },
advice: (room) => (isLit(room) ? 'THE GHOSTS ARE LIT. SQUEEZE THEM.' : null),
ground: { ...PLAIN.ground, rows: 2 },
create: () => ({ left: 0 }),
step,
landing,
opens,
};
