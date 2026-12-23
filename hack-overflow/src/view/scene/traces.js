import { BOARD, pieceAt } from '../../core/board.js';
import { ROOMS } from '../../core/levels.js';
import { hashText, seeded } from '../../core/random.js';
import { COLOURS, sectorColour } from '../palette.js';
import { TURN } from './pen.js';

const HALF_WIDTH = Math.max(...BOARD.map((corner) => corner[0]));
const HALF_HEIGHT = Math.max(...BOARD.map((corner) => corner[1]));
const CUT = HALF_WIDTH - Math.min(...BOARD.filter((corner) => corner[1] === HALF_HEIGHT).map((corner) => Math.abs(corner[0])));
const ROWS = { gap: 1, far: 34, probe: 0.4 };
const RUN = { least: 1.2, more: 2.6, lane: 0.28, lanes: 3 };
const PAD = { chance: 0.45, least: 1.5, more: 7, radius: 0.09, foot: 0.06 };
const LOOK = { width: 0.045, dim: 0.55, lit: 0.42, litPads: 0.6 };
const ROOM_BESIDE = 1.2;
const SIDES = [-1, 1];

const edgeAt = (top) => HALF_WIDTH - Math.max(0, Math.abs(top) - (HALF_HEIGHT - CUT));

function sectorAt(side, top) {
  const piece = pieceAt([side * (edgeAt(top) - ROWS.probe), top]);
  return ROOMS[piece]?.sector ?? -1;
}

function routeOf(random, { side, top }) {
  const reach = random() < PAD.chance ? PAD.least + random() * PAD.more : ROWS.far;
  const route = [[edgeAt(top), top]];
  while (route.at(-1)[0] < edgeAt(top) + reach) {
    const [left, from] = route.at(-1);
    const along = left + RUN.least + random() * RUN.more;
    const lane = top + (Math.floor(random() * RUN.lanes) - 1) * RUN.lane;
    route.push([along, from], [along + Math.abs(lane - from), lane]);
  }
  return route.map((corner) => [corner[0] * side, corner[1]]);
}

function addTrace({ wires, pads }, route) {
  wires.moveTo(...route[0]);
  for (const corner of route.slice(1)) wires.lineTo(...corner);
  const [first, last] = [route[0], route.at(-1)];
  pads.moveTo(first[0] + PAD.foot, first[1]);
  pads.arc(first[0], first[1], PAD.foot, 0, TURN);
  if (Math.abs(last[0]) >= ROWS.far) return;
  pads.moveTo(last[0] + PAD.radius, last[1]);
  pads.arc(last[0], last[1], PAD.radius, 0, TURN);
}

function rowsOf() {
  const count = Math.floor((2 * HALF_HEIGHT) / ROWS.gap);
  const tops = Array.from({ length: count }, (_, i) => -HALF_HEIGHT + (i + 1 / 2) * ROWS.gap);
  return SIDES.flatMap((side) => tops.map((top) => ({ side, top })));
}

function buildRoutes() {
  const random = seeded(hashText('traces'));
  const groups = new Map();
  for (const row of rowsOf()) {
    const sector = sectorAt(row.side, row.top);
    if (!groups.has(sector)) groups.set(sector, []);
    groups.get(sector).push(routeOf(random, row));
  }
  return groups;
}

function litCount(sector, solved, traces) {
  const rooms = ROOMS.filter((room) => room.sector === sector);
  if (!rooms.length) return 0;
  return Math.ceil((traces * rooms.filter((room) => solved.includes(room.id)).length) / rooms.length);
}

function pathsOf(Path2D, routes) {
  const paths = { wires: new Path2D(), pads: new Path2D() };
  for (const route of routes) addTrace(paths, route);
  return paths;
}

function groupOf(kit, sector, routes) {
  const { cache, Path2D, solved } = kit;
  const count = litCount(sector, solved, routes.length);
  if (cache.get(sector)?.count !== count) {
    const [lit, dim] = [routes.slice(0, count), routes.slice(count)];
    cache.set(sector, { count, lit: pathsOf(Path2D, lit), dim: pathsOf(Path2D, dim) });
  }
  return cache.get(sector);
}

function drawGroup(ctx, { wires, pads }, look) {
  ctx.globalAlpha = look.alpha;
  ctx.strokeStyle = look.colour;
  ctx.lineWidth = LOOK.width;
  ctx.stroke(wires);
  ctx.fillStyle = look.colour;
  ctx.globalAlpha = look.pads;
  ctx.fill(pads);
  ctx.globalAlpha = 1;
}

function drawSector(ctx, sector, group) {
  drawGroup(ctx, group.dim, { colour: COLOURS.edge, alpha: LOOK.dim, pads: LOOK.dim });
  if (group.count) drawGroup(ctx, group.lit, { colour: sectorColour(sector), alpha: LOOK.lit, pads: LOOK.litPads });
}

export function createTraces(win) {
  let routes = null;
  const cache = new Map();
  return function draw(pen) {
    const { ctx, stage } = pen;
    if (stage.size.width / stage.camera.s < 2 * (HALF_WIDTH + ROOM_BESIDE)) return;
    routes ??= buildRoutes();
    const kit = { cache, Path2D: win.Path2D, solved: pen.solved ?? pen.state.board.solved };
    for (const [sector, list] of routes) drawSector(ctx, sector, groupOf(kit, sector, list));
  };
}
