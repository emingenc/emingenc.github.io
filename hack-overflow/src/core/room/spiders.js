import { farPoint, holds, rimPoint, rimPosition } from '../geometry.js';
import { hurt } from './hurt.js';
import { RULES } from './rules.js';

const TURN_AGAIN = 0.42;
const FLEE_PART = 0.45;
const TIE = 1e-6;

const wrap = (along, length) => ((along % length) + length) % length;

function comeBack(room, spider, seconds) {
  spider.away -= seconds;
  if (spider.away > 0) return;
  spider.at = rimPosition(room.rim, farPoint(room.shape, [room.hero.x, room.hero.y]));
  room.events.push({ type: 'spider' });
}

function runOff(room, spider, seconds) {
  spider.fleeing -= seconds;
  spider.at = wrap(spider.at + spider.turn * RULES.flee * seconds, room.rim.length);
}

function bite(room, spider, way) {
  const [at, up] = rimPoint(room.rim, spider.at);
  spider.turn = -way;
  spider.fleeing = (room.rim.length * FLEE_PART) / RULES.flee;
  hurt(room, { x: at, y: up, by: 'spider' });
}

function chase(room, spider, seconds) {
  const { length } = room.rim;
  let ahead = wrap(rimPosition(room.rim, [room.hero.x, room.hero.y]) - spider.at, length);
  if (ahead > length / 2 + TIE) ahead -= length;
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
    spider.away = RULES.back;
    room.events.push({ type: 'squash', x: point[0], y: point[1] });
  }
}
