import { pressureOf } from '../../core/room.js';
import { COLOURS } from '../palette.js';
import { fill, stroke, traceCircle, traceLine } from './trace.js';

const BEAM = { fade: 0.32, thin: 0.3, width: 0.35 };
const HURT = { fade: 2.4, size: 2.2, ring: 1.2, width: 0.16, dim: 0.7 };
const CULPRITS = { foe: { name: 'null', tint: COLOURS.red }, spider: { name: 'mite' } };
const BAR_RATE = 12;

function stepMarks(marks, seconds) {
  for (const beam of marks.beams) beam.left -= seconds;
  marks.beams = marks.beams.filter((beam) => beam.left > 0);
  if (marks.hurt) marks.hurt.left -= seconds;
  if (marks.hurt?.left <= 0) marks.hurt = null;
}

function stepBars(bars, room, seconds) {
  for (const foe of room.foes) {
    const pressure = pressureOf(room, foe);
    const shown = bars.get(foe) ?? pressure;
    bars.set(foe, shown + (pressure - shown) * Math.min(1, seconds * BAR_RATE));
  }
}

function drawBeams(ctx, beams) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const beam of beams) {
    ctx.globalAlpha = Math.min(1, beam.left / BEAM.fade);
    traceLine(ctx, beam.from, beam.to);
    stroke(ctx, beam.colour, BEAM.width * Math.min(1, beam.left / BEAM.thin));
  }
  ctx.restore();
}

function drawHurt({ ctx, sprites }, hurt) {
  if (!hurt) return;
  const alpha = Math.min(1, hurt.left * HURT.fade);
  const { name, tint } = CULPRITS[hurt.by];
  const [left, top] = hurt.at;
  traceCircle(ctx, hurt.at, HURT.ring);
  fill(ctx, COLOURS.bg, alpha * HURT.dim);
  ctx.globalAlpha = alpha;
  stroke(ctx, COLOURS.red, HURT.width);
  ctx.globalAlpha = 1;
  sprites.draw(ctx, name, { x: left, y: top, size: HURT.size, alpha, tint });
}

export function createMarks() {
  const byRoom = new WeakMap();
  const bars = new WeakMap();
  const marksOf = (room) => {
    if (!byRoom.has(room)) byRoom.set(room, { beams: [], hurt: null });
    return byRoom.get(room);
  };
  return {
    addBeam: (room, beam) => marksOf(room).beams.push(beam),
    setHurt(room, hurt) {
      marksOf(room).hurt = hurt;
    },
    barOf: (foe) => bars.get(foe) ?? 0,
    step(room, seconds) {
      stepMarks(marksOf(room), seconds);
      stepBars(bars, room, seconds);
    },
    drawBeams: (ctx, room) => drawBeams(ctx, marksOf(room).beams),
    drawHurt: (pen, room) => drawHurt(pen, marksOf(room).hurt),
  };
}
