import { areaOf, farPoint, rimOf, rimPosition } from './geometry.js';
import { settle } from './room/burst.js';
import { advanceDash } from './room/dash.js';
import { moveFoes } from './room/foes.js';
import { powerOf } from './room/powers.js';
import { RULES, UNMEASURED } from './room/rules.js';
import { moveSpiders } from './room/spiders.js';
import { PLAIN, twistOf } from './room/twists.js';
export { previewAim } from './room/aim.js';
export { startDash } from './room/dash.js';
export { RULES, foeIsOpen, isShielded, pressureOf, radiusOf, sizeOf, speedFactor } from './room/rules.js';
export { canCutAway } from './room/spiders.js';
export { aimPaths, closestPass } from './room/way.js';
const FIRST_LOOK = { lit: 1, dark: 2.5 };
function foeOf({ x: px, y: py, vx, vy, ...marks }, { id, pocket, ease, seen }) {
const length = Math.hypot(vx, vy) || 1;
const way = { dx: vx / length, dy: vy / length, speed: length * ease };
return { id, x: px, y: py, ...way, ...marks, seen, pocket, near: UNMEASURED };
}
function twinOf({ shape, start, twin }) {
if (!twin) return null;
const [px, py] = farPoint(shape, start);
return { x: px, y: py };
}
function castOf(spec, pocket) {
const seen = spec.dark ? FIRST_LOOK.dark : FIRST_LOOK.lit;
const all = spec.foes.map((foe, id) => foeOf(foe, { id, pocket, ease: spec.ease ?? 1, seen }));
return { foes: all.filter((foe) => !foe.late), stock: all.filter((foe) => foe.late) };
}
function plainRoom(spec) {
const { shape, start, band, spiders = [] } = spec;
const rim = rimOf(shape);
const pocket = { shape };
return {
spec, shape, rim, total: areaOf(shape), need: spec.need || RULES.need, hearts: spec.hearts || RULES.hearts,
time: 0, cuts: 0, heat: 1, over: null, dash: null, landed: 0, queued: null, fuse: 0, chain: 0, grace: 0,
pockets: [pocket],
claimed: [],
hero: { x: start[0], y: start[1] },
twin: twinOf(spec),
band: band ? { ...band, x: 0 } : null,
...castOf(spec, pocket), twist: twistOf(spec.twist), own: null, lit: 0,
power: powerOf(spec.power), charge: 0, taken: [],
spiders: spiders.map(({ at, speed }) => ({ at: rimPosition(rim, at), speed, away: 0, fleeing: 0, squashed: false })),
events: [],
};
}
export function createRoom(spec) {
const room = plainRoom(spec);
room.own = room.twist.create(room);
room.charge = room.power.sleeps(room) ? 0 : 1;
return room;
}
function burnFuse(room, seconds) {
if (room.fuse > 0) {
room.fuse -= seconds;
if (room.fuse > 0) return;
room.fuse = 0;
settle(room);
} else if (!room.dash) {
room.chain = 0;
}
}
function stepTwist(room, seconds) {
if (room.over) return;
room.twist.step(room, seconds);
if (!room.dash) settle(room);
}
function movePlay(room, seconds) {
room.heat = Math.min(RULES.heatMax, 1 + RULES.heat * room.time);
if (room.grace > 0) room.grace -= seconds;
burnFuse(room, seconds);
if (room.over) return;
if (room.band?.rate) room.band.x = Math.sin(room.time * room.band.rate) * room.band.reach;
moveFoes(room, seconds);
moveSpiders(room, seconds);
if (room.twist !== PLAIN) stepTwist(room, seconds);
}
function advance(room, seconds) {
room.time += seconds;
if (!room.over) movePlay(room, seconds);
if (room.over !== 'lost') advanceDash(room, seconds);
}
export function stepRoom(room, seconds) {
advance(room, seconds);
return room.events.splice(0);
}
