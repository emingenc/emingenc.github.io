import { farPoint, holds, rimPoint, rimPosition } from '../geometry.js';
import { hurt } from './hurt.js';
import { RULES } from './rules.js';
const TURN_AGAIN = 0.42;
const FLEE_PART = 0.45;
const PUSH_OFF = 0.15;
const BESIDE_TWIN = 1.8;
const BACK = { half: 0.5, stride: 0.5, hero: 4 };
const TIE = 1e-6;
const STAY = 0.65;
const wrap = (along, length) => ((along % length) + length) % length;
function wayRound({ length }, from, to) {
const ahead = wrap(to - from, length);
return ahead > length / 2 + TIE ? ahead - length : ahead;
}
export function spiderPlace(rim, hero, twin) {
const across = rimPosition(rim, farPoint(rim.shape, hero));
if (!twin) return across;
const other = rimPosition(rim, twin);
const beside = wayRound(rim, other, across);
if (Math.abs(beside) >= BESIDE_TWIN) return across;
return wrap(other + (beside < -TIE ? -BESIDE_TWIN : BESIDE_TWIN), rim.length);
}
const isOpenAt = ({ rim, pockets }, along) => pockets.some(({ shape }) => holds(shape, rimPoint(rim, along)));
const isClearOf = (rim, body, { along, gap }) => !body || Math.abs(wayRound(rim, rimPosition(rim, [body.x, body.y]), along)) >= gap;
export function returnPlace(room) {
const { rim, hero, twin } = room;
const across = spiderPlace(rim, [hero.x, hero.y], twin && [twin.x, twin.y]);
const isFit = (along) => [-BACK.half, BACK.half].every((side) => isOpenAt(room, along + side))
&& isClearOf(rim, hero, { along, gap: BACK.hero }) && isClearOf(rim, twin, { along, gap: BESIDE_TWIN - TIE });
for (let step = 0; step < rim.length / 2; step += BACK.stride) {
const found = [across + step, across - step].find(isFit);
if (found !== undefined) return wrap(found, rim.length);
}
return across;
}
function comeBack(room, spider, seconds) {
spider.away -= seconds;
if (spider.away > 0) return;
spider.squashed = false;
spider.at = returnPlace(room);
const [left, top] = rimPoint(room.rim, spider.at);
room.events.push({ type: 'spider', x: left, y: top });
}
function hide({ rim, events }, spider) {
Object.assign(spider, { away: RULES.rest, fleeing: 0, pace: 0 });
const [left, top] = rimPoint(rim, spider.at);
events.push({ type: 'hide', x: left, y: top });
}
function runOff(room, spider, seconds) {
const from = spider.pace;
spider.pace = Math.min(RULES.flee, from + (RULES.flee / PUSH_OFF) * seconds);
spider.fleeing -= seconds;
spider.at = wrap(spider.at + (spider.turn * (from + spider.pace) * seconds) / 2, room.rim.length);
if (spider.fleeing <= 0) hide(room, spider);
}
function bite(room, spider, way) {
const [at, up] = rimPoint(room.rim, spider.at);
spider.turn = -way;
spider.pace = 0;
spider.fleeing = (room.rim.length * FLEE_PART) / RULES.flee + PUSH_OFF / 2;
hurt(room, { x: at, y: up, by: 'spider', who: 'hero' });
}
function chase(room, spider, seconds) {
const { length } = room.rim;
const ahead = wayRound(room.rim, spider.at, rimPosition(room.rim, [room.hero.x, room.hero.y]));
spider.gap = Math.abs(ahead);
const way = ahead >= 0 ? 1 : -1;
if (spider.gap < length * TURN_AGAIN || spider.turn === undefined) spider.turn = way;
if (!room.dash && room.grace <= 0 && spider.gap < RULES.spiderReach) {
bite(room, spider, way);
return;
}
const stride = room.grace > 0 ? 0 : spider.speed * seconds;
spider.at = wrap(spider.at + spider.turn * stride, length);
}
export function moveSpiders(room, seconds) {
for (const spider of room.spiders) {
if (spider.away > 0) comeBack(room, spider, seconds);
else if (spider.fleeing > 0) runOff(room, spider, seconds);
else chase(room, spider, seconds);
if (room.over) return;
}
}
export const isOn = ({ rim }, spider, shapes) => shapes.some((shape) => holds(shape, rimPoint(rim, spider.at)));
export const canCutAway = (room, spider) => isOpenAt(room, spider.at);
export function bitersAt({ rim, spiders }, place) {
const landing = rimPosition(rim, place);
return spiders.filter((spider) => {
const isOut = !(spider.away > 0 || spider.fleeing > 0);
return isOut && Math.abs(wayRound(rim, spider.at, landing)) < RULES.spiderReach + spider.speed * STAY;
});
}
export function squashSpiders(room, parts) {
const shapes = parts.map(({ shape }) => shape);
for (const spider of room.spiders) {
if (spider.away > 0 || !isOn(room, spider, shapes)) continue;
Object.assign(spider, { away: RULES.back, fleeing: 0, pace: 0, squashed: true });
const [left, top] = rimPoint(room.rim, spider.at);
room.events.push({ type: 'squash', x: left, y: top });
}
}
