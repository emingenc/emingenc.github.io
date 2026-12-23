import { wordScale } from '../layout.js';
import { FONT } from '../palette.js';
import { TURN, line, paint, traceCircle, traceLine, traceShape } from '../room/trace.js';

export { TURN, line, paint, traceCircle as circle, traceLine as segment, traceShape as outline };

export const clamp = (value) => Math.max(0, Math.min(1, value));

export function write(ctx, text, { at, size, colour, align = 'left' }) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, at[0], at[1]);
}

export function drawLarge(pen, draw) {
  const scale = wordScale(pen.stage.size);
  const shrunk = (box) => box && Object.fromEntries(Object.entries(box).map(([side, at]) => [side, at / scale]));
  pen.ctx.save();
  pen.ctx.scale(scale, scale);
  draw({ ...pen, scale, edges: shrunk(pen.edges), roomBox: shrunk(pen.roomBox) });
  pen.ctx.restore();
}

export function boxOf(stage, frame, shape) {
  const pixels = shape.map((corner) => stage.pixelOf(frame, corner));
  const across = pixels.map((pixel) => pixel[0]);
  const down = pixels.map((pixel) => pixel[1]);
  return { left: Math.min(...across), right: Math.max(...across), top: Math.min(...down), bottom: Math.max(...down) };
}
