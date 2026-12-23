import { centerOf, segmentDistance, sideOf } from '../geometry.js';
import { dashPaths } from './aside.js';
import { settle } from './burst.js';
import { claim, cutPockets } from './cut.js';
import { keepInside } from './foes.js';
import { hurt } from './hurt.js';
import { RULES, UNMEASURED, foesIn } from './rules.js';
import { squashSpiders } from './spiders.js';

const STRUCK_SEEN = 1.4;
const CUT_SEEN = 0.8;

export function startDash(room, target) {
  if (room.over) return false;
  if (room.dash) {
    room.queued = target;
    return false;
  }
  const paths = dashPaths(room, target);
  if (!paths) return false;
  room.dash = { paths, time: 0 };
  for (const foe of room.foes) foe.near = UNMEASURED;
  room.events.push({ type: 'dash', paths });
  return true;
}

const pointOn = (path, done) => [path.from[0] + path.dir[0] * done, path.from[1] + path.dir[1] * done];

function flyPath(room, path) {
  const from = pointOn(path, path.done);
  path.done = Math.min(path.length, room.dash.time * RULES.dash);
  path.head = pointOn(path, path.done);
  for (const foe of room.foes) {
    const gap = segmentDistance([foe.x, foe.y], { from, to: path.head });
    foe.near = Math.min(foe.near, gap);
    if (gap < RULES.radius) return foe;
  }
  return null;
}

function slideAway(path, shape) {
  const sign = sideOf(path, centerOf(shape)) > 0 ? 1 : -1;
  return [-path.dir[1] * sign, path.dir[0] * sign];
}

function moveIn({ pocket = null, shape, foes }) {
  const home = pocket ?? { shape };
  for (const foe of foes) foe.pocket = home;
  return home;
}

function cutAlong(room, path) {
  const before = room.pockets.map((pocket) => ({ pocket, shape: pocket.shape, foes: foesIn(room.foes, pocket) }));
  const { kept, freed } = cutPockets(before, path);
  room.pockets = kept.map(moveIn);
  return freed.map((shape) => claim(room, { shape, slide: slideAway(path, shape), burst: false }));
}

function land(room) {
  const { paths } = room.dash;
  const before = room.pockets;
  room.dash = null;
  room.landed = room.time;
  room.cuts += 1;
  const parts = paths.flatMap((path) => {
    Object.assign(room[path.who], { x: path.to[0], y: path.to[1] });
    return cutAlong(room, path);
  });
  squashSpiders(room, parts);
  const passed = room.foes.filter((foe) => foe.near < RULES.radius + RULES.near);
  for (const foe of room.foes) foe.seen = Math.max(foe.seen, CUT_SEEN);
  const gain = parts.reduce((sum, part) => sum + part.share, 0);
  const smaller = room.pockets.filter((pocket) => !before.includes(pocket));
  room.events.push({ type: 'cut', paths, gain, parts, smaller, near: passed.map((foe) => [foe.x, foe.y]) });
  for (const foe of room.foes) keepInside(room, foe);
  room.chain = 0;
  settle(room);
}

export function advanceDash(room, seconds) {
  if (!room.dash) return;
  room.dash.time += seconds;
  let landed = true;
  for (const path of room.dash.paths) {
    const struck = flyPath(room, path);
    if (struck) {
      struck.seen = STRUCK_SEEN;
      hurt(room, { x: struck.x, y: struck.y, by: 'foe', who: path.who });
      return;
    }
    if (path.done < path.length) landed = false;
  }
  if (!landed) return;
  land(room);
  const next = room.queued;
  if (next && !room.over) {
    room.queued = null;
    startDash(room, next);
  }
}
