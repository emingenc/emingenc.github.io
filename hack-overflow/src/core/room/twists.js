import { areaOf, centerOf, holds } from '../geometry.js';
import { take } from './burst.js';
import { keepInside } from './foes.js';
import { UNMEASURED } from './rules.js';
const CUT_SEEN = 0.8;
export const PLAIN = {
ground: { roof: 0, beside: 0, below: 0, rows: 1 },
create: () => null,
step() {},
spotAt: () => null,
landing: () => ({ lines: [], patch: { lit: CUT_SEEN }, mark: null }),
opens: () => true,
links: (room, first, foe) => first.key !== undefined && foe.key === first.key,
slices: () => false,
fells: () => true,
slice: take,
advice: () => null,
};
const known = {};
export const useTwists = (table) => Object.assign(known, table);
export const hasTwist = (name) => Object.hasOwn(known, name ?? '');
export const twistOf = (name) => (hasTwist(name) ? known[name] : PLAIN);
const largest = (pockets) => pockets.reduce((most, pocket) => (areaOf(pocket.shape) > areaOf(most.shape) ? pocket : most));
export function release(room, foe, point) {
const pocket = room.pockets.find(({ shape }) => holds(shape, point)) ?? largest(room.pockets);
const [left, top] = holds(pocket.shape, point) ? point : centerOf(pocket.shape);
room.stock.splice(room.stock.indexOf(foe), 1);
room.foes.push(Object.assign(foe, { x: left, y: top, pocket, seen: 1, near: UNMEASURED }));
keepInside(room, foe);
room.events.push({ type: 'release', id: foe.id, x: foe.x, y: foe.y });
}
