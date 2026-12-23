import { gapTo, wallsOf } from '../walls.js';
import { RULES, speedFactor } from './rules.js';

const SEEN_FADE = 1.25;
const NO_DEPTH = 9;
const FIT = 0.85;

function pushOff(room, foe, { wall, radius }) {
  const { normal } = wall;
  const gap = gapTo(wall, [foe.x, foe.y]);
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

export function keepInside(room, foe) {
  const walls = wallsOf(foe.pocket.shape);
  const depth = Math.min(NO_DEPTH, ...walls.map((wall) => wall.depth));
  const radius = Math.min(RULES.radius, depth * FIT);
  for (const wall of walls) pushOff(room, foe, { wall, radius });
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
