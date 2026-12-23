import { centerOf } from '../core/geometry.js';
export const FRONTS = { line: 1, ring: 2 };
const RUN = { least: 0.2, perUnit: 0.034, most: 0.5, past: 1.2 };
const FRESH = 1.6;
const RAGGED = 0.7;
const origins = new WeakMap();
function originOf(part, hole) {
if (!origins.has(part)) origins.set(part, hole ?? centerOf(part.shape));
return origins.get(part);
}
const isFreed = ({ slide }) => !slide[0] && !slide[1];
const depthOf = ([left, top], slide) => left * slide[0] + top * slide[1];
function headAt(age, far) {
const done = Math.min(1, age / Math.min(RUN.most, RUN.least + RUN.perUnit * far));
return (far + RUN.past) * done * (2 - done);
}
function pathOf(part, hole) {
if (isFreed(part)) {
const at = originOf(part, hole);
return { kind: FRONTS.ring, at, far: Math.max(...part.shape.map(([left, top]) => Math.hypot(left - at[0], top - at[1]))) };
}
const depths = part.shape.map((corner) => depthOf(corner, part.slide));
const line = Math.min(...depths);
return { kind: FRONTS.line, at: part.slide, line, far: Math.max(...depths) - line };
}
export function frontOf(part, age, hole) {
if (age >= RUN.most) return null;
const path = pathOf(part, hole);
const head = headAt(age, path.far);
return head >= path.far + RUN.past ? null : { ...path, head, ragged: RAGGED };
}
export function freshLight(age) {
const left = Math.max(0, 1 - age / FRESH);
return left * left * (1 + 2 * (1 - left));
}
