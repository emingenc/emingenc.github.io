import { claim } from './cut.js';
import { spend } from './powers.js';
import { RULES, foeIsOpen, pressureOf } from './rules.js';
const isTaken = (room, foe) => room.taken.includes(foe.id);
function nextToBurst(room) {
return room.foes.find((foe) => foe.doomed || isTaken(room, foe))
?? room.foes.find((foe) => foeIsOpen(room, foe) && pressureOf(room, foe) >= 1);
}
const isLinked = (room, first, foe) => first.boss || room.twist.links(room, first, foe);
const sharesPocket = (room, first, foe) => (
foe.pocket === first.pocket && !isTaken(room, first) && foe.order === undefined && foeIsOpen(room, foe));
function doom(room, first, falls) {
if (first.boss) room.stock = [];
for (const foe of room.foes) if (foe !== first && falls(room, first, foe)) foe.doomed = true;
}
function pairUp(room, first, places) {
const partners = room.charge > 0 && !first.boss ? room.power.partners(room, first, places) : [];
if (!partners.length) return;
const falls = (foe) => partners.some((partner) => foe === partner || isLinked(room, partner, foe));
const foes = room.foes.filter(falls).map(({ id }) => id);
room.taken = [...room.taken, ...foes];
spend(room, { x: first.x, y: first.y, foes });
}
const claimBurst = (room, shape) => claim(room, { shape, slide: [0, 0], burst: true }).share;
function freeIfEmpty(room, pocket) {
if (room.foes.some((foe) => foe.pocket === pocket) || (!room.foes.length && room.stock.length)) return 0;
room.pockets.splice(room.pockets.indexOf(pocket), 1);
return claimBurst(room, pocket.shape);
}
function burst(room, foe) {
room.foes.splice(room.foes.indexOf(foe), 1);
room.chain += 1;
const gain = freeIfEmpty(room, foe.pocket);
room.events.push({ type: 'burst', x: foe.x, y: foe.y, chain: room.chain, gain, key: foe.key, boss: foe.boss });
}
export function take(room, foe) {
doom(room, foe, isLinked);
burst(room, foe);
room.events.at(-1).sliced = true;
}
export const linkedTo = (room, sliced) => room.foes.filter((foe) => sliced.some((one) => isLinked(room, one, foe)));
export function burstsOf(room, pockets, doomed = []) {
const isDoomed = (foe) => foe.doomed || doomed.includes(foe);
const foes = room.foes.map((foe) => (
{ ...foe, self: foe, doomed: isDoomed(foe), pocket: pockets.find((pocket) => pocket.foes.includes(foe)) }));
const trial = { ...room, foes: [...foes], pockets: [...pockets], claimed: [], events: [], fuse: 0 };
let before = Infinity;
while (!trial.over && trial.foes.length < before) {
before = trial.foes.length;
trial.fuse = 0;
settle(trial);
}
const bursts = foes.filter((foe) => !trial.foes.includes(foe)).map((foe) => foe.self);
return { bursts, left: trial.pockets, power: trial.events.find(({ type }) => type === 'power') ?? null };
}
export function settle(room, places = new Map()) {
if (room.over || room.fuse > 0) return;
const first = nextToBurst(room);
if (first) {
doom(room, first, (...all) => isLinked(...all) || sharesPocket(...all));
pairUp(room, first, places);
burst(room, first);
room.fuse = RULES.chain;
}
if (!room.foes.length && !room.stock.length) {
for (const { shape } of room.pockets.splice(0)) claimBurst(room, shape);
room.over = 'won';
room.events.push({ type: 'won' });
}
}
