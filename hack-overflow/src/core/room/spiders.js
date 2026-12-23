import { farPoint, holds, rimPoint, rimPosition } from '../geometry.js';
import { hurt } from './hurt.js';
import { RULES } from './rules.js';

const TURN_AGAIN = 0.42;
const FLEE_PART = 0.45;
const PUSH_OFF = 0.15;
const BESIDE_TWIN = 1.8;
const TIE = 1e-6;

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

function comeBack({ rim, hero, twin, events }, spider, seconds) {
  spider.away -= seconds;
  if (spider.away > 0) return;
  spider.at = spiderPlace(rim, [hero.x, hero.y], twin && [twin.x, twin.y]);
  events.push({ type: 'spider' });
}

function runOff({ rim }, spider, seconds) {
  const from = spider.pace;
  spider.pace = Math.min(RULES.flee, from + (RULES.flee / PUSH_OFF) * seconds);
  spider.fleeing -= seconds;
  spider.at = wrap(spider.at + (spider.turn * (from + spider.pace) * seconds) / 2, rim.length);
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

export function squashSpiders(room, parts) {
  for (const spider of room.spiders) {
    if (spider.away > 0) continue;
    const point = rimPoint(room.rim, spider.at);
    if (!parts.some((part) => holds(part.shape, point))) continue;
    Object.assign(spider, { away: RULES.back, fleeing: 0, pace: 0 });
    room.events.push({ type: 'squash', x: point[0], y: point[1] });
  }
}
