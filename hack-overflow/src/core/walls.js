import { centerOf, distance, edgesOf } from './geometry.js';

const SHORT_WALL = 1e-6;
const known = new WeakMap();

function inwardWall([from, to], center) {
  const length = distance(from, to);
  let normal = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
  let depth = (center[0] - from[0]) * normal[0] + (center[1] - from[1]) * normal[1];
  if (depth < 0) {
    normal = [-normal[0], -normal[1]];
    depth = -depth;
  }
  return { from, normal, depth };
}

function makeWalls(shape) {
  const center = centerOf(shape);
  const long = edgesOf(shape).filter(([from, to]) => distance(from, to) >= SHORT_WALL);
  return long.map((edge) => inwardWall(edge, center));
}

export function wallsOf(shape) {
  if (!known.has(shape)) known.set(shape, makeWalls(shape));
  return known.get(shape);
}

export const gapTo = ({ from, normal }, [left, top]) => (left - from[0]) * normal[0] + (top - from[1]) * normal[1];
