import { mix, mixPoint } from './springs.js';

const STEPS_PER_SECOND = 240;
const NEARLY = 1e-9;

const jointOf = (rate) => ({ x: 0, y: 0, dx: 0, dy: 0, rate });

function pull(joint, [left, top], { damping, seconds }) {
  const { rate } = joint;
  const brake = 2 * damping * rate;
  joint.dx += (rate * rate * (left - joint.x) - brake * joint.dx) * seconds;
  joint.dy += (rate * rate * (top - joint.y) - brake * joint.dy) * seconds;
  joint.x += joint.dx * seconds;
  joint.y += joint.dy * seconds;
}

function link(joint, before, length) {
  const [dx, dy] = [joint.x - before.x, joint.y - before.y];
  const share = length / Math.max(NEARLY, Math.hypot(dx, dy));
  joint.x = before.x + dx * share;
  joint.y = before.y + dy * share;
}

function lift(joint, { at, up }) {
  const under = (at[0] - joint.x) * up[0] + (at[1] - joint.y) * up[1];
  if (under <= 0) return;
  joint.x += up[0] * under;
  joint.y += up[1] * under;
}

function keepSpeed(joint, from, { seconds, fastest }) {
  const [dx, dy] = [joint.x - from[0], joint.y - from[1]];
  const speed = Math.hypot(dx, dy) / seconds;
  const share = Math.min(1, fastest / Math.max(NEARLY, speed)) / seconds;
  joint.dx = dx * share;
  joint.dy = dy * share;
}

function moveJoint({ joints, damping, length, fastest }, place, { goal, seconds, ground }) {
  const joint = joints[place];
  const from = [joint.x, joint.y];
  pull(joint, goal, { damping, seconds });
  if (ground) lift(joint, ground);
  link(joint, joints[place - 1], length);
  if (ground) lift(joint, ground);
  keepSpeed(joint, from, { seconds, fastest });
}

function show({ joints, points }) {
  joints.forEach(({ x: left, y: top }, i) => { [points[i][0], points[i][1]] = [left, top]; });
}

function lay(strip, rest) {
  strip.joints.forEach((joint, i) => Object.assign(joint, { x: rest[i][0], y: rest[i][1], dx: 0, dy: 0 }));
  strip.last = rest.map((point) => [...point]);
  show(strip);
}

function step(strip, { seconds, rest, ground }) {
  const count = Math.max(1, Math.round(seconds * STEPS_PER_SECOND));
  const from = strip.last ?? rest;
  for (let i = 1; i <= count; i++) {
    const goals = rest.map((point, place) => mixPoint(from[place], point, i / count));
    [strip.joints[0].x, strip.joints[0].y] = goals[0];
    for (let place = 1; place < goals.length; place++) moveJoint(strip, place, { goal: goals[place], seconds: seconds / count, ground });
  }
  strip.last = rest.map((point) => [...point]);
  show(strip);
}

export function createCloth({ links, length, root, tip, damping, fastest = Infinity }) {
  const joints = Array.from({ length: links + 1 }, (_, i) => jointOf(mix(root, tip, i / links)));
  const strip = { joints, points: joints.map(() => [0, 0]), damping, fastest, length: length / links, last: null };
  return {
    points: strip.points,
    lay: (rest) => lay(strip, rest),
    step(seconds, rest, ground = null) {
      if (seconds > 0) step(strip, { seconds, rest, ground });
    },
  };
}
