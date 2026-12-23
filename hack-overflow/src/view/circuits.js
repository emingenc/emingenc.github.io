import { centerOf, distance, sideOf } from '../core/geometry.js';
import { seeded } from '../core/random.js';

const GRID = { step: 0.5, tries: 420, reach: 9, margin: 0.7, row: 1000 };
const TRACE = { least: 3, range: 8, turnChance: 0.34, leftChance: 0.5, left: 1, right: 7, ways: 8, straight: 4 };
const PAD = { lone: 0.12, end: 0.2 };
const SEED = { start: 7, factor: 31 };
const DX = [1, 1, 0, -1, -1, -1, 0, 1];
const DY = [0, 1, 1, 1, 0, -1, -1, -1];

function wallsOf(shape) {
  const center = centerOf(shape);
  return shape.map((from, i) => {
    const line = { from, to: shape[(i + 1) % shape.length] };
    return { line, inward: Math.sign(sideOf(line, center)), length: distance(line.from, line.to) };
  });
}

function createGrid(shape, seed) {
  const walls = wallsOf(shape);
  const used = new Set();
  const keyOf = (i, j) => i * GRID.row + j;
  const depth = GRID.step * GRID.margin;
  const isInside = (point) => !walls.some((wall) => (sideOf(wall.line, point) * wall.inward) / wall.length < depth);
  const isUsed = (i, j) => used.has(keyOf(i, j));
  return {
    random: seeded(seed),
    isUsed,
    isFree: (i, j) => !isUsed(i, j) && isInside([i * GRID.step, j * GRID.step]),
    use: (i, j) => used.add(keyOf(i, j)),
  };
}

function stepFrom(grid, [i, j], way) {
  const [toI, toJ] = [i + DX[way], j + DY[way]];
  if (!grid.isFree(toI, toJ)) return null;
  if (way % 2 && grid.isUsed(toI, j) && grid.isUsed(i, toJ)) return null;
  return [toI, toJ];
}

function growTrace(grid, start) {
  const { random } = grid;
  let way = Math.floor(random() * TRACE.straight) * 2;
  const cells = [start];
  const length = TRACE.least + Math.floor(random() * TRACE.range);
  grid.use(...start);
  for (let made = 0; made < length; made++) {
    if (random() < TRACE.turnChance) way = (way + (random() < TRACE.leftChance ? TRACE.left : TRACE.right)) % TRACE.ways;
    const next = stepFrom(grid, cells.at(-1), way);
    if (!next) break;
    grid.use(...next);
    cells.push(next);
  }
  return cells;
}

function addTrace({ lines, pads }, cells) {
  const points = cells.map(([i, j]) => [i * GRID.step, j * GRID.step]);
  const addPad = (point, size) => pads.push({ x: point[0], y: point[1], r: GRID.step * size });
  if (points.length <= 2) {
    addPad(points[0], PAD.lone);
    return;
  }
  lines.push(points);
  addPad(points[0], PAD.end);
  addPad(points.at(-1), PAD.end);
}

export function circuitOf(shape, seed) {
  const grid = createGrid(shape, seed);
  const far = Math.ceil(GRID.reach / GRID.step);
  const circuit = { lines: [], pads: [] };
  for (let k = 0; k < GRID.tries; k++) {
    const i = Math.floor((grid.random() * 2 - 1) * far);
    const j = Math.floor((grid.random() * 2 - 1) * far);
    if (grid.isFree(i, j)) addTrace(circuit, growTrace(grid, [i, j]));
  }
  return circuit;
}

export function circuitSeed(text) {
  return [...text].reduce((seed, letter) => (seed * SEED.factor + letter.charCodeAt(0)) | 0, SEED.start);
}
