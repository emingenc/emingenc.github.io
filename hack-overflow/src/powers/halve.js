import { areaOf } from '../core/geometry.js';
import { cutAll, cutPockets } from '../core/room/cut.js';
import { NONE } from '../core/room/powers.js';
import { foeIsOpen, pressureIn } from '../core/room/rules.js';
import { foesAtLanding, pocketsAtLanding } from './at-landing.js';
import { wordsOf } from './words.js';
const SIDES = 2;
function sidesOf(room, paths) {
const cuts = pocketsAtLanding(room, paths).map((pocket) => cutPockets([pocket], paths[0]).kept);
return cuts.find((sides) => sides.length === SIDES) ?? [];
}
const fewerFirst = (one, other) => one.foes.length - other.foes.length || areaOf(one.shape) - areaOf(other.shape);
const hasBoss = ({ foes }) => foes.some((foe) => foe.boss);
const fallingSide = (room, paths) => sidesOf(room, paths).filter((side) => !hasBoss(side)).sort(fewerFirst)[0];
const burstsAlone = (room, side, lines) => cutAll([side], lines).kept.every(({ shape, foes }) => (
foes.every((foe) => foeIsOpen(room, foe)) && pressureIn(room, shape, foes.length) >= 1));
const fallingWith = (room, side) => room.foes.filter((foe) => (
side.foes.some((one) => one === foe || room.twist.links(room, one, foe))));
function landing(room, paths, { lines, patch }) {
const side = fallingSide(room, paths);
const landed = { ...room, ...patch, foes: foesAtLanding(room, paths) };
if (!side || burstsAlone(landed, side, [...paths.slice(1), ...lines])) return null;
const falls = fallingWith(room, side);
return { lines: [], foes: falls.map(({ id }) => id), x: falls[0].x, y: falls[0].y };
}
export const HALVE = {
...NONE, sleeps: () => false, landing, words: wordsOf('HALVE', 'CUT BETWEEN GHOSTS. THE SMALL GROUP FALLS'),
};
