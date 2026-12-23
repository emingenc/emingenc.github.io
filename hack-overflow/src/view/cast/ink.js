import { COLOURS } from '../palette.js';
import { traceShape } from '../room/trace.js';
import { mix } from './springs.js';
import { moved, unitOf, wayTo } from './ways.js';

const HEX = 16;
const RAMP_STEPS = 12;
const CASED = 0.7;

const channelsOf = (colour) => colour.match(/[\da-f]{2}/gi).map((pair) => parseInt(pair, HEX));

export function mixColour(from, to, done) {
  const [first, second] = [channelsOf(from), channelsOf(to)];
  const mixed = first.map((value, i) => Math.round(value + (second[i] - value) * done));
  return `rgb(${mixed.join(',')})`;
}

export function createRamp(from, to) {
  const ramp = Array.from({ length: RAMP_STEPS + 1 }, (_, i) => mixColour(from, to, i / RAMP_STEPS));
  return (done) => ramp[Math.round(Math.max(0, Math.min(1, done)) * RAMP_STEPS)];
}

export function traceSoft(ctx, points) {
  const last = points.at(-1);
  ctx.beginPath();
  ctx.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length];
    ctx.quadraticCurveTo(point[0], point[1], (point[0] + next[0]) / 2, (point[1] + next[1]) / 2);
  });
  ctx.closePath();
}

export function traceBones(ctx, points) {
  ctx.beginPath();
  points.forEach(([left, top], i) => (i ? ctx.lineTo(left, top) : ctx.moveTo(left, top)));
}

function addWedge(ctx, [from, to], wide) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / length / 2, dx / length / 2];
  ctx.moveTo(from[0] + nx * wide[0], from[1] + ny * wide[0]);
  ctx.lineTo(to[0] + nx * wide[1], to[1] + ny * wide[1]);
  ctx.lineTo(to[0] - nx * wide[1], to[1] - ny * wide[1]);
  ctx.lineTo(from[0] - nx * wide[0], from[1] - ny * wide[0]);
  ctx.closePath();
}

function drawCasing(ctx, joints, width) {
  const [before, tip] = [joints[joints.length - 2], joints.at(-1)];
  const end = [before[0] + (tip[0] - before[0]) * CASED, before[1] + (tip[1] - before[1]) * CASED];
  Object.assign(ctx, { lineCap: 'round', lineJoin: 'round', strokeStyle: COLOURS.bg, lineWidth: width });
  traceBones(ctx, [...joints.slice(0, -1), end]);
  ctx.stroke();
}

export function drawLimb(ctx, joints, { widths, colour, casing }) {
  if (casing) drawCasing(ctx, joints, widths[1] + casing);
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 1; i < joints.length; i++) addWedge(ctx, [joints[i - 1], joints[i]], [widths[i - 1], widths[i]]);
  ctx.fill();
}

export function drawTube(ctx, joints, { width, colour, casing }) {
  if (casing) drawCasing(ctx, joints, width + casing);
  Object.assign(ctx, { lineCap: 'round', lineJoin: 'round', strokeStyle: colour, lineWidth: width });
  traceBones(ctx, joints);
  ctx.stroke();
}

function edgeOf(points, { root, tip }, side) {
  const last = points.length - 1;
  return points.map((point, i) => {
    const [dx, dy] = unitOf(wayTo(points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]));
    return moved(point, [-dy, dx], (side * mix(root, tip, i / last)) / 2);
  });
}

export function drawRibbon(ctx, points, look) {
  const [left, right] = [edgeOf(points, look, 1), edgeOf(points, look, -1).reverse()];
  traceSoft(ctx, [left[0], ...left, left.at(-1), right[0], ...right, right.at(-1)]);
  ctx.fillStyle = look.colour;
  ctx.fill();
}

export function drawShell(ctx, { shell, rim, width }) {
  Object.assign(ctx, { fillStyle: shell, strokeStyle: rim, lineWidth: width, lineJoin: 'round' });
  ctx.fill();
  ctx.stroke();
}

export function onlyInside(ctx, shape, draw) {
  ctx.save();
  traceShape(ctx, shape);
  ctx.clip();
  draw();
  ctx.restore();
}

export const useBodyFrame = (ctx, { at, way, up }) => ctx.transform(way[0], way[1], up[0], up[1], at[0], at[1]);
