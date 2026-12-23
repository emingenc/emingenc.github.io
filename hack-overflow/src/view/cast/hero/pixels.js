import { seeded } from '../../../core/random.js';
import { onlyInside, useBodyFrame } from '../ink.js';
import { hold, mix } from '../springs.js';
import { moved, unitOf } from '../ways.js';

const SEED = 41;
const COUNT = 34;
const STANDING = { wide: 0.42, low: 0, high: 1.36 };
const FALLEN = { wide: 0.4, low: -0.5, high: 0.86 };
const SIZE = { least: 0.09, most: 0.17 };
const REACH = 1.2;
const STACK = { high: 0.8, wait: 0.3 };
const DRIFT = { most: 1.5, last: 0.42 };

const random = seeded(SEED);
const SQUARES = Array.from({ length: COUNT }, (_, i) => ({
  aside: random() * 2 - 1, part: (i + random()) / COUNT, size: mix(SIZE.least, SIZE.most, random()),
  drift: unitOf([random() * 2 - 1, random() * 2 - 1]), shade: random(),
}));

const inFrame = ({ at, way, up }, aside, high) => moved(moved(at, way, aside), up, high);

const belowLine = (frame, { low }, line) => [
  inFrame(frame, -REACH, low - REACH), inFrame(frame, REACH, low - REACH), inFrame(frame, REACH, line), inFrame(frame, -REACH, line),
];

function addSquare(ctx, [left, top], size) {
  ctx.fillRect(left - size / 2, top - size / 2, size, size);
}

function stackHeight({ part }, whole) {
  const left = part - whole;
  if (left > STACK.wait) return null;
  return STACK.high * hold(left / STACK.wait, 0, 1);
}

function drawStack(ctx, { whole }, colourOf) {
  for (const square of SQUARES) {
    const lift = stackHeight(square, whole);
    if (lift === null || square.part < whole - STACK.wait / 2) continue;
    ctx.fillStyle = colourOf(square.shade);
    addSquare(ctx, [square.aside * STANDING.wide, mix(STANDING.low, STANDING.high, square.part) + lift], square.size);
  }
}

function drawDrift(ctx, { whole }, colourOf) {
  for (const { aside, part, size, drift, shade } of SQUARES) {
    const gone = (part - whole) / DRIFT.last;
    if (gone <= 0 || gone >= 1) continue;
    ctx.fillStyle = colourOf(shade);
    const from = [aside * FALLEN.wide, mix(FALLEN.low, FALLEN.high, part)];
    addSquare(ctx, moved(from, drift, DRIFT.most * gone), size * (1 - gone));
  }
}

export function drawInPixels(ctx, pose, { draw, colourOf }) {
  const isBuild = pose.mode === 'build';
  const [frame, area] = isBuild ? [pose.stand, STANDING] : [pose.trunk, FALLEN];
  onlyInside(ctx, belowLine(frame, area, mix(area.low, area.high, pose.whole)), draw);
  ctx.save();
  useBodyFrame(ctx, frame);
  (isBuild ? drawStack : drawDrift)(ctx, pose, colourOf);
  ctx.restore();
}
