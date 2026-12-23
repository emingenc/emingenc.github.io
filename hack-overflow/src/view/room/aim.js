import { COLOURS } from '../palette.js';
import { stroke, traceCircle, traceLine } from './trace.js';

const AIM = { width: 0.1, dash: 0.28, gap: 0.2, speed: 4, end: 0.3 };

export function drawAimLines({ ctx, time }, preview) {
  if (!preview) return;
  const colour = preview.hits.length ? COLOURS.red : COLOURS.ink;
  for (const path of preview.paths) {
    ctx.setLineDash([AIM.dash, AIM.gap]);
    ctx.lineDashOffset = -time * AIM.speed;
    traceLine(ctx, path.from, path.to);
    stroke(ctx, colour, AIM.width);
    ctx.setLineDash([]);
    traceCircle(ctx, path.to, AIM.end);
    ctx.stroke();
  }
}
