import { gapTo, wallsOf } from '../walls.js';
import { radiusOf, speedFactor } from './rules.js';
export const SEEN_FADE = 1.25;
const NO_DEPTH = 9;
const FIT = 0.85;
const BUMP = { air: 0.2, pace: 3, stuck: 0.25 };
const BODY = { high: 0.6, reach: 0.55 };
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
const radius = Math.min(radiusOf(foe), depth * FIT);
for (const wall of walls) pushOff(room, foe, { wall, radius });
}
const isSteered = ({ spec }, foe) => foe.pace !== spec.foes[foe.id].pace;
function sendBack(room, foe, { way, step }) {
foe.x -= way[0] * step;
foe.y -= way[1] * step;
const toward = foe.dx * way[0] + foe.dy * way[1];
if (toward <= 0 || isSteered(room, foe)) return;
foe.dx -= 2 * toward * way[0];
foe.dy -= 2 * toward * way[1];
foe.seen = 1;
}
function wayFrom(foe, [left, top]) {
const [across, down] = [left - foe.x, top - foe.y];
const gap = Math.hypot(across, down);
return { way: [across / gap, down / gap], gap };
}
function bump(room, [first, second], seconds) {
const { way, gap } = wayFrom(first, [second.x, second.y]);
const lap = radiusOf(first) + radiusOf(second) + BUMP.air - gap;
if (lap <= 0 || !gap) return;
const step = Math.min(lap / 2, BUMP.pace * seconds);
const yields = (foe) => !foe.boss || lap > BUMP.stuck;
if (yields(first)) sendBack(room, first, { way, step });
if (yields(second)) sendBack(room, second, { way: way.map((part) => -part), step });
}
function bumpAll(room, seconds) {
room.foes.forEach((first, i) => {
for (const second of room.foes.slice(i + 1)) if (first.pocket === second.pocket) bump(room, [first, second], seconds);
});
}
function middleOf({ shape }, { x: left, y: top }) {
return wallsOf(shape).reduce((middle, wall) => {
const lack = Math.max(0, BODY.high - gapTo(wall, middle));
return middle.map((at, axis) => at + wall.normal[axis] * lack);
}, [left, top]);
}
function leaveBody(room, foe, { middle, seconds }) {
const { way, gap } = wayFrom(foe, middle);
const lap = BODY.reach + radiusOf(foe) - gap;
if (lap > 0 && gap) sendBack(room, foe, { way, step: Math.min(lap, BUMP.pace * seconds) });
}
function leaveBodies(room, seconds) {
if (room.dash) return;
const middles = [room.hero, room.twin].filter(Boolean).map((body) => middleOf(room, body));
for (const foe of room.foes) for (const middle of middles) leaveBody(room, foe, { middle, seconds });
}
export function moveFoes(room, seconds) {
bumpAll(room, seconds);
leaveBodies(room, seconds);
for (const foe of room.foes) {
const travel = speedFactor(room, foe) * room.heat * foe.speed * seconds;
foe.x += foe.dx * travel;
foe.y += foe.dy * travel;
foe.seen = Math.max(0, foe.seen - seconds * SEEN_FADE);
keepInside(room, foe);
}
}
