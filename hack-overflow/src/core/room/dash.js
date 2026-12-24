import { centerOf, segmentDistance, sideOf } from '../geometry.js';
import { dashPaths } from './aside.js';
import { settle, take } from './burst.js';
import { claim, cutPockets } from './cut.js';
import { keepInside } from './foes.js';
import { hurt } from './hurt.js';
import { isPassed, landingOf, openLine } from './powers.js';
import { RULES, UNMEASURED, livePockets, radiusOf, waitingPockets } from './rules.js';
import { squashSpiders } from './spiders.js';
const STRUCK_SEEN = 1.4;
export function startDash(room, target) {
if (room.over) return false;
if (room.dash) {
room.queued = target;
return false;
}
const paths = dashPaths(room, target);
if (!paths) return false;
const places = new Map(room.foes.map((foe) => [foe.id, { x: foe.x, y: foe.y }]));
room.dash = { paths, time: 0, sliced: [], places };
for (const foe of room.foes) foe.near = UNMEASURED;
room.events.push({ type: 'dash', paths });
return true;
}
const pointOn = (path, done) => [path.from[0] + path.dir[0] * done, path.from[1] + path.dir[1] * done];
function goesThrough(room, path, foe) {
const { sliced } = room.dash;
if (sliced.includes(foe)) return true;
if (!isPassed(room, foe)) return false;
const isRule = room.twist.slices(room, foe);
if (!isRule) openLine(room, foe);
sliced.push(foe);
room.events.push({ type: 'slice', id: foe.id, x: foe.x, y: foe.y, dir: path.dir });
(isRule ? room.twist.slice : take)(room, foe);
return true;
}
function flyPath(room, path) {
const from = pointOn(path, path.done);
path.done = Math.min(path.length, room.dash.time * RULES.dash);
path.head = pointOn(path, path.done);
for (const foe of [...room.foes]) {
const gap = segmentDistance([foe.x, foe.y], { from, to: path.head });
foe.near = Math.min(foe.near, gap);
if (gap < radiusOf(foe) && !goesThrough(room, path, foe)) return foe;
}
return null;
}
function slideAway(path, shape) {
const sign = sideOf(path, centerOf(shape)) > 0 ? 1 : -1;
return [-path.dir[1] * sign, path.dir[0] * sign];
}
function moveIn({ pocket = null, shape, foes }) {
const home = pocket ?? { shape };
for (const foe of foes) foe.pocket = home;
return home;
}
function cutAlong(room, path) {
const { kept, freed } = cutPockets(livePockets(room), path);
room.pockets = [...waitingPockets(room), ...kept].map(moveIn);
return freed.map((shape) => claim(room, { shape, slide: slideAway(path, shape), burst: false }));
}
function touchDown(room, paths) {
room.dash = null;
const { lines, patch, mark, power } = landingOf(room, paths);
Object.assign(room, patch);
if (power) room.events.push(power);
for (const path of paths) Object.assign(room[path.who], { x: path.to[0], y: path.to[1] });
for (const foe of room.foes) foe.seen = Math.max(foe.seen, room.lit);
room.lit = 0;
return { lines: [...paths, ...lines], mark, power };
}
const closeTo = (room) => room.foes.filter((foe) => (
foe.near < radiusOf(foe) + RULES.near && !room.dash.sliced.includes(foe) && !room.twist.slices(room, foe)));
function land(room) {
const { paths, sliced, places } = room.dash;
const passed = closeTo(room);
const before = room.pockets;
const { lines, mark, power } = touchDown(room, paths);
room.landed = room.time;
room.cuts += 1;
const parts = lines.flatMap((line) => cutAlong(room, line));
squashSpiders(room, parts);
const gain = parts.reduce((sum, part) => sum + part.share, 0);
const smaller = room.pockets.filter((pocket) => !before.includes(pocket));
const answered = Boolean(mark ?? power) || sliced.length > 0;
room.events.push({ type: 'cut', paths, gain, parts, smaller, near: passed.map((foe) => [foe.x, foe.y]), mark, answered });
for (const foe of room.foes) keepInside(room, foe);
room.chain = 0;
settle(room, places);
}
export function advanceDash(room, seconds) {
if (!room.dash) return;
room.dash.time += seconds;
let landed = true;
for (const path of room.dash.paths) {
const struck = flyPath(room, path);
if (struck) {
struck.seen = STRUCK_SEEN;
hurt(room, { x: struck.x, y: struck.y, by: struck.boss ? 'boss' : 'foe', who: path.who });
return;
}
if (path.done < path.length) landed = false;
}
if (!landed) return;
land(room);
const next = room.queued;
if (next && !room.over) {
room.queued = null;
startDash(room, next);
}
}
