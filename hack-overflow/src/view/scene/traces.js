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

function buildGroups(Path2D) {
  const random = seeded(hashText('traces'));
  const groups = new Map();
  for (const row of rowsOf()) {
    const sector = sectorAt(row.side, row.top);
    if (!groups.has(sector)) groups.set(sector, { wires: new Path2D(), pads: new Path2D() });
    addTrace(groups.get(sector), routeOf(random, row));
  }
  return groups;
}

function isComplete(sector, solved) {
  const rooms = ROOMS.filter((room) => room.sector === sector);
  return rooms.length > 0 && rooms.every((room) => solved.includes(room.id));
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

export function createTraces(win) {
  let groups = null;
  return function draw({ ctx, stage, state }) {
    const { width } = stage.size;
    if (width / stage.camera.s < 2 * (HALF_WIDTH + ROOM_BESIDE)) return;
    groups ??= buildGroups(win.Path2D);
    for (const [sector, group] of groups) {
      const lit = isComplete(sector, state.board.solved);
      const colour = lit ? sectorColour(sector) : COLOURS.edge;
      drawGroup(ctx, group, { colour, alpha: lit ? LOOK.lit : LOOK.dim, pads: lit ? LOOK.litPads : LOOK.dim });
    }
  };
}
