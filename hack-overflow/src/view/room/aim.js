import { COLOURS } from '../palette.js';
import { drawCross, stroke, traceCircle, traceLine } from './trace.js';

const AIM = { width: 0.1, dash: 0.28, gap: 0.2, speed: 4, end: 0.3 };
const CROSS = { reach: 0.24, width: 0.15, edge: 0.14 };

export function aimOf(room, look) {
  const aiming = look.live && look.aim && !room.dash && !room.over;
  if (!aiming) return { preview: null, cancel: false };
  return { preview: look.aim.cancel ? null : look.aim.preview, cancel: look.aim.cancel };
}

function colourOf({ hits, gains, bursts }) {
  if (hits.length) return COLOURS.red;
  return gains.length || bursts.length ? COLOURS.ink : COLOURS.pale;
}

function drawEnd(ctx, at, { colour, idle }) {
  if (idle && colour === COLOURS.pale) {
    drawCross(ctx, at, { ...CROSS, colour });
    return;
  }
  traceCircle(ctx, at, AIM.end);
  stroke(ctx, colour, AIM.width);
}

export function drawAimLines({ ctx, time }, preview) {
  if (!preview) return;
  const colour = colourOf(preview);
  for (const path of preview.paths) {
    ctx.setLineDash([AIM.dash, AIM.gap]);
    ctx.lineDashOffset = -time * AIM.speed;
    traceLine(ctx, path.from, path.to);
    stroke(ctx, colour, AIM.width);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    drawEnd(ctx, path.to, { colour, idle: preview.idle });
  }
}
