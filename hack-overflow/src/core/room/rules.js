import { areaOf } from '../geometry.js';
export const RULES = {
radius: 0.46, dash: 60, need: 0.13, more: 0.22, last: 1.6, near: 0.45, heat: 0.018, heatMax: 1.6,
hearts: 3, chain: 0.12, spiderReach: 0.6, grace: 0.9, flee: 15, back: 7, rest: 4,
};
export const UNMEASURED = 9;
const BAND_SLOW = 0.14;
const BAND_FAST = 1.2;
export const radiusOf = (foe) => foe.radius ?? RULES.radius;
export const sizeOf = (foe) => radiusOf(foe) / RULES.radius;
export function foeIsOpen(room, foe) {
return (foe.order === undefined || !room.foes.some((other) => other.order < foe.order)) && room.twist.opens(room, foe);
}
export const isShielded = (room, foe) => !foeIsOpen(room, foe) && !room.twist.slices(room, foe);
export function speedFactor(room, foe) {
const pace = foe.pace ?? 1;
if (!room.band) return pace;
return pace * (Math.abs(foe.x - room.band.x) < room.band.width / 2 ? BAND_SLOW : BAND_FAST);
}
export const foesIn = (foes, pocket) => foes.filter((foe) => foe.pocket === pocket);
const pocketsOf = (room) => room.pockets
.map((pocket) => ({ pocket, shape: pocket.shape, foes: foesIn(room.foes, pocket) }));
export const livePockets = (room) => pocketsOf(room).filter(({ foes }) => foes.length);
export const waitingPockets = (room) => pocketsOf(room).filter(({ foes }) => !foes.length);
export function pressureIn(room, shape, count) {
const share = areaOf(shape) / room.total;
const alone = room.foes.length + room.stock.length === 1 && !room.foes[0]?.boss ? RULES.last : 1;
const full = room.need * alone * (1 + RULES.more * (count - 1));
return share <= full ? 1 : 1 - Math.log(share / full) / Math.log(1 / full);
}
export function pressureOf(room, foe) {
return pressureIn(room, foe.pocket.shape, foesIn(room.foes, foe.pocket).length);
}
