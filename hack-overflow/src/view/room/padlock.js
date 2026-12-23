import { COLOURS } from '../palette.js';
import { hold, smooth } from '../cast/springs.js';
import { TURN, fill, stroke } from './trace.js';

const SHACKLE = { top: -0.42, radius: 0.52, foot: -0.05, width: 0.3 };
const BODY = { left: -0.86, top: -0.12, width: 1.72, height: 1.3, corner: 0.18 };
const KEYHOLE = { top: 0.42, radius: 0.2, slot: 0.16, depth: 0.4 };
const OPEN = { part: 0.3, lift: 0.26, angle: 0.75, past: 2.6 };
const RISE = { from: 0.25, seconds: 0.32, ease: 3, lift: 0.1, climb: 0.3, size: 1, hop: 0.35 };
const FALL = { from: 0.57, seconds: 0.14 };
const BOUNCE = { from: 0.71, seconds: 0.2, high: 0.12, squash: 0.22 };
const GLOW = { from: 0.75, seconds: 0.3, rate: 3.2, halo: 0.4, haloAlpha: 0.3, breath: 0.6 };
const SPOT = { alpha: 0.5, drop: 0.5, wide: 1.5, flat: 0.5 };

function overshoot(done) {
  const back = done - 1;
  return 1 + back * back * ((OPEN.past + 1) * back + OPEN.past);
}

function traceShackle(ctx, lift) {
  ctx.beginPath();
  ctx.arc(0, SHACKLE.top, SHACKLE.radius, Math.PI, 0);
  ctx.lineTo(SHACKLE.radius, SHACKLE.foot + lift);
  ctx.moveTo(-SHACKLE.radius, SHACKLE.top);
  ctx.lineTo(-SHACKLE.radius, SHACKLE.foot);
}

function swingShackle(ctx, open) {
  const lift = OPEN.lift * smooth(open / OPEN.part);
  const turned = hold((open - OPEN.part) / (1 - OPEN.part), 0, 1);
  ctx.translate(SHACKLE.radius, BODY.top);
  ctx.rotate(OPEN.angle * overshoot(turned));
  ctx.translate(-SHACKLE.radius, -BODY.top);
  ctx.translate(0, -lift);
  return lift;
}

function drawShackle(ctx, { colour, open }) {
  ctx.save();
  const lift = open > 0 ? swingShackle(ctx, open) : 0;
  traceShackle(ctx, lift);
  stroke(ctx, colour, SHACKLE.width);
  ctx.restore();
}

function traceKeyhole(ctx) {
  ctx.beginPath();
  ctx.arc(0, KEYHOLE.top, KEYHOLE.radius, 0, TURN);
  ctx.fill();
  ctx.fillRect(-KEYHOLE.slot / 2, KEYHOLE.top, KEYHOLE.slot, KEYHOLE.depth);
}

export function drawPadlock(ctx, at, { size, colour, open = 0 }) {
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.scale(size, size);
  drawShackle(ctx, { colour, open });
  ctx.beginPath();
  ctx.roundRect(BODY.left, BODY.top, BODY.width, BODY.height, BODY.corner);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.fillStyle = COLOURS.bg;
  traceKeyhole(ctx);
  ctx.restore();
}

const partOf = (since, { from, seconds }) => hold((since - from) / seconds, 0, 1);

function riseOf(since) {
  const shown = partOf(since, RISE);
  const risen = 1 - (1 - shown) ** RISE.ease;
  const fallen = partOf(since, FALL) ** 2;
  const bounce = Math.sin(partOf(since, BOUNCE) * Math.PI);
  const high = RISE.climb * risen + RISE.hop * (risen - fallen) + BOUNCE.high * bounce;
  const landing = partOf(since, { from: BOUNCE.from, seconds: BOUNCE.seconds / 2 });
  return { shown, high, size: RISE.size * risen, squash: BOUNCE.squash * Math.sin(landing * Math.PI) };
}

function drawSpot({ ctx, colour }, hole, { size, shown }) {
  ctx.beginPath();
  ctx.ellipse(hole[0], hole[1] + SPOT.drop, SPOT.wide * size, SPOT.flat * size, 0, 0, TURN);
  fill(ctx, colour, SPOT.alpha * shown);
  ctx.globalAlpha = 1;
}

function glowKeyhole(ctx, at, { lit, breath }) {
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.beginPath();
  ctx.arc(0, KEYHOLE.top, GLOW.halo * breath, 0, TURN);
  fill(ctx, COLOURS.ink, GLOW.haloAlpha * lit);
  ctx.fillStyle = COLOURS.ink;
  ctx.globalAlpha = lit;
  traceKeyhole(ctx);
  ctx.restore();
}

function glowOf(since, calm) {
  if (calm) return { lit: 1, breath: 1 };
  const breath = 1 - GLOW.breath * (1 - Math.cos((since - GLOW.from) * GLOW.rate)) / 2;
  return { lit: partOf(since, GLOW), breath };
}

export function drawRisingLock({ ctx, colour, calm }, layer) {
  const { hole, since } = layer;
  if (!hole || since <= RISE.from) return;
  const rise = riseOf(calm ? Infinity : since);
  drawSpot({ ctx, colour }, hole, rise);
  const rest = [hole[0], hole[1] - RISE.lift - rise.high];
  ctx.save();
  ctx.translate(rest[0], rest[1]);
  ctx.scale(1 + rise.squash, 1 - rise.squash);
  drawPadlock(ctx, [0, 0], { size: rise.size, colour });
  if (calm || since > GLOW.from) glowKeyhole(ctx, [0, 0], glowOf(since, calm));
  ctx.restore();
}
