import { ROOMS } from '../../core/levels.js';
import { createRamp } from '../cast/ink.js';
import { hold, mix, smooth } from '../cast/springs.js';
import { COLOURS, FONT } from '../palette.js';
import { HUD_SECONDS, isCounted, isRolling } from './hud-motion.js';
import { write } from './pen.js';

const COUNT = { board: 34, room: 26, quiet: 0.55 };
const LOCK = { size: 0.28, half: 0.86, gap: 6, bump: 0.3 };
const WINDOW = { half: 0.5 };
const colourAt = createRamp(COLOURS.dim, COLOURS.ink);

export function boardness({ mode, flight }) {
  if (mode === 'board' || mode === 'ending') return 1;
  if (mode !== 'flight') return 0;
  const done = smooth(flight.elapsed / flight.seconds);
  if (flight.to.view === 'board') return done;
  return flight.from.view === 'board' ? 1 - done : 0;
}

const textOf = (solved) => `${solved}/${ROOMS.length}`;

const rolled = (age, rank) => smooth((age - rank * HUD_SECONDS.nextDigit) / HUD_SECONDS.roll);

function widthOf(ctx, { text, old }, age) {
  return mix(ctx.measureText(old).width, ctx.measureText(text).width, rolled(age, 0));
}

function lookOf(board, count) {
  const text = textOf(count.shown);
  const old = isRolling(count) ? textOf(count.from) : text;
  const colour = colourAt(mix(COUNT.quiet, 1, board));
  return { size: mix(COUNT.board, COUNT.room, 1 - board), colour, text, old };
}

export function countLayout({ ctx, state, edges }, { count }, { right: margin, top }) {
  const [right, middle] = [edges.right - margin, edges.top + top];
  const board = boardness(state);
  const alpha = state.run?.kernel ? board : 1;
  if (!isCounted(count) || !alpha) return { left: right };
  const look = lookOf(board, count);
  ctx.font = `${look.size}px ${FONT}`;
  const lock = look.size * LOCK.size;
  const spot = right - widthOf(ctx, look, count.age) - LOCK.gap - lock * LOCK.half;
  return { ...look, right, middle, alpha, spot, lock, left: spot - lock * LOCK.half };
}

function drawRollingChar(ctx, { char, was, done }, look) {
  const [across, middle] = look.at;
  const { width } = ctx.measureText(char);
  ctx.save();
  ctx.beginPath();
  ctx.rect(across - width, middle - look.size * WINDOW.half, width, look.size);
  ctx.clip();
  if (done < 1) write(ctx, was, { ...look, at: [across, middle - done * look.size] });
  if (done > 0) write(ctx, char, { ...look, at: [across, middle + (1 - done) * look.size] });
  ctx.restore();
}

function drawRolling(ctx, layout, age) {
  const { text, size, colour, middle } = layout;
  const old = layout.old.padStart(text.length);
  const look = { size, colour, align: 'right' };
  let across = layout.right;
  let rank = 0;
  for (let i = text.length - 1; i >= 0; i -= 1) {
    const [char, was] = [text[i], old[i]];
    const at = [across, middle];
    if (char === was) write(ctx, char, { ...look, at });
    else drawRollingChar(ctx, { char, was, done: rolled(age, rank++) }, { ...look, at });
    across -= ctx.measureText(char).width;
  }
}

export function drawCount({ ctx, view }, { count }, layout) {
  const { text, size, colour, alpha, right, middle, spot, lock } = layout;
  if (!text) return;
  ctx.globalAlpha = alpha;
  const rolls = isRolling(count);
  if (rolls && layout.old !== text) drawRolling(ctx, layout, count.age);
  else write(ctx, text, { size, colour, at: [right, middle], align: 'right' });
  const bump = rolls ? Math.sin(hold(count.age / HUD_SECONDS.roll, 0, 1) * Math.PI) : 0;
  view.padlock([spot, middle], { size: lock * (1 + LOCK.bump * bump), colour });
  ctx.globalAlpha = 1;
}
