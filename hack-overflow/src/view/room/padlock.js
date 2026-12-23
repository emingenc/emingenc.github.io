import { COLOURS } from '../palette.js';
import { TURN, fill, stroke } from './trace.js';

const SHACKLE = { top: -0.42, radius: 0.52, foot: -0.05, width: 0.3 };
const BODY = { left: -0.86, top: -0.12, width: 1.72, height: 1.3, corner: 0.18 };
const KEYHOLE = { top: 0.42, radius: 0.2, slot: 0.16, depth: 0.4 };
const RISE = { from: 0.25, seconds: 0.4, ease: 3, lift: 0.1, climb: 0.3, size: 1 };
const SPOT = { alpha: 0.5, drop: 0.5, wide: 1.5, flat: 0.5 };

function drawKeyhole(ctx) {
  ctx.fillStyle = COLOURS.bg;
  ctx.beginPath();
  ctx.arc(0, KEYHOLE.top, KEYHOLE.radius, 0, TURN);
  ctx.fill();
  ctx.fillRect(-KEYHOLE.slot / 2, KEYHOLE.top, KEYHOLE.slot, KEYHOLE.depth);
}

export function drawPadlock(ctx, at, { size, colour }) {
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.arc(0, SHACKLE.top, SHACKLE.radius, Math.PI, 0);
  ctx.lineTo(SHACKLE.radius, SHACKLE.foot);
  ctx.moveTo(-SHACKLE.radius, SHACKLE.top);
  ctx.lineTo(-SHACKLE.radius, SHACKLE.foot);
  stroke(ctx, colour, SHACKLE.width);
  ctx.beginPath();
  ctx.roundRect(BODY.left, BODY.top, BODY.width, BODY.height, BODY.corner);
  ctx.fillStyle = colour;
  ctx.fill();
  drawKeyhole(ctx);
  ctx.restore();
}

export function drawRisingLock({ ctx, colour }, layer) {
  const { hole, since } = layer;
  if (!hole || since <= RISE.from) return;
  const shown = Math.min(1, (since - RISE.from) / RISE.seconds);
  const risen = 1 - (1 - shown) ** RISE.ease;
  ctx.beginPath();
  ctx.ellipse(hole[0], hole[1] + SPOT.drop, SPOT.wide * risen, SPOT.flat * risen, 0, 0, TURN);
  fill(ctx, colour, SPOT.alpha * shown);
  ctx.globalAlpha = 1;
  drawPadlock(ctx, [hole[0], hole[1] - RISE.lift - RISE.climb * risen], { size: RISE.size * risen, colour });
}
