import { distance, rimOf, rimPoint, rimPosition, segmentDistance } from '../core/geometry.js';
import { PLAIN } from '../core/room/twists.js';
import { wallsOf } from '../core/walls.js';
import { callTo } from './flight.js';
import { setFree } from './pace.js';
import { pressedOn } from './spots.js';
const DRAWER = { width: 3.2, margin: 0.4, least: 1.8, mouth: 1.8 };
const ON_DRAWER = 0.05;
const FACE = 1.7;
const ROUNDING = 1e-9;
const sameOnRim = (length, one, other) => {
const gap = Math.abs(one - other) % length;
return Math.min(gap, length - gap);
};
function wallsAlong(rim) {
const { shape, marks } = rim;
const all = wallsOf(shape).map(({ from, normal }) => {
const i = shape.indexOf(from);
const to = shape[(i + 1) % shape.length];
const length = distance(from, to);
return { from, to, normal, length, start: marks[i], width: Math.min(DRAWER.width, length - DRAWER.margin) };
});
const long = all.filter((wall) => wall.length >= DRAWER.least);
return long.length ? long : all;
}
function spotsOn(wall, placed, wanted) {
const [least, most] = [wall.width / 2, wall.length - wall.width / 2];
const blocked = placed.filter((drawer) => drawer.wall === wall)
.map((drawer) => ({ at: drawer.at, reach: (drawer.wall.width + wall.width) / 2 }));
const edges = blocked.flatMap(({ at, reach }) => [at - reach, at + reach]);
return [least, most, wanted - wall.start, ...edges]
.filter((at) => at >= least && at <= most && blocked.every((other) => Math.abs(at - other.at) >= other.reach - ROUNDING))
.map((at) => ({ wall, at }));
}
function nearestSpot({ rim, walls, placed }, wanted) {
const spots = walls.flatMap((wall) => spotsOn(wall, placed, wanted));
const off = ({ wall, at }) => sameOnRim(rim.length, wall.start + at, wanted);
return spots.reduce((best, spot) => (off(spot) < off(best) ? spot : best));
}
function drawerOn(rim, key, { wall, at }) {
const point = (offset) => rimPoint(rim, wall.start + offset).slice(0, 2);
const middle = point(at);
const mouth = [middle[0] + wall.normal[0] * DRAWER.mouth, middle[1] + wall.normal[1] * DRAWER.mouth];
const ends = { from: point(at - wall.width / 2), to: point(at + wall.width / 2) };
return { key, ...ends, middle, normal: wall.normal, mouth, wall, at };
}
function create({ shape, spec }) {
const rim = rimOf(shape);
const ground = { rim, walls: wallsAlong(rim), placed: [] };
const keys = [...new Set(spec.foes.map((foe) => foe.key).filter((key) => key !== undefined))].sort((one, other) => one - other);
const start = rimPosition(rim, spec.start);
keys.forEach((key, i) => {
const wanted = (start + ((i + 1) / (keys.length + 1)) * rim.length) % rim.length;
ground.placed.push(drawerOn(rim, key, nearestSpot(ground, wanted)));
});
return { drawers: ground.placed, called: null };
}
const livingOf = (room, key) => room.foes.filter((foe) => foe.key === key).length;
const drawerAt = ({ own }, place) => own.drawers.find((drawer) => segmentDistance(place, drawer) <= ON_DRAWER);
function landing(room, paths) {
const found = drawerAt(room, paths[0].to);
if (!found || found.key === room.own.called || !livingOf(room, found.key)) return PLAIN.landing();
const plain = PLAIN.landing();
return { ...plain, patch: { ...plain.patch, own: { ...room.own, called: found.key } }, mark: { call: found.key } };
}
function step(room, seconds) {
const called = room.own.drawers.find((drawer) => drawer.key === room.own.called);
for (const foe of room.foes) {
if (called && foe.key === called.key) callTo(room, foe, { point: called.mouth, seconds });
else setFree(room, foe);
}
}
export const drawersOf = (room) => room.own.drawers.map(({ key, from, to, middle, normal, mouth }) => (
{ key, from, to, middle, normal, mouth, called: key === room.own.called, left: livingOf(room, key) }
));
const links = (room, first, foe) => foe.key === room.own.called && PLAIN.links(room, first, foe);
export const DRAWERS = {
...PLAIN,
name: 'drawers',
instead: 'link',
words: { title: 'DRAWERS', line: 'LAND ON A SIGN TO CALL ITS GHOSTS' },
advice: (room) => (livingOf(room, room.own.called) ? 'THEY BURST AS ONE. SQUEEZE THEM.' : null),
goal: 'CALL A COLOUR, FILL ITS RING',
ground: { ...PLAIN.ground, beside: FACE, below: FACE, rows: 2 },
create,
step,
spotAt: pressedOn(drawerAt, FACE),
landing,
links,
};
