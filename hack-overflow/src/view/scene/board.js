import { BOARD, BOARD_FRAME, sharedWall } from '../../core/board.js';
import { distance } from '../../core/geometry.js';
import { KERNEL, ROOMS, roomById } from '../../core/levels.js';
import { circuitSeed } from '../circuits.js';
import { COLOURS, sectorColour } from '../palette.js';
import { drawIcon } from './icons.js';
import { TURN, circle, clamp, line, outline, paint, segment } from './pen.js';
import { drawWaves } from './waves.js';

const PIECES = [...ROOMS, KERNEL];
const TONES = { board: '#050a13', closed: '#070d18', open: '#0a1626', wall: '#16273f' };
const RIM = 0.06;
const WALL = 0.14;
const SOLVED = { alpha: 0.24, glow: 0.62, flow: 4, gap: 0.5 };
const GLOW = { inset: 0.93, width: 0.32, alpha: 0.75, swing: 0.25, rate: 4 };
const BIRTH = { wait: 0.45, gap: 0.35, seconds: 0.6 };
const REVEAL = { seconds: 0.4, part: 0.8, hold: 0.5, fade: 1.4, width: 0.13 };
const KERNEL_OUTLINE = 0.9;
const LAMPS = { ring: 1.42, lit: 0.1, dark: 0.06, halo: 0.2, haloAlpha: 0.25, top: -Math.PI / 2 };
const CHIP = { size: 1.7, swing: 0.1, rate: 5, closedAlpha: 0.8 };
const HERO = { size: 1.05, ring: 0.5, drop: 0.12, width: 0.03, alpha: 0.4, aside: 0.78 };
const SELECT = { radius: 24, width: 2.5, alpha: 0.7, swing: 0.3, rate: 6 };
const REFUSED = { shake: 0.35, rate: 70, reach: 0.08, mark: 0.6, width: 0.2 };

const perimeterOf = (shape) => shape.reduce((sum, corner, i) => sum + distance(corner, shape[(i + 1) % shape.length]), 0);

function bornOf({ state, kernel }, room) {
  const { news, arrived } = state.board;
  if (room.kernel) return kernel.hidden ? 0 : clamp(kernel.age / KERNEL_OUTLINE);
  const place = news.indexOf(room.id);
  return place < 0 ? 1 : clamp((arrived - BIRTH.wait - place * BIRTH.gap) / BIRTH.seconds);
}

function statusOf(pen, room) {
  const { solved, pending, open } = pen.state.board;
  const born = bornOf(pen, room);
  return {
    solved: solved.includes(room.id), pending: pending.includes(room.id), born,
    lit: open.includes(room.id) && born > 0,
  };
}

function shakeOf({ refused, calm }, room) {
  if (calm || refused?.room !== room.id || refused.age > REFUSED.shake) return 0;
  return Math.sin(refused.age * REFUSED.rate) * REFUSED.reach * (1 - refused.age / REFUSED.shake);
}

function paintSolved(pen, room) {
  const { here, arrived } = pen.state.board;
  pen.view.floor(room.shape, {
    colour: sectorColour(room.sector), seed: circuitSeed(`${room.id}0`),
    alpha: SOLVED.alpha, glow: SOLVED.glow, flow: room.id === here && arrived < SOLVED.flow,
  });
  outline(pen.ctx, room.shape);
  line(pen.ctx, { colour: COLOURS.bg, width: SOLVED.gap });
}

function paintGlow(pen, room, { born, pending }) {
  const { ctx, time } = pen;
  const around = perimeterOf(room.shape);
  outline(ctx, room.shape.map((corner) => [corner[0] * GLOW.inset, corner[1] * GLOW.inset]));
  ctx.setLineDash([around * born, around]);
  const alpha = GLOW.alpha + GLOW.swing * Math.sin(time * GLOW.rate + room.index);
  line(ctx, { colour: sectorColour(room.sector), width: GLOW.width, alpha });
  ctx.setLineDash([]);
  if (born >= 1 && !room.kernel) drawIcon(pen, room, pending ? 'padlock' : 'ghost');
}

function paintDark(pen, room, status) {
  const { ctx } = pen;
  outline(ctx, room.shape);
  paint(ctx, status.lit ? TONES.open : TONES.closed);
  line(ctx, { colour: TONES.wall, width: WALL });
  if (status.lit) paintGlow(pen, room, status);
  else if (!room.kernel) drawIcon(pen, room, 'dot');
}

function paintRefused(pen, room) {
  const { refused, ctx } = pen;
  if (refused?.room !== room.id || refused.age > REFUSED.mark) return;
  outline(ctx, room.shape);
  line(ctx, { colour: COLOURS.red, width: REFUSED.width, alpha: 1 - refused.age / REFUSED.mark });
}

function paintPiece(pen, room) {
  const status = statusOf(pen, room);
  pen.stage.useFrame({ x: room.x + shakeOf(pen, room), y: room.y, k: room.k });
  if (status.solved) paintSolved(pen, room);
  else paintDark(pen, room, status);
  paintRefused(pen, room);
}

function doorOf(board, id) {
  const room = roomById(id);
  const walls = room.from.filter((from) => board.solved.includes(from))
    .map((from) => sharedWall(room.index, roomById(from).index));
  return walls.find(Boolean) ?? null;
}

function drawReveal({ ctx, state }, id) {
  const { board } = state;
  const wall = doorOf(board, id);
  if (!wall) return;
  const grown = Math.min(1, board.arrived / REVEAL.seconds) * REVEAL.part;
  const middle = [(wall[0][0] + wall[1][0]) / 2, (wall[0][1] + wall[1][1]) / 2];
  const towards = (corner) => [middle[0] + (corner[0] - middle[0]) * grown, middle[1] + (corner[1] - middle[1]) * grown];
  segment(ctx, towards(wall[0]), towards(wall[1]));
  const alpha = Math.max(0, 1 - Math.max(0, board.arrived - REVEAL.hold) * REVEAL.fade);
  line(ctx, { colour: COLOURS.ink, width: REVEAL.width, alpha });
}

function drawLamp({ ctx, state }, room, place) {
  const angle = LAMPS.top + (place / ROOMS.length) * TURN;
  const at = [KERNEL.x + Math.cos(angle) * LAMPS.ring, KERNEL.y + Math.sin(angle) * LAMPS.ring];
  const lit = state.board.solved.includes(room.id);
  if (lit) {
    circle(ctx, at, LAMPS.halo);
    paint(ctx, sectorColour(room.sector), LAMPS.haloAlpha);
  }
  circle(ctx, at, lit ? LAMPS.lit : LAMPS.dark);
  paint(ctx, lit ? sectorColour(room.sector) : COLOURS.edge);
}

function drawChip(pen) {
  const open = bornOf(pen, KERNEL) > 0 && pen.state.board.open.includes(KERNEL.id);
  const size = CHIP.size + (open ? CHIP.swing * Math.sin(pen.time * CHIP.rate) : 0);
  pen.sprites.draw(pen.ctx, 'kernel', { x: KERNEL.x, y: KERNEL.y, size, alpha: open ? 1 : CHIP.closedAlpha });
}

function drawHero(pen) {
  const { ctx, state } = pen;
  const room = roomById(state.board.here);
  if (state.run || room.kernel) return;
  const left = room.x - (state.board.solved.includes(room.id) ? 0 : HERO.aside);
  circle(ctx, [left, room.y + HERO.drop], HERO.ring);
  line(ctx, { colour: COLOURS.ink, width: HERO.width, alpha: HERO.alpha });
  pen.sprites.draw(ctx, 'hero-down-0', { x: left, y: room.y, size: HERO.size });
}

function drawSelected({ ctx, state, stage, time }) {
  const room = roomById(state.board.selected);
  if (!room) return;
  const pixel = 1 / stage.camera.s;
  circle(ctx, [room.x, room.y], SELECT.radius * pixel);
  const alpha = SELECT.alpha + SELECT.swing * Math.sin(time * SELECT.rate);
  line(ctx, { colour: COLOURS.ink, width: SELECT.width * pixel, alpha });
}

function paintTable(pen) {
  pen.stage.useFrame(BOARD_FRAME);
  outline(pen.ctx, BOARD);
  paint(pen.ctx, TONES.board);
  line(pen.ctx, { colour: COLOURS.edge, width: RIM });
}

export function drawBoard(pen) {
  paintTable(pen);
  for (const room of PIECES) paintPiece(pen, room);
  pen.stage.useFrame(BOARD_FRAME);
  for (const id of pen.state.board.news) drawReveal(pen, id);
  ROOMS.forEach((room, place) => drawLamp(pen, room, place));
  drawChip(pen);
  drawHero(pen);
  drawSelected(pen);
  drawWaves(pen);
}
