import { hold, mix, mixPoint, nearestTurn, smooth } from '../springs.js';
import { placeOn } from '../wall.js';
import { along, angleOf, moved, turnWay, wayTo } from '../ways.js';

export const BODY = { spine: 0.38, neck: 0.22, foot: 0.19 };
export const BONES = { arm: 0.21, leg: 0.25 };

const SEAT = { high: 0.44, sink: 0.2, back: 0.1 };
const HEAD_AHEAD = 0.05;
const WEIGHT = { aside: 0.07, sink: 0.02, lean: 0.09 };
const HIP_BREATH = 0.35;
const ARROW = {
  tip: { behind: 0, aside: 0 },
  grip: { behind: 0.74, aside: 0 },
  head: { behind: 0.98, aside: 0.1 },
  neck: { behind: 1.13, aside: 0.02 },
  hip: { behind: 1.5, aside: 0 },
  palm: { behind: 1.5, aside: 0.24 },
  left: { behind: 1.98, aside: 0.1 },
  right: { behind: 1.9, aside: -0.09 },
};
const BENT = {
  neck: { fore: 0, aside: 0 },
  hip: { fore: 0.13, aside: -0.34 },
  head: { fore: -0.22, aside: 0.08 },
  grip: { fore: -0.42, aside: 0.16 },
  palm: { fore: -0.37, aside: -0.04 },
  left: { fore: -0.32, aside: -0.76 },
  right: { fore: -0.4, aside: -0.62 },
  tip: { fore: -0.52, aside: 0.61 },
};
const LIMP = {
  hip: { fore: 0, aside: 0 },
  neck: { fore: 0.36, aside: 0.06 },
  head: { fore: 0.52, aside: 0.2 },
  grip: { fore: 0.34, aside: -0.3 },
  palm: { fore: 0.12, aside: 0.32 },
  left: { fore: -0.42, aside: 0.16 },
  right: { fore: -0.44, aside: -0.1 },
  tip: { fore: 0.34, aside: -0.3 },
};
const LAUNCH = 0.06;
const KICK = { size: 0.07, rate: 1.1 };
const NAMES = Object.keys(ARROW);

const onAll = (pointOf) => Object.fromEntries(NAMES.map((name) => [name, pointOf(name)]));

const laidOut = (table, at, { way, side }) => (
  onAll((name) => moved(moved(at, way, table[name].fore), side, table[name].aside))
);

function trunkOf({ crouch, lean, ahead, lift, weight }) {
  const tipped = lean - WEIGHT.lean * weight;
  const aside = WEIGHT.aside * weight - SEAT.back * Math.sin(lean);
  const seat = SEAT.high - SEAT.sink * crouch - WEIGHT.sink * Math.abs(weight);
  const hip = [aside, seat + lift * HIP_BREATH];
  const spine = [Math.sin(tipped), Math.cos(tipped)];
  const neck = moved([aside, seat + lift], spine, BODY.spine);
  const head = moved(neck, spine, BODY.neck);
  return { hip, neck, head: [head[0] + HEAD_AHEAD * ahead, head[1]] };
}

export function standPoints({ wall, place, stand }, look) {
  const { hip, neck, head } = trunkOf(look);
  const grip = moved(neck, look.grip, 1);
  const inRoom = { hip, neck, head, grip, palm: moved(neck, look.palm, 1), tip: moved(grip, look.blade, 1) };
  const points = Object.fromEntries(Object.entries(inRoom).map(([name, point]) => [name, placeOn(stand, point)]));
  return { ...points, left: wall.pointAt(place - BODY.foot), right: wall.pointAt(place + BODY.foot) };
}

export function dashPoints(base, { from, dir }, { done, since, back }) {
  const side = [-dir[1] * back, dir[0] * back];
  const laid = smooth(since / LAUNCH);
  return onAll((name) => {
    const { behind, aside } = ARROW[name];
    const start = wayTo(from, base[name]);
    const far = Math.max(along(start, dir), done - behind);
    const swing = name === 'left' || name === 'right' ? KICK.size * Math.sin(done * KICK.rate) : 0;
    const off = name === 'tip' ? 0 : mix(along(start, side), aside + swing, laid);
    return moved(moved(from, dir, far), side, off);
  });
}

export const bentPoints = (at, frame) => laidOut(BENT, at, frame);

export const limpPoints = (at, frame) => laidOut(LIMP, at, frame);

export const carriedTo = (points, hip) => onAll((name) => moved(hip, wayTo(points.hip, points[name]), 1));

const spineOf = ({ hip, neck }) => angleOf(wayTo(hip, neck));

export function turnBetween(base, goal) {
  const start = spineOf(base);
  return nearestTurn(start, spineOf(goal)) - start;
}

export function airPoints(base, goal, { done, turn, tuck, rise = [0, 0] }) {
  const [start, end] = [spineOf(base), spineOf(goal)];
  const angle = mix(start, nearestTurn(start + turn, end), hold(done, 0, 1));
  const arch = Math.sin(Math.PI * hold(done, 0, 1));
  const hip = moved(mixPoint(base.hip, goal.hip, smooth(done)), rise, arch);
  const size = 1 - tuck * arch;
  return onAll((name) => {
    const first = turnWay(wayTo(base.hip, base[name]), -start);
    const last = turnWay(wayTo(goal.hip, goal[name]), -end);
    return moved(hip, turnWay(mixPoint(first, last, smooth(done)), angle), size);
  });
}

export function heldBack(last, goal, most) {
  return onAll((name) => {
    const gap = Math.hypot(...wayTo(last[name], goal[name]));
    return gap <= most ? goal[name] : mixPoint(last[name], goal[name], most / gap);
  });
}
