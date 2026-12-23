import { roomById } from '../../core/levels.js';
import { COLOURS } from '../palette.js';
import { iconScale } from './icons.js';
import { clamp, outline, paint, TURN } from './pen.js';

const PARTS = ['plan', 'breach', 'lines'];
const DIM = '#35557f';
const WIDE = 900;
const SMALL = { wide: 10, gap: 3 };
const LARGE = { wide: 14, gap: 4 };
const LIGHT = { gap: 0.18, seconds: 0.26, swell: 0.5 };
const SHAPE = { corners: 10, notch: 0.48, wide: 1.902, drop: 0.095, up: -0.25, plate: 0.88 };
const STAR = Array.from({ length: SHAPE.corners }, (_, i) => {
  const angle = (i / SHAPE.corners + SHAPE.up) * TURN;
  const radius = i % 2 ? SHAPE.notch : 1;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius + SHAPE.drop];
});

const freshOf = ({ earned, stars }) => PARTS.filter((part) => stars[earned.id][part] && !earned.before[part]);

const sinceLit = ({ age, calm }, place) => (calm ? LIGHT.seconds : age - (place + 1) * LIGHT.gap);

function lookOf(memory, board, { id, part }) {
  const { earned, stars } = board;
  if (earned?.id !== id) return [stars[id][part], 1];
  if (memory.age === null) return [earned.before[part], 1];
  const place = freshOf(board).indexOf(part);
  if (place < 0) return [stars[id][part], 1];
  const since = sinceLit(memory, place);
  return [since >= 0, 1 + Math.sin(clamp(since / LIGHT.seconds) * Math.PI) * LIGHT.swell];
}

function drawRow({ ctx, stage, state }, memory, { id, alpha }) {
  const { wide, gap } = stage.size.width < WIDE ? SMALL : LARGE;
  const step = wide + gap;
  const half = (PARTS.length * step + gap) / 2;
  ctx.globalAlpha = SHAPE.plate * alpha;
  ctx.fillStyle = COLOURS.bg;
  ctx.fillRect(-half, -wide / 2 - gap, 2 * half, wide + 2 * gap);
  PARTS.forEach((part, i) => {
    const [lit, size] = lookOf(memory, state.board, { id, part });
    const radius = (wide / SHAPE.wide) * size;
    outline(ctx, STAR.map(([px, py]) => [(i - 1) * step + px * radius, py * radius]));
    paint(ctx, lit ? COLOURS.amber : DIM, alpha);
  });
}

function drawStars(pen, memory, shut) {
  const { ctx, stage, state } = pen;
  if (state.mode === 'room') return;
  for (const id of state.board.solved) {
    const room = roomById(id);
    const { pixel, alpha } = iconScale(pen, room);
    if (id === shut || alpha <= 0) continue;
    stage.useFrame(room);
    ctx.save();
    ctx.scale(pixel, pixel);
    drawRow(pen, memory, { id, alpha });
    ctx.restore();
  }
}

function stepStars(memory, seconds, { state: { board, mode }, shut }) {
  const { earned } = board;
  if (!earned) Object.assign(memory, { age: null, rung: 0 });
  if (!earned || mode !== 'board' || earned.id === shut) return;
  memory.age = memory.age === null ? 0 : memory.age + seconds;
  while (memory.rung < freshOf(board).length && sinceLit(memory, memory.rung) >= 0) {
    memory.ring?.(memory.rung);
    memory.rung += 1;
  }
}

export function createStars(calm) {
  const memory = { calm, age: null, rung: 0, ring: null };
  return {
    step: (seconds, now) => stepStars(memory, seconds, now),
    draw: (pen, shut) => drawStars(pen, memory, shut),
    chime: (ring) => { memory.ring = ring; },
  };
}
