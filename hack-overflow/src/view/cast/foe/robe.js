import { mix } from '../springs.js';

export const TIP = { x: 0, y: -0.61 };
export const TAILS = [{ x: 0.43, y: 0.42 }, { x: 0.02, y: 0.53 }, { x: -0.43, y: 0.42 }];
export const GAPS = [{ x: 0.23, y: 0.23 }, { x: -0.21, y: 0.23 }];
const CHEEK = { x: 0.33, y: -0.47 };
const NECK = { x: 0.3, y: -0.14 };
const FOLD = { x: 0.31, y: -0.03 };
const SHOULDER = { x: 0.43, y: 0.05 };
const SIDE = { x: 0.4, y: 0.23 };
const RAGGED = { along: 0.3, deep: 0.75 };

export function restShape() {
  const [tip, ...tails] = [TIP, ...TAILS].map(({ x: left, y: top }) => [left, top]);
  return { tip, tails, gaps: GAPS.map(({ x: left, y: top }) => [left, top]), sway: 0 };
}

function traceEdge(ctx, from, to) {
  ctx.quadraticCurveTo(mix(from[0], to[0], RAGGED.along), mix(from[1], to[1], RAGGED.deep), to[0], to[1]);
}

function traceTongue(ctx, from, to) {
  ctx.quadraticCurveTo(mix(to[0], from[0], RAGGED.along), mix(to[1], from[1], RAGGED.deep), to[0], to[1]);
}

function traceHem(ctx, { tails, gaps }) {
  for (let i = 0; i < gaps.length; i++) {
    traceEdge(ctx, tails[i], gaps[i]);
    traceTongue(ctx, gaps[i], tails[i + 1]);
  }
}

export function traceRobe(ctx, shape) {
  const { tip, tails, sway } = shape;
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1]);
  ctx.quadraticCurveTo(CHEEK.x, CHEEK.y, NECK.x, NECK.y);
  ctx.quadraticCurveTo(FOLD.x, FOLD.y, SHOULDER.x, SHOULDER.y);
  ctx.quadraticCurveTo(SIDE.x + sway, SIDE.y, tails[0][0], tails[0][1]);
  traceHem(ctx, shape);
  ctx.quadraticCurveTo(sway - SIDE.x, SIDE.y, -SHOULDER.x, SHOULDER.y);
  ctx.quadraticCurveTo(-FOLD.x, FOLD.y, -NECK.x, NECK.y);
  ctx.quadraticCurveTo(-CHEEK.x, CHEEK.y, tip[0], tip[1]);
  ctx.closePath();
}

const middleOf = (from, bend, to) => [(from.x + to.x) / 2 / 2 + bend.x / 2, (from.y + to.y) / 2 / 2 + bend.y / 2];
const mirrored = ({ x: left, y: top }, side) => ({ x: left * side, y: top });

function sidePoints({ tip, tails, sway }, side) {
  const tail = side > 0 ? tails[0] : tails.at(-1);
  const bend = mirrored(SIDE, side);
  return [
    middleOf({ x: tip[0], y: tip[1] }, mirrored(CHEEK, side), mirrored(NECK, side)),
    [SHOULDER.x * side, SHOULDER.y],
    middleOf(mirrored(SHOULDER, side), { x: bend.x + sway, y: bend.y }, { x: tail[0], y: tail[1] }),
  ];
}

export const outlineOf = (shape) => [shape.tip, ...shape.tails, ...sidePoints(shape, 1), ...sidePoints(shape, -1)];
