import { circuitOf } from '../circuits.js';
import { COLOURS } from '../palette.js';
import { TURN, fill, traceShape } from './trace.js';

const FLOOR = { base: '#071c26', alpha: 0.2, glow: 0.5, line: 0.085, padGain: 1.25 };
const FLOW = { alpha: 0.85, width: 0.1, dash: 0.5, gap: 4.6, speed: 5 };
const FRONT = { alpha: 0.3, wires: 0.95, line: 0.14 };

function pathsOf(win, { lines, pads }) {
  const line = new win.Path2D();
  const pad = new win.Path2D();
  for (const points of lines) {
    line.moveTo(...points[0]);
    for (const point of points.slice(1)) line.lineTo(...point);
  }
  for (const { x: left, y: top, r: radius } of pads) {
    pad.moveTo(left + radius, top);
    pad.arc(left, top, radius, 0, TURN);
  }
  return { line, pad };
}

function drawFlow(ctx, wires, { time, share }) {
  ctx.globalAlpha = FLOW.alpha * share;
  ctx.strokeStyle = COLOURS.ink;
  ctx.lineWidth = FLOW.width;
  ctx.setLineDash([FLOW.dash, FLOW.gap]);
  ctx.lineDashOffset = -time * FLOW.speed;
  ctx.stroke(wires.line);
  ctx.setLineDash([]);
}

function paintFloor(ctx, shape, look) {
  const { colour, wires, alpha = FLOOR.alpha, glow = FLOOR.glow, flowTime } = look;
  traceShape(ctx, shape);
  fill(ctx, FLOOR.base);
  fill(ctx, colour, alpha);
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = FLOOR.line;
  ctx.lineJoin = 'round';
  ctx.globalAlpha = glow;
  ctx.stroke(wires.line);
  ctx.globalAlpha = glow * FLOOR.padGain;
  ctx.fill(wires.pad);
  if (flowTime !== null) drawFlow(ctx, wires, { time: flowTime, share: Number(look.flow) });
  ctx.restore();
  ctx.globalAlpha = 1;
}

function paintFront(ctx, shape, { colour, wires }) {
  traceShape(ctx, shape);
  fill(ctx, colour, FRONT.alpha);
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = FRONT.wires;
  ctx.strokeStyle = COLOURS.ink;
  ctx.fillStyle = COLOURS.ink;
  ctx.lineWidth = FRONT.line;
  ctx.stroke(wires.line);
  ctx.fill(wires.pad);
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function createFloors(kit) {
  const cache = new Map();
  const clock = { time: 0 };
  const wiresOf = (shape, seed) => {
    if (!cache.has(seed)) cache.set(seed, pathsOf(kit.win, circuitOf(shape, seed)));
    return cache.get(seed);
  };
  return {
    wiresOf,
    step(seconds) {
      clock.time += seconds;
    },
    paint(shape, look) {
      const flowTime = look.flow && !kit.calm ? look.time ?? clock.time : null;
      paintFloor(kit.stage.ctx, shape, { ...look, flowTime });
    },
    light: (shape, look) => paintFront(kit.stage.ctx, shape, look),
  };
}
