import { COLOURS } from '../../palette.js';
import { TURN } from '../../room/trace.js';
import { hold, mix } from '../springs.js';
import { drawCloth, drawGaze, drawHole, useFoeFrame } from './draw.js';
import { placeOf } from './rig.js';
import { traceRobe } from './robe.js';

const WHITE = { until: 0.03, grow: 1.12 };
const TEAR = { seconds: 0.4, far: 0.85, spin: 3.4, shrink: 0.55, calm: 0.2 };
const EYES = { hold: 0.24, pop: 0.12, size: 1.2, lift: 0.07, high: -0.2, apart: 0.15, calmHold: 0.19, calmPop: 0.06 };
const PUPIL = 0.036;
const SPARK = { reach: 0.2, core: 0.07, width: 0.055 };
const HUB = { x: 0.02, y: 0.02 };
const RAY = { inner: 0.27, outer: 1.2, middle: 0.36 };
const RAYS = [
  { at: -0.25, kink: 0.06 }, { at: -0.04, kink: -0.07 }, { at: 0.13, kink: 0.05 }, { at: 0.26, kink: -0.04 },
  { at: 0.38, kink: 0.07 }, { at: 0.54, kink: -0.06 },
];
const EDGE = 0.04;

const fromHub = (turns, reach) => [HUB.x + Math.cos(turns * TURN) * reach, HUB.y + Math.sin(turns * TURN) * reach];

function pieceOf({ at, kink }, i) {
  const next = RAYS[(i + 1) % RAYS.length];
  const end = next.at > at ? next.at : next.at + 1;
  const middle = (at + end) / 2;
  const corners = [
    [HUB.x, HUB.y], fromHub(at + kink, RAY.inner), fromHub(at, RAY.outer), fromHub(middle, RAY.outer),
    fromHub(end, RAY.outer), fromHub(end + next.kink, RAY.inner),
  ];
  const way = [Math.cos(middle * TURN), Math.sin(middle * TURN)];
  return { corners, way, centre: fromHub(middle, RAY.middle), sense: i % 2 ? -1 : 1 };
}

const PIECES = RAYS.map(pieceOf);

const eyesOf = ({ calm }) => (calm ? { held: EYES.calmHold, pop: EYES.calmPop } : { held: EYES.hold, pop: EYES.pop });

function endOf(rig) {
  const { held, pop } = eyesOf(rig);
  return Math.max(held + pop, rig.calm ? TEAR.calm : WHITE.until + TEAR.seconds);
}

export const showsBurst = (rig) => rig.burst !== null && rig.burst < endOf(rig);

export function stepBurst(rig, seconds, { calm }) {
  if (rig.burst === null) {
    Object.assign(rig, { burst: 0, calm });
    return;
  }
  rig.burst += Math.max(0, seconds);
}

function tornAt({ burst, calm }) {
  return calm ? hold(burst / TEAR.calm, 0, 1) : hold((burst - WHITE.until) / TEAR.seconds, 0, 1);
}

function flightOf({ calm }, torn) {
  const far = calm ? 0 : TEAR.far * (1 - (1 - torn) ** 2);
  return { far, spin: calm ? 0 : TEAR.spin * torn, size: calm ? 1 : 1 - TEAR.shrink * torn, alpha: 1 - torn * torn };
}

function tracePiece(ctx, { corners }) {
  ctx.beginPath();
  ctx.moveTo(corners[0][0], corners[0][1]);
  for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i][0], corners[i][1]);
  ctx.closePath();
}

function drawPiece(ctx, rig, { piece, rim }) {
  tracePiece(ctx, piece);
  ctx.clip();
  drawCloth(ctx, rig, rim);
  drawHole(ctx, rim, { turn: 0 });
  traceRobe(ctx, rig);
  ctx.clip();
  tracePiece(ctx, piece);
  ctx.strokeStyle = rim;
  ctx.lineWidth = EDGE * 2;
  ctx.stroke();
}

function drawPieces(ctx, rig, rim) {
  const torn = tornAt(rig);
  if (torn >= 1) return;
  const { far, spin, size, alpha } = flightOf(rig, torn);
  for (const piece of PIECES) {
    const { way, centre, sense } = piece;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(centre[0] + way[0] * far, centre[1] + way[1] * far);
    ctx.rotate(spin * sense);
    ctx.scale(size, size);
    ctx.translate(-centre[0], -centre[1]);
    drawPiece(ctx, rig, { piece, rim });
    ctx.restore();
  }
}

function drawWhite(ctx, rig) {
  ctx.scale(WHITE.grow, WHITE.grow);
  traceRobe(ctx, rig);
  ctx.fillStyle = COLOURS.ink;
  ctx.strokeStyle = COLOURS.ink;
  ctx.lineWidth = EDGE * 2;
  ctx.fill();
  ctx.stroke();
}

function traceSpark(ctx, left, done) {
  const reach = SPARK.reach * mix(1 / 2, 1, done);
  const core = SPARK.core * (1 - done);
  ctx.moveTo(left - reach, EYES.high);
  ctx.quadraticCurveTo(left - core, EYES.high - core, left, EYES.high - reach);
  ctx.quadraticCurveTo(left + core, EYES.high - core, left + reach, EYES.high);
  ctx.quadraticCurveTo(left + core, EYES.high + core, left, EYES.high + reach);
  ctx.quadraticCurveTo(left - core, EYES.high + core, left - reach, EYES.high);
}

function drawSparks(ctx, done, rim) {
  ctx.globalAlpha *= 1 - done * done;
  ctx.beginPath();
  traceSpark(ctx, -EYES.apart - SPARK.reach * done, done);
  traceSpark(ctx, EYES.apart + SPARK.reach * done, done);
  ctx.strokeStyle = rim;
  ctx.lineWidth = SPARK.width;
  ctx.stroke();
  ctx.fillStyle = COLOURS.ink;
  ctx.fill();
}

function drawStare(ctx) {
  drawGaze(ctx, { left: 0, top: EYES.high, open: 1, size: EYES.size, round: 1, apart: EYES.apart });
  ctx.fillStyle = COLOURS.bg;
  ctx.beginPath();
  for (let side = -1; side <= 1; side += 2) {
    ctx.moveTo(side * EYES.apart + PUPIL, EYES.high);
    ctx.arc(side * EYES.apart, EYES.high, PUPIL, 0, TURN);
  }
  ctx.fill();
}

function drawLastEyes(ctx, rig, rim) {
  const { held, pop } = eyesOf(rig);
  if (rig.burst >= held + pop) return;
  const rise = rig.calm ? 0 : EYES.lift * hold(rig.burst / held, 0, 1);
  ctx.translate(0, -rise);
  if (rig.burst < held) drawStare(ctx);
  else drawSparks(ctx, hold((rig.burst - held) / pop, 0, 1), rim);
}

export function drawBurst(ctx, rig, rims) {
  if (!showsBurst(rig)) return;
  const rim = rims(rig.slow.value);
  ctx.save();
  useFoeFrame(ctx, rig);
  if (rig.burst < WHITE.until && !rig.calm) drawWhite(ctx, rig);
  else {
    drawPieces(ctx, rig, rim);
    drawLastEyes(ctx, rig, rim);
  }
  ctx.restore();
}

export function burstPoseOf(rig) {
  const { foe, burst } = rig;
  const torn = tornAt(rig);
  const { far, alpha } = flightOf(rig, torn);
  const pieces = PIECES.map(({ way, centre }) => ({
    at: placeOf(rig, [centre[0] + way[0] * far, centre[1] + way[1] * far]), alpha: torn >= 1 ? 0 : alpha,
  }));
  const { held, pop } = eyesOf(rig);
  const eyes = { alpha: hold((held + pop - burst) / pop, 0, 1) };
  return { at: [foe.x, foe.y], burst, middle: placeOf(rig, [0, 0]), pieces, eyes };
}
