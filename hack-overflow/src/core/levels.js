import { PLACES, sharedWall } from './board.js';
import { distance, farPoint, reach, rimOf, rimPoint } from './geometry.js';
import { SHAPES } from './levels/shapes.js';
import { KERNEL_LAYERS, NODES } from './levels/tables.js';
import { hashText, seeded } from './random.js';
import { spiderPlace } from './room/spiders.js';
import { hasTwist, twistOf } from './room/twists.js';
import { gapTo, wallsOf } from './walls.js';
export const SECTORS = [
{ id: 'hash', name: 'ARRAYS & HASHING', place: 'THE ARCHIVE', colour: 'teal', rule: 'link' },
{ id: 'two-pointers', name: 'TWO POINTERS', place: 'THE NARROWS', colour: 'blue', rule: 'twin' },
{ id: 'stack', name: 'STACK', place: 'THE HARBOUR', colour: 'pink', rule: 'shield' },
{ id: 'binary-search', name: 'BINARY SEARCH', place: 'THE STEPWELL', colour: 'amber', rule: 'dark' },
{ id: 'window', name: 'SLIDING WINDOW', place: 'THE NIGHT LINE', colour: 'green', rule: 'band' },
{ id: 'kernel', name: 'KERNEL', place: 'THE MACHINE', colour: 'ink', rule: 'last' },
];
const KERNEL_NODE = { id: 'kernel', sector: 5, from: [], layers: KERNEL_LAYERS };
const KERNEL_PIECE = 24;
const hasBoss = ({ foes }) => foes.includes('#');
function roomOf({ id, sector, from, layers }, index) {
return { id, sector, from, index, ...PLACES[index], depth: layers.length, boss: layers.some(hasBoss) };
}
export const ROOMS = NODES.map(roomOf);
export const KERNEL = { ...roomOf(KERNEL_NODE, KERNEL_PIECE), kernel: true };
const LINES = Object.fromEntries([...NODES, KERNEL_NODE].map(({ id, layers }) => [id, layers]));
export function roomById(id) {
return id === KERNEL.id ? KERNEL : ROOMS.find((room) => room.id === id);
}
export function openRooms(solved) {
const done = new Set(solved);
const isOpen = ({ id, from }) => !from.length || done.has(id) || from.some((other) => done.has(other));
const open = ROOMS.filter(isOpen).map((room) => room.id);
if (ROOMS.every((room) => done.has(room.id))) open.push(KERNEL.id);
return open;
}
const PIECE = '*';
const FOE_TRIES = 30;
const NEAR_MIDDLE = 0.15;
const SPREAD = 0.6;
const CLEAR_OF_START = 3.6;
const CLEAR_OF_TWIN = 3;
const FULL_TURN = Math.PI * 2;
const DIAGONAL = 0.45;
const OFF_AXIS = 0.5;
const PACE = { least: 0.88, spread: 0.24 };
const BAND = { width: 4.2, reach: 3.4, rate: 0.95 };
const SPIDER_PACE = { base: 1.5, perFoeSpeed: 0.05 };
const BOSS = { boss: true, radius: 1.15, pace: 0.55 };
function sampleSpot(shape, random) {
const angle = random() * FULL_TURN;
const way = [Math.cos(angle), Math.sin(angle)];
const span = reach(shape, [0, 0], way) * (NEAR_MIDDLE + SPREAD * Math.sqrt(random()));
return [way[0] * span, way[1] * span];
}
function roomAround(spot, { shape, start, twin, wide }, foes) {
const gaps = foes.map((foe) => distance(spot, [foe.x, foe.y]) - (foe.radius ?? 0));
if (twin) gaps.push(distance(spot, twin) - CLEAR_OF_TWIN);
if (wide) gaps.push(...wallsOf(shape).map((wall) => gapTo(wall, spot)));
return Math.min(distance(spot, start) - CLEAR_OF_START, ...gaps) - wide;
}
function freeSpot(ground, foes, random) {
let best = null;
let most = -Infinity;
for (let i = 0; i < FOE_TRIES; i += 1) {
const spot = sampleSpot(ground.shape, random);
const free = roomAround(spot, ground, foes);
if (free > most) {
most = free;
best = spot;
}
}
return best;
}
function velocity(speed, random) {
let angle = random() * FULL_TURN;
if (Math.abs(Math.sin(2 * angle)) < DIAGONAL) angle += OFF_AXIS;
const pace = speed * (PACE.least + PACE.spread * random());
return { vx: Math.cos(angle) * pace, vy: Math.sin(angle) * pace };
}
export const keyOfLetter = (letter) => letter.charCodeAt(0) - 'a'.charCodeAt(0);
function markOf(mark) {
if (mark === '#') return BOSS;
if (/[a-z]/.test(mark)) return { key: keyOfLetter(mark) };
return /\d/.test(mark) ? { order: Number(mark) } : {};
}
function placeFoes(ground, line, random) {
const foes = [];
for (const mark of line.foes + (line.late ?? '')) {
const marks = markOf(mark);
const [spotX, spotY] = freeSpot({ ...ground, wide: marks.radius ?? 0 }, foes, random);
const late = hasTwist(line.twist) && foes.length >= line.foes.length ? { late: true } : {};
foes.push({ x: spotX, y: spotY, ...velocity(line.speed, random), ...marks, ...late });
}
return foes;
}
function doorOf({ index, from, x: midX, y: midY, k }) {
const [first, second] = sharedWall(index, roomById(from[0]).index);
return [((first[0] + second[0]) / 2 - midX) / k, ((first[1] + second[1]) / 2 - midY) / k];
}
function groundOf(room, line) {
const onPiece = line.shape === PIECE;
const shape = onPiece ? room.shape : SHAPES[line.shape];
const start = onPiece && room.from.length ? doorOf(room) : [0, reach(shape, [0, 0], [0, 1])];
return { shape, start, twin: line.twin ? farPoint(shape, start) : null };
}
function spidersOf({ shape, start, twin }, line) {
if (!line.spider) return [];
const rim = rimOf(shape);
const [left, top] = rimPoint(rim, spiderPlace(rim, start, twin));
return [{ at: [left, top], speed: SPIDER_PACE.base + SPIDER_PACE.perFoeSpeed * line.speed }];
}
const HAS_RULE = {
spider: ({ spider }) => spider,
twin: ({ twin }) => twin,
shield: ({ foes, late = '' }) => /\d/.test(foes + late),
link: ({ foes }) => /[a-z]/.test(foes),
dark: ({ dark }) => dark,
band: ({ band }) => band,
};
function rulesOf(line, twist) {
const { instead } = twistOf(twist);
const others = Object.keys(HAS_RULE).filter((rule) => rule !== instead && HAS_RULE[rule](line));
return twist ? [twist, ...others] : others;
}
function twistsOf(line) {
const twist = hasTwist(line.twist) ? line.twist : null;
return {
twin: Boolean(line.twin),
dark: Boolean(line.dark),
band: line.band ? { ...BAND } : null,
twist,
plan: line.plan,
rules: rulesOf(line, twist),
};
}
export function layerSpec(roomId, index, ease = 1) {
const line = LINES[roomId][index];
const ground = groundOf(roomById(roomId), line);
const foes = placeFoes(ground, line, seeded(hashText(`${roomId}:${index}:${line.seed}`)));
const { shape, start } = ground;
return {
id: roomId, index, shape, start, foes, need: line.need, ...twistsOf(line), spiders: spidersOf(ground, line), ease,
};
}
