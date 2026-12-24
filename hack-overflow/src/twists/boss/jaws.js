import { GATES, gatesOf } from '../gates.js';
import { sidesOf } from '../sides.js';
import { beyondOf } from '../strike.js';
import { bossOf } from './boss.js';
export const TIGHT = 0.45;
const BITE = 0.3;
const [RIGHT, LEFT] = [[1, 0], [-1, 0]];
function wayBetween(room) {
const [left, right] = sidesOf(room);
const gates = gatesOf(room);
return (gates.right - gates.left) / (right - left);
}
export const mouthOf = (room) => Math.max(0, (wayBetween(room) - TIGHT) / (1 - TIGHT));
const between = (room, [from, to]) => beyondOf({ shape: beyondOf(room, { at: [from, 0], into: RIGHT }) }, { at: [to, 0], into: LEFT });
function partsOf(room) {
const { left, right } = gatesOf(room);
const bite = (right - left) * BITE;
const middle = (left + right) / 2;
const isAtSide = Math.min(room.hero.x - left, right - room.hero.x) < bite;
const [first, second] = isAtSide ? [[left, left + bite], [right - bite, right]] : [[left + bite, middle], [middle, right - bite]];
return [{ shape: between(room, first), way: RIGHT }, { shape: between(room, second), way: LEFT }];
}
const NEXT = [null, 'NOW SHUT THE OTHER GATE TOO', 'BURST THE GHOST AT THE GATE. SHUT IT AGAIN.'];
function advice(room) {
if (mouthOf(room) === 0) return null;
const [left, right] = sidesOf(room);
const gates = gatesOf(room);
return NEXT[[gates.left > left, gates.right < right].filter(Boolean).length];
}
export const JAWS = bossOf(GATES, {
name: 'jaws',
words: { title: 'THE JAWS', many: true, line: 'SHUT BOTH GATES UP TO THE LINES' },
advice,
opens: (room) => mouthOf(room) === 0,
partsOf,
});
