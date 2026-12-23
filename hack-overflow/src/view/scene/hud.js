import { ROOMS } from '../../core/levels.js';
import { RULES } from '../../core/room.js';
import { COLOURS, foeColour, sectorColour } from '../palette.js';
import { circle, line, paint, write } from './pen.js';

const WORDMARK = 'HACK://OVERFLOW';
const ROW = { top: 34, left: 20, right: 20 };
const HEARTS = { left: 26, gap: 27, size: 9, emptyAlpha: 0.4, emptyWidth: 2 };
const HEART = { tip: 0.9, dip: 0.45, wide: 1.7, shoulder: 0.2, lobe: 0.9, crown: 1.3 };
const FOES = { gap: 22, alive: 25, gone: 18, goneAlpha: 0.22, clear: 4 };
const DOTS = { below: 22, gap: 12, radius: 3, live: 4, ring: 1.5 };
const COUNT = { board: 34, room: 26 };
const LOCK = { size: 0.28, half: 0.86, gap: 6 };
const MARK = { size: 30, above: 34, least: 78, clear: 10 };
const RESTART = { radius: 30, width: 5, from: -1.2, sweep: 5.2, seconds: 0.85 };
const ARROW = { front: 10, back: 8, side: 6 };

function traceHeart(ctx, [left, top], size) {
  const side = (sign) => [
    left + sign * size * HEART.wide, top - size * HEART.shoulder,
    left + sign * size * HEART.lobe, top - size * HEART.crown,
  ];
  ctx.beginPath();
  ctx.moveTo(left, top + size * HEART.tip);
  ctx.bezierCurveTo(...side(-1), left, top - size * HEART.dip);
  ctx.bezierCurveTo(...side(1).slice(2), ...side(1).slice(0, 2), left, top + size * HEART.tip);
}

const heartsOf = (layer) => layer.spec.hearts || RULES.hearts;

function drawHearts({ ctx, edges }, layer) {
  const total = heartsOf(layer);
  for (let i = 0; i < total; i += 1) {
    traceHeart(ctx, [edges.left + HEARTS.left + i * HEARTS.gap, edges.top + ROW.top], HEARTS.size);
    if (i < layer.room.hearts) paint(ctx, COLOURS.red);
    else line(ctx, { colour: COLOURS.red, width: HEARTS.emptyWidth, alpha: HEARTS.emptyAlpha });
  }
}

function foeRow({ edges }, layer, right) {
  const steps = layer.spec.foes.length - 1;
  const left = edges.left + HEARTS.left + (heartsOf(layer) - 1) * HEARTS.gap + HEARTS.size + FOES.clear;
  const end = right - FOES.clear;
  const gap = Math.min(FOES.gap, (end - left - FOES.alive) / Math.max(1, steps));
  const half = (steps * gap + FOES.alive) / 2;
  const middle = Math.min(Math.max(edges.middle, left + half), end - half);
  return { middle, gap, first: middle - (steps * gap) / 2 };
}

function drawFoes({ ctx, sprites, edges }, layer, { first, gap }) {
  const total = layer.spec.foes.length;
  const { foes } = layer.room;
  for (let i = 0; i < total; i += 1) {
    const look = foes[i] ? { size: FOES.alive, tint: foeColour(foes[i].key) } : { size: FOES.gone, tint: COLOURS.dim, alpha: FOES.goneAlpha };
    sprites.draw(ctx, 'null', { x: first + i * gap, y: edges.top + ROW.top, ...look });
  }
}

function paintDot(ctx, { at, index, run }) {
  const live = run.layers.length - 1;
  circle(ctx, at, index === live ? DOTS.live : DOTS.radius);
  if (index > live) line(ctx, { colour: COLOURS.dim, width: DOTS.ring });
  else paint(ctx, index < live ? sectorColour(run.sector) : COLOURS.ink);
}

function drawDepth({ ctx, state, edges }, middle) {
  const { run } = state;
  if (run.depth < 2) return;
  for (let index = 0; index < run.depth; index += 1) {
    const at = [middle + (index - (run.depth - 1) / 2) * DOTS.gap, edges.top + ROW.top + DOTS.below];
    paintDot(ctx, { at, index, run });
  }
}

function drawRestart({ ctx, stage }, layer) {
  if (layer.room.over !== 'lost') return;
  const [left, top] = stage.pixelOf(layer.frame, [0, 0]);
  const angle = RESTART.from + Math.min(1, layer.since / RESTART.seconds) * RESTART.sweep;
  const tip = [left + Math.cos(angle) * RESTART.radius, top + Math.sin(angle) * RESTART.radius];
  ctx.beginPath();
  ctx.arc(left, top, RESTART.radius, RESTART.from, angle);
  line(ctx, { colour: COLOURS.ink, width: RESTART.width });
  ctx.beginPath();
  ctx.moveTo(tip[0] + ARROW.front, tip[1]);
  ctx.lineTo(tip[0] - ARROW.back, tip[1] - ARROW.back);
  ctx.lineTo(tip[0] - ARROW.side, tip[1] + ARROW.front);
  paint(ctx, COLOURS.ink);
}

function drawCount({ ctx, state, edges, view }, onBoard) {
  const [right, middle] = [edges.right - ROW.right, edges.top + ROW.top];
  if (state.newcomer) return right;
  const look = onBoard ? { size: COUNT.board, colour: COLOURS.ink } : { size: COUNT.room, colour: COLOURS.dim };
  const text = `${state.board.solved.length}/${ROOMS.length}`;
  write(ctx, text, { ...look, at: [right, middle], align: 'right' });
  const size = look.size * LOCK.size;
  const at = [right - ctx.measureText(text).width - LOCK.gap - size * LOCK.half, middle];
  view.padlock(at, { size, colour: look.colour });
  return at[0] - size * LOCK.half;
}

function firstMark({ edges, roomBox }) {
  const top = Math.max(edges.top + MARK.least, roomBox.top - MARK.above);
  if (roomBox.top - top >= MARK.clear) return { at: [edges.middle, top], align: 'center' };
  return { at: [edges.right - ROW.right, edges.top + ROW.top], align: 'right' };
}

function drawWordmark(pen, onBoard) {
  const { ctx, state, edges, roomBox } = pen;
  const look = { size: MARK.size, colour: COLOURS.teal };
  if (onBoard) write(ctx, WORDMARK, { ...look, at: [edges.left + ROW.left, edges.top + ROW.top] });
  else if (state.newcomer && roomBox) write(ctx, WORDMARK, { ...look, ...firstMark(pen) });
}

export function drawHud(pen) {
  const { state } = pen;
  const onBoard = state.mode === 'board' || state.mode === 'ending';
  const right = drawCount(pen, onBoard);
  if (state.mode === 'room') {
    const layer = state.run.layers.at(-1);
    drawHearts(pen, layer);
    const row = foeRow(pen, layer, right);
    drawFoes(pen, layer, row);
    drawDepth(pen, row.middle);
    drawRestart(pen, layer);
  }
  drawWordmark(pen, onBoard);
}
