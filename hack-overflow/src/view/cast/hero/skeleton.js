import { fold } from '../bones.js';
import { hold } from '../springs.js';
import { moved, unitOf, wayTo } from '../ways.js';
import { BONES } from './poses.js';

const SHOULDER = { down: 0.07, wide: 0.13 };
const HIP = 0.07;
const SIDEWAYS = 1.6;

function frameOf(hand, from, to) {
  const up = unitOf(wayTo(from, to));
  return { at: from, way: [up[1] * hand, -up[0] * hand], up };
}

function tilted({ at, way, up }, angle) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return { at, way: moved([way[0] * cos, way[1] * cos], up, sin), up: moved([up[0] * cos, up[1] * cos], way, -sin) };
}

const limb = ([root, tip], { bone, bulge }) => ({ root, joint: fold(root, tip, { bone, bulge }), tip, bone });

function limbsOf(points, trunk, { hand, ahead, open }) {
  const shoulder = moved(points.neck, trunk.up, -SHOULDER.down);
  const [arm, leg] = [{ bone: BONES.arm, bulge: -ahead * hand }, { bone: BONES.leg, bulge: ahead * hand }];
  return {
    grip: limb([moved(shoulder, trunk.way, -SHOULDER.wide * open), points.grip], arm),
    palm: limb([moved(shoulder, trunk.way, SHOULDER.wide * open), points.palm], arm),
    left: limb([moved(points.hip, trunk.way, -HIP), points.left], leg),
    right: limb([moved(points.hip, trunk.way, HIP), points.right], leg),
  };
}

export const trunkOf = ({ hand, points }) => frameOf(hand, points.hip, points.neck);

export function skeletonOf(body) {
  const { hand, points, springs } = body;
  const [ahead, open] = [Math.cos(springs.yaw.value), Math.sin(springs.yaw.value)];
  const trunk = trunkOf(body);
  const straight = { ...frameOf(hand, points.neck, points.head), at: points.head };
  const crown = tilted(straight, springs.tilt.value * hold(ahead * SIDEWAYS, -1, 1));
  return { trunk, crown, limbs: limbsOf(points, trunk, { hand, ahead, open }), ahead, open };
}
