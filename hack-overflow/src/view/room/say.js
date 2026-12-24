import { holds } from '../../core/geometry.js';
import { RULES, radiusOf } from '../../core/room.js';
import { extent } from '../camera.js';
import { hold } from '../cast/springs.js';
import { PLATE, WORD_CLIMB } from '../effects.js';
const LETTER = 0.2;
const BODY = 0.8;
const AHEAD = 0.4;
const IN_WALL = 0.5;
function bodiesOf({ hero, twin, foes }) {
const heroes = [hero, twin].filter(Boolean).map(({ x, y }) => ({ x, y, half: BODY }));
const ghosts = [0, AHEAD].flatMap((time) => foes.map((foe) => (
{ x: foe.x + foe.dx * foe.speed * time, y: foe.y + foe.dy * foe.speed * time, half: BODY + radiusOf(foe) - RULES.radius })));
return [...heroes, ...ghosts];
}
function spotsBeside([left, top], { up, down, side }, { wide, high }) {
return [
{ at: [left, top - up - high], climb: WORD_CLIMB, away: 1 }, { at: [left, top + down + high], climb: 0, away: 1 },
{ at: [left + side + wide, top], climb: 0, away: 0 }, { at: [left - side - wide, top], climb: 0, away: 0 },
];
}
function settled(spot, { shape, bodies }, { wide, high }) {
const { climb, away } = spot;
const before = [wide, climb + high];
const at = spot.at.map((value, axis) => {
const [least, most] = extent(shape, axis);
return hold(value, least + before[axis], most - [wide, high][axis]);
});
const [left, right, top, bottom] = [at[0] - wide, at[0] + wide, at[1] - climb - high, at[1] + high];
const gaps = bodies.map((body) => (
Math.hypot(Math.max(0, left - body.x, body.x - right), Math.max(0, top - body.y, body.y - bottom)) - body.half
));
const inside = [[left, top], [right, top], [left, bottom], [right, bottom]].every((corner) => holds(shape, corner));
return { at, rises: climb > 0, free: Math.min(inside ? 0 : -IN_WALL, -Math.abs(at[away] - spot.at[away]), ...gaps) };
}
export function placeWords(room, point, { text, size, reach }) {
const half = { wide: size * (LETTER * text.length + PLATE.side), high: size / 2 };
const ground = { shape: room.shape, bodies: bodiesOf(room) };
const spots = spotsBeside(point, reach, half).map((spot) => settled(spot, ground, half));
return spots.find(({ free }) => free >= 0) ?? spots.reduce((best, spot) => (spot.free > best.free ? spot : best));
}
