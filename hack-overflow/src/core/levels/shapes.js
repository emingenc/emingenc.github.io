import { box, ngon } from '../geometry.js';

const TOP = -Math.PI / 2;

const HALL = { width: 10.6, height: 12 };

const POLYGONS = {
  hex: { sides: 6, rx: 6, ry: 6.7 },
  flat: { sides: 6, rx: 6.2, ry: 6.8, turn: 0 },
  oct: { sides: 8, rx: 6.2, ry: 7, halfStep: true },
  gem: { sides: 4, rx: 6.6, ry: 7.6 },
  round: { sides: 16, rx: 6, ry: 6.6 },
  penta: { sides: 5, rx: 6.3, ry: 6.9 },
  hept: { sides: 7, rx: 6.2, ry: 6.8 },
};

const DRAWN = {
  trap: [{ x: -3.2, y: -6.2 }, { x: 3.2, y: -6.2 }, { x: 6.1, y: 6.2 }, { x: -6.1, y: 6.2 }],
  house: [{ x: 0, y: -7 }, { x: 5.6, y: -2.6 }, { x: 5.6, y: 6 }, { x: -5.6, y: 6 }, { x: -5.6, y: -2.6 }],
  kite: [{ x: 0, y: -7.2 }, { x: 6, y: -1.4 }, { x: 0, y: 6.8 }, { x: -6, y: -1.4 }],
};

function polygon({ sides, rx, ry, turn = TOP, halfStep = false }) {
  return ngon(sides, [rx, ry], halfStep ? turn + Math.PI / sides : turn);
}

const eachOf = (table, shapeOf) => Object.fromEntries(Object.entries(table).map(([name, row]) => [name, shapeOf(row)]));

export const SHAPES = {
  box: box(HALL.width, HALL.height),
  ...eachOf(POLYGONS, polygon),
  ...eachOf(DRAWN, (corners) => corners.map(({ x, y }) => [x, y])),
};
