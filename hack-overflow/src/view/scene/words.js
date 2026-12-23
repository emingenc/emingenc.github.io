import { BOARD, BOARD_FRAME } from '../../core/board.js';
import { COLOURS, FONT } from '../palette.js';
import { TURN, boxOf, line, segment, write } from './pen.js';

const BACKING = 'rgba(7,11,20,.8)';
const HALO = 0.85;
const HINT = { size: 26, below: 34, gap: 18, least: 20, margin: 12, alpha: 0.85, pad: 8, rim: 5 };
const BUTTONS = { row: 56, side: 84 };
const BANNER = {
  beside: 200, gap: 10, pad: 12, edge: 10, title: 30, line: 24, rise: 8, drop: 22, top: 30, height: 74, below: 56,
  aboveButtons: 100,
  seconds: 4, fadeIn: 4, fadeOut: 2,
};
const GHOST = { rate: 0.55, run: 1.6, alpha: 0.6, fade: 0.6, width: 3, dash: 9, space: 8 };
const RING = { radius: 8, from: 0.55, grow: 70, alpha: 0.9, fade: 2 };

function fitted(ctx, text, { size, room }) {
  ctx.font = `${size}px ${FONT}`;
  const { width } = ctx.measureText(text);
  return width > room ? { size: Math.floor((size * room) / width), width: room } : { size, width };
}

function haloOf({ stage, state }) {
  return HALO * state.run.layers.at(-1).frame.k * stage.camera.s;
}

function hintTop(pen) {
  const { stage, edges, roomBox } = pen;
  const below = roomBox ? roomBox.bottom + haloOf(pen) + HINT.gap : boxOf(stage, BOARD_FRAME, BOARD).bottom + HINT.below;
  return Math.min(below, edges.bottom - HINT.least);
}

function bannerPlace(pen) {
  const { edges, roomBox } = pen;
  const left = roomBox.right + haloOf(pen) + BANNER.gap;
  const side = BANNER.pad + BANNER.edge;
  const room = edges.right - left - side;
  if (room >= BANNER.beside) {
    return { align: 'left', at: left, room, middle: (roomBox.top + roomBox.bottom) / 2 };
  }
  const middle = Math.min(roomBox.bottom + BANNER.below, edges.bottom - BANNER.aboveButtons);
  return { align: 'center', at: edges.middle, room: edges.right - edges.left - 2 * side, middle };
}

function paintBacking(ctx, box) {
  ctx.fillStyle = BACKING;
  ctx.fillRect(...box);
}

function bannerBox({ at, align, middle }, width) {
  const left = align === 'left' ? at : at - width / 2;
  return [left - BANNER.pad, middle - BANNER.top, width + 2 * BANNER.pad, BANNER.height];
}

export function drawBanner(pen) {
  const { ctx, state } = pen;
  const { banner } = state;
  if (!banner || state.mode !== 'room' || !pen.roomBox) return false;
  const { at, align, room, middle } = bannerPlace(pen);
  const title = fitted(ctx, banner.title, { size: BANNER.title, room });
  const words = fitted(ctx, banner.line, { size: BANNER.line, room });
  ctx.globalAlpha = Math.min(1, banner.left * BANNER.fadeOut, (BANNER.seconds - banner.left) * BANNER.fadeIn);
  paintBacking(ctx, bannerBox({ at, align, middle }, Math.max(title.width, words.width)));
  write(ctx, banner.title, { at: [at, middle - BANNER.rise], size: title.size, colour: COLOURS[banner.colour], align });
  write(ctx, banner.line, { at: [at, middle + BANNER.drop], size: words.size, colour: COLOURS.ink, align });
  ctx.globalAlpha = 1;
  return align === 'center';
}

function hintPlace(pen, { size, width }) {
  const { edges } = pen;
  const top = hintTop(pen);
  const row = edges.bottom - BUTTONS.row;
  const hidden = top + size / 2 > row && edges.middle + width / 2 > edges.right - BUTTONS.side;
  return hidden ? { top: row - HINT.rim - size / 2, raised: true } : { top, raised: false };
}

export function drawHint(pen) {
  const { ctx, state, edges } = pen;
  if (!state.hint) return;
  const { size, width } = fitted(ctx, state.hint, { size: HINT.size, room: edges.right - edges.left - 2 * HINT.margin });
  const { top, raised } = hintPlace(pen, { size, width });
  const wide = width + 2 * HINT.pad;
  if (raised) paintBacking(ctx, [edges.middle - wide / 2, top - size / 2 - HINT.rim, wide, size + 2 * HINT.rim]);
  ctx.globalAlpha = HINT.alpha;
  write(ctx, state.hint, { at: [edges.middle, top], size, colour: COLOURS.ink, align: 'center' });
  ctx.globalAlpha = 1;
}

function ghostPhase({ time, calm }) {
  const phase = (time * GHOST.rate) % 1;
  return calm ? { reach: 1, alpha: GHOST.alpha, late: 0 } : {
    reach: Math.min(1, phase * GHOST.run),
    alpha: GHOST.alpha * (1 - phase * GHOST.fade),
    late: Math.max(0, phase - RING.from),
  };
}

export function drawGhostLine(pen) {
  const { ctx, state, stage } = pen;
  if (!state.ghost || state.aim || state.mode !== 'room') return;
  const { frame, room } = state.run.layers.at(-1);
  const from = stage.pixelOf(frame, [room.hero.x, room.hero.y]);
  const target = stage.pixelOf(frame, state.ghost);
  const { reach, alpha, late } = ghostPhase(pen);
  const look = { colour: COLOURS.ink, width: GHOST.width };
  ctx.setLineDash([GHOST.dash, GHOST.space]);
  segment(ctx, from, [from[0] + (target[0] - from[0]) * reach, from[1] + (target[1] - from[1]) * reach]);
  line(ctx, { ...look, alpha });
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(target[0], target[1], RING.radius + late * RING.grow, 0, TURN);
  line(ctx, { ...look, alpha: Math.max(0, RING.alpha - late * RING.fade) });
}
