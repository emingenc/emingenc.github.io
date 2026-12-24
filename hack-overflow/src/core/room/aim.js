import { dashPaths, foesTouched } from './aside.js';
import { burstsOf, linkedTo } from './burst.js';
import { cutAll } from './cut.js';
import { isOpened, landingOf, useOf } from './powers.js';
import { livePockets, pressureIn, radiusOf, waitingPockets } from './rules.js';
import { bitersAt, isOn } from './spiders.js';
import { closestPass, drifted } from './way.js';
const LATE_HAND = 0.2;
const MOMENT = 0.1;
const momentsUntil = (late) => Array.from({ length: Math.round(late / MOMENT) + 1 }, (_, i) => i * MOMENT);
function foesHitAfter(room, target, seconds) {
const later = { ...room, foes: room.foes.map((foe) => drifted(room, foe, seconds)) };
const paths = dashPaths(later, target);
return paths ? foesTouched(later, paths).map((foe) => foe.id) : [];
}
function foesHit(room, target, late) {
const touched = new Set(momentsUntil(late).flatMap((moment) => foesHitAfter(room, target, moment)));
return room.foes.filter((foe) => touched.has(foe.id));
}
function pressureByFoe(room, pockets) {
const byFoe = new Map();
for (const { shape, foes } of pockets) {
const value = pressureIn(room, shape, foes.length);
for (const foe of foes) byFoe.set(foe, value);
}
return byFoe;
}
const falls = (room, foe) => (room.twist.slices(room, foe) ? room.twist.fells(room, foe) : isOpened(room, foe));
const slicedBy = (room, paths) => room.foes
.filter((foe) => falls(room, foe) && paths.some((path) => closestPass(room, path, foe) < radiusOf(foe)));
function pocketsWithout(room, sliced) {
const all = livePockets(room).map(({ shape, foes }) => ({ shape, foes: foes.filter((foe) => !sliced.includes(foe)) }));
return { live: all.filter(({ foes }) => foes.length), free: all.filter(({ foes }) => !foes.length).map(({ shape }) => shape) };
}
function openingOf(room, slices) {
const taken = slices.filter((foe) => !room.twist.slices(room, foe));
return taken.length ? useOf(room, { ...taken[0], foes: taken.map(({ id }) => id) }) : null;
}
function afterCut(room, { paths, lines, patch, power }) {
const slices = slicedBy(room, paths);
const { live, free } = pocketsWithout(room, slices);
const { kept: pockets, freed: gains } = cutAll(live, [...paths, ...lines]);
const idle = !slices.length && !gains.length && pockets.length === live.length;
const used = power ?? openingOf(room, slices);
const after = { ...room, foes: room.foes.filter((foe) => !slices.includes(foe)), ...patch };
if (used) after.charge = 0;
return { slices, gains: [...free, ...gains], parts: gains, idle, pockets, after, used };
}
function bitesOf(room, { paths, parts, left }) {
return left.length ? bitersAt(room, paths[0].to).filter((spider) => !isOn(room, spider, parts)) : [];
}
export function previewAim(room, target, late = LATE_HAND) {
const paths = dashPaths(room, target);
if (!paths) return null;
const { mark, ...change } = landingOf(room, paths);
const { used, ...cut } = afterCut(room, { paths, ...change });
const { after, pockets, slices } = cut;
const { bursts, left, power } = burstsOf(after, [...waitingPockets(room), ...pockets], linkedTo(room, slices));
const hits = foesHit(room, target, late);
return {
...cut, paths, mark, left, power: used ?? power, hits, bites: hits.length ? [] : bitesOf(room, { ...cut, paths, left }),
pressure: pressureByFoe(after, pockets), bursts: [...slices, ...bursts],
};
}
