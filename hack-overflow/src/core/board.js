import { areaOf, distance, edgesOf, halfOf, holds, sideOf } from './geometry.js';

export const BOARD_FRAME = { x: 0, y: 0, k: 1 };

const OUTLINE = { width: 5.1, height: 7, cut: 1.5 };

function outlineOf({ width, height, cut }) {
  return [
    [-width + cut, -height], [width - cut, -height], [width, -height + cut], [width, height - cut],
    [width - cut, height], [-width + cut, height], [-width, height - cut], [-width, -height + cut],
  ];
}

export const BOARD = outlineOf(OUTLINE);

const SECTOR_COUNT = 5;
const SECTOR_ARC = 72;
const FIRST_ARC = -12;
const RING = { x: 4.1, y: 5.8 };
const NORTH = 90;
const HALF_TURN = 180;
const OUTER = 0.98;
const INNER = 0.55;

const WEDGE = [
  { turn: 12, ring: OUTER }, { turn: 36, ring: OUTER }, { turn: 18, ring: INNER }, { turn: 54, ring: INNER },
  { turn: 60, ring: OUTER },
];
const SHORT_WEDGE = [
  { turn: 12, ring: OUTER }, { turn: 36, ring: OUTER }, { turn: 36, ring: INNER }, { turn: 60, ring: OUTER },
];
const SHORT_SECTOR = 2;

const KERNEL_PIECE = 24;
const KERNEL_WEIGHT = { first: 2.2, settled: 2.6 };
const ROUNDS = 9;
const CORNERS = 3;
const HALF_WAY = 0.5;
const CENTROID_PARTS = 3;

const kernelSeed = (weight) => ({ at: [0, 0], weight });

function seedAt(degrees, ring) {
  const angle = ((NORTH + degrees) * Math.PI) / HALF_TURN;
  return { at: [Math.cos(angle) * RING.x * ring, Math.sin(angle) * RING.y * ring], weight: 0 };
}

function wedgeSeeds(sector) {
  const first = sector * SECTOR_ARC + FIRST_ARC;
  const spots = sector === SHORT_SECTOR ? SHORT_WEDGE : WEDGE;
  return spots.map(({ turn, ring }) => seedAt(first + turn, ring));
}

function firstSeeds() {
  const rooms = Array.from({ length: SECTOR_COUNT }, (_, sector) => wedgeSeeds(sector));
  return [...rooms.flat(), kernelSeed(KERNEL_WEIGHT.first)];
}

function clipped(cell, seed, other) {
  const [dx, dy] = [other.at[0] - seed.at[0], other.at[1] - seed.at[1]];
  const length = Math.hypot(dx, dy);
  const part = HALF_WAY + (seed.weight - other.weight) / (2 * length * length);
  const from = [seed.at[0] + dx * part, seed.at[1] + dy * part];
  const line = { from, to: [from[0] - dy, from[1] + dx] };
  return halfOf(cell, line, sideOf(line, seed.at) > 0 ? 1 : -1);
}

function cellOf(seed, seeds) {
  let cell = BOARD;
  for (const other of seeds) {
    if (other === seed) continue;
    cell = clipped(cell, seed, other);
    if (cell.length < CORNERS) break;
  }
  return cell;
}

const cellsOf = (seeds) => seeds.map((seed) => cellOf(seed, seeds));

function centroidOf(shape) {
  let [twice, sumX, sumY] = [0, 0, 0];
  for (const [from, to] of edgesOf(shape)) {
    const cross = from[0] * to[1] - to[0] * from[1];
    twice += cross;
    sumX += (from[0] + to[0]) * cross;
    sumY += (from[1] + to[1]) * cross;
  }
  return [sumX / (CENTROID_PARTS * twice), sumY / (CENTROID_PARTS * twice)];
}

function settledSeeds() {
  let seeds = firstSeeds();
  for (let i = 0; i < ROUNDS; i += 1) {
    seeds = cellsOf(seeds).map((cell, j) => (
      j === KERNEL_PIECE ? kernelSeed(KERNEL_WEIGHT.settled) : { at: centroidOf(cell), weight: 0 }
    ));
  }
  return seeds;
}

export const PIECES = cellsOf(settledSeeds());

const ROOM_SIZE = 6.5;

function placeOf(piece) {
  const [midX, midY] = centroidOf(piece);
  const k = Math.sqrt(areaOf(piece) / Math.PI) / ROOM_SIZE;
  return { x: midX, y: midY, k, shape: piece.map(([px, py]) => [(px - midX) / k, (py - midY) / k]) };
}

export const PLACES = PIECES.map(placeOf);

const SAME_CORNER = 0.02;
const meets = (first, second) => distance(first, second) < SAME_CORNER;

export function sharedWall(first, second) {
  const others = edgesOf(PIECES[second]);
  const touches = ([from, to]) => others.some(([start, end]) => (
    (meets(from, end) && meets(to, start)) || (meets(from, start) && meets(to, end))
  ));
  return edgesOf(PIECES[first]).find(touches) ?? null;
}

export function pieceAt(point) {
  return PIECES.findIndex((piece) => holds(piece, point));
}
