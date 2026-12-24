import { rimPoint, segmentDistance } from '../../core/geometry.js';
import { COLOURS } from '../palette.js';
import { createFoe } from './foe/index.js';
import { createHero } from './hero/index.js';
import { createWall, placeOn } from './wall.js';
import { unitOf, wayTo } from './ways.js';
const SMALL = { half: 0.5, high: 0.45, body: 0.45, eye: 0.11, ahead: 0.18, apart: 0.16 };
function disc(ctx, [left, top], radius) {
ctx.beginPath();
ctx.arc(left, top, radius, 0, Math.PI * 2);
ctx.fill();
}
function drawSmall(ctx, stand, turn) {
ctx.fillStyle = COLOURS.red;
disc(ctx, placeOn(stand, [0, SMALL.high]), SMALL.body);
ctx.fillStyle = COLOURS.ink;
for (const side of [-1, 1]) {
disc(ctx, placeOn(stand, [turn * SMALL.ahead + side * SMALL.apart, SMALL.high]), SMALL.eye);
}
}
function createSmallSpider(room, spider) {
const wall = createWall(room.rim);
const standNow = () => (spider.away > 0 || room.over === 'won' ? null : wall.standAt(spider.at, SMALL.half));
return {
hear() {},
step() {},
pose() {
const stand = standNow();
return stand && { at: placeOn(stand, [0, SMALL.high]) };
},
draw({ ctx }) {
const stand = standNow();
if (stand) drawSmall(ctx, stand, spider.turn ?? 1);
},
};
}
let createSpiderBody = createSmallSpider;
export function useSpider(createBody) {
createSpiderBody = createBody;
}
function struckPath({ x, y, paths }) {
const gapOf = ({ from, head }) => segmentDistance([x, y], { from, to: head ?? from });
return paths && [...paths].sort((one, other) => gapOf(one) - gapOf(other))[0];
}
export function blowWay(room, event) {
const path = struckPath(event);
const body = room[event.who] ?? room.hero;
return path ? [-path.dir[0], -path.dir[1]] : wayTo([event.x, event.y], [body.x, body.y]);
}
function strikerOf(room, { x, y, by }) {
if (['boss', 'strike'].includes(by)) return room.foes.find((foe) => foe.boss);
const placeOf = by === 'foe' ? (foe) => [foe.x, foe.y] : (spider) => rimPoint(room.rim, spider.at);
const gapOf = (one) => Math.hypot(...wayTo([x, y], placeOf(one)));
return [...(by === 'foe' ? room.foes : room.spiders)].sort((one, other) => gapOf(one) - gapOf(other))[0];
}
const blowOf = (room, event) => ({
way: unitOf(blowWay(room, event), [0, 0]), who: struckPath(event)?.who ?? 'hero', striker: strikerOf(room, event),
});
function createBodies(room) {
return {
hero: createHero(room, 'hero'),
twin: room.twin ? createHero(room, 'twin') : null,
foes: new Map(room.foes.map((foe) => [foe, createFoe(room, foe)])),
spiders: new Map(room.spiders.map((spider) => [spider, createSpiderBody(room, spider)])),
blow: null,
};
}
function castOf(rooms, room) {
if (!rooms.has(room)) rooms.set(room, createBodies(room));
const bodies = rooms.get(room);
for (const foe of room.foes) if (!bodies.foes.has(foe)) bodies.foes.set(foe, createFoe(room, foe));
return bodies;
}
const allOf = ({ hero, twin, foes, spiders }) => [hero, twin, ...foes.values(), ...spiders.values()].filter(Boolean);
export function createActors() {
const rooms = new WeakMap();
const bodiesOf = (room) => castOf(rooms, room);
return {
bodiesOf,
hear(room, event) {
const bodies = bodiesOf(room);
if (event.type === 'hit') bodies.blow = blowOf(room, event);
for (const body of allOf(bodies)) body.hear(event);
},
step(room, seconds, sight) {
for (const body of allOf(bodiesOf(room))) body.step(seconds, sight);
},
};
}
