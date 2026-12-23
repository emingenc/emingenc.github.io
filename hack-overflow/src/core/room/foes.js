import { centerOf, distance } from '../geometry.js';
import { RULES, speedFactor } from './rules.js';

const SEEN_FADE = 1.25;
const SHORT_WALL = 1e-6;
const NO_DEPTH = 9;
const FIT = 0.85;

function inwardWall(from, to, center) {
  const length = distance(from, to);
  let normal = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
  let depth = (center[0] - from[0]) * normal[0] + (center[1] - from[1]) * normal[1];
  if (depth < 0) {
    normal = [-normal[0], -normal[1]];
    depth = -depth;
  }
  return { from, normal, depth };
}

function wallsOf(shape) {
  const center = centerOf(shape);
  return shape
    .map((from, i) => [from, shape[(i + 1) % shape.length]])
    .filter(([from, to]) => distance(from, to) >= SHORT_WALL)
    .map(([from, to]) => inwardWall(from, to, center));
}

function pushOff(room, foe, { from, normal, radius }) {
  const gap = (foe.x - from[0]) * normal[0] + (foe.y - from[1]) * normal[1];
  if (gap >= radius) return;
  foe.x += normal[0] * (radius - gap);
  foe.y += normal[1] * (radius - gap);
  const toward = foe.dx * normal[0] + foe.dy * normal[1];
  if (toward >= 0) return;
  foe.dx -= 2 * toward * normal[0];
  foe.dy -= 2 * toward * normal[1];
  foe.seen = 1;
  room.events.push({ type: 'bounce', x: foe.x, y: foe.y });
}

function keepInside(room, foe) {
  const walls = wallsOf(foe.pocket.shape);
  const depth = Math.min(NO_DEPTH, ...walls.map((wall) => wall.depth));
  const radius = Math.min(RULES.radius, depth * FIT);
  for (const wall of walls) pushOff(room, foe, { ...wall, radius });
}

export function moveFoes(room, seconds) {
  for (const foe of room.foes) {
    const travel = speedFactor(room, foe) * room.heat * foe.speed * seconds;
    foe.x += foe.dx * travel;
    foe.y += foe.dy * travel;
    foe.seen = Math.max(0, foe.seen - seconds * SEEN_FADE);
    keepInside(room, foe);
  }
}
