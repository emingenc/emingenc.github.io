import { FONT } from '../palette.js';
import { TURN, fill, stroke, traceCircle, traceLine, traceShape } from '../room/trace.js';

export { TURN, traceCircle as circle, traceLine as segment, traceShape as outline };

export const clamp = (value) => Math.max(0, Math.min(1, value));

export function paint(ctx, colour, alpha = 1) {
  fill(ctx, colour, alpha);
  ctx.globalAlpha = 1;
}

export function line(ctx, { colour, width, alpha = 1 }) {
  ctx.globalAlpha = alpha;
  stroke(ctx, colour, width);
  ctx.globalAlpha = 1;
}

export function write(ctx, text, { at, size, colour, align = 'left' }) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, at[0], at[1]);
}

export function boxOf(stage, frame, shape) {
  const pixels = shape.map((corner) => stage.pixelOf(frame, corner));
  const across = pixels.map((pixel) => pixel[0]);
  const down = pixels.map((pixel) => pixel[1]);
  return { left: Math.min(...across), right: Math.max(...across), top: Math.min(...down), bottom: Math.max(...down) };
}
