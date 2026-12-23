import { TURN } from '../../view/room/trace.js';
import { keeperWithin } from './reach.js';
const REACH = 0.62;
const near = keeperWithin(REACH);
const REST_LOW = 0.42;
const REST_END = 0.02;
const DRAG = 0.5;
const BEAT = { upper: 0.14, lower: 0.08, spot: 0.08, drop: 0.06 };
const HEAD = { crown: { x: 0.21, y: -0.64 }, neck: { x: 0.13, y: -0.33 } };
const UPPER = { rise: { x: 0.36, y: -0.39 }, tip: { x: 0.61, y: -0.21 }, edge: { x: 0.57, y: -0.04 }, corner: { x: 0.44, y: 0.04 } };
const CUT = { under: { x: 0.31, y: 0 }, deep: { x: 0.15, y: 0 }, over: { x: 0.46, y: 0.11 } };
const LOWER = { lift: 0.05, under: { x: 0.28, y: 0.52 }, waist: 0.32, sag: 0.02, side: { x: 0.13, y: 0.41 } };
const ANTENNA = { root: { x: 0.02, y: -0.57 }, over: { x: 0.26, y: -0.75 }, end: { x: 0.45, y: -0.43 }, under: { x: 0.21, y: -0.42 } };
const SPOT = { x: 0.39, y: -0.16, ring: 0.095, line: 0.045, dot: 0.038 };
const foldOf = ({ still, calm, wave }) => (still || calm ? 0 : (1 - Math.cos(wave)) / 2);
function headOf({ tip }, side) {
const lean = tip[0] / 2;
const at = ({ x: out, y: down }, share = 1) => near(side * out + lean * share, down);
return [[at(HEAD.crown, 2), at(HEAD.neck)]];
}
function upperOf(shape, side, { x: out, y: down }) {
const fold = foldOf(shape);
const lag = (shape.tails[1][0] - REST_END) * DRAG;
const sag = ((shape.tails[0][1] + shape.tails[2][1]) / 2 - REST_LOW) * DRAG;
return near(side * (out - BEAT.upper * fold) + lag, down + BEAT.drop * fold + sag);
}
function upperWing(shape, side) {
const at = (point) => upperOf(shape, side, point);
const still = ({ x: out, y: down }) => near(side * out, down);
return [
[at(UPPER.rise), at(UPPER.tip)],
[at(UPPER.edge), at(UPPER.corner)],
[at(CUT.under), still(CUT.deep)],
];
}
function lowerWing(shape, side) {
const { tails, gaps } = shape;
const hand = side > 0 ? 0 : 1;
const tail = tails[hand * 2];
const gap = gaps[hand];
const inward = BEAT.lower * foldOf(shape) * side;
const end = near(tail[0] - inward, tail[1] - LOWER.lift);
const over = near(side * CUT.over.x - inward, CUT.over.y);
return [
[over, end],
[near(side * LOWER.under.x, LOWER.under.y), near(gap[0] * LOWER.waist, gap[1] + LOWER.sag)],
[near(side * LOWER.side.x, LOWER.side.y), near(...tails[1])],
];
}
const sideOf = (shape, side) => [...headOf(shape, side), ...upperWing(shape, side), ...lowerWing(shape, side)];
const curve = (ctx, [left, top], [endLeft, endTop]) => ctx.quadraticCurveTo(left, top, endLeft, endTop);
function trace(ctx, shape) {
const crown = near(...shape.tip);
const right = sideOf(shape, 1);
const left = sideOf(shape, -1);
ctx.beginPath();
ctx.moveTo(...crown);
for (const [bend, end] of right) curve(ctx, bend, end);
for (let i = left.length - 1; i >= 0; i--) curve(ctx, left[i][0], i ? left[i - 1][1] : crown);
ctx.closePath();
}
const middleOf = (from, bend, to) => [0, 1].map((axis) => (from[axis] + to[axis]) / 2 / 2 + bend[axis] / 2);
function sidePoints(shape, side) {
const [[crown, neck], [, tip], [edge, corner], , [, tail]] = sideOf(shape, side);
return [middleOf(near(...shape.tip), crown, neck), tip, middleOf(tip, edge, corner), tail];
}
const outline = (shape) => [shape.tip, shape.tails[1], ...sidePoints(shape, 1), ...sidePoints(shape, -1)];
function traceAntennae(ctx, { tip }) {
const lean = tip[0] / 2;
const at = ({ x: out, y: down }, side) => near(side * out + lean, down);
const root = at(ANTENNA.root, 1);
ctx.moveTo(...at(ANTENNA.end, -1));
curve(ctx, at(ANTENNA.over, -1), root);
curve(ctx, at(ANTENNA.over, 1), at(ANTENNA.end, 1));
curve(ctx, at(ANTENNA.under, 1), root);
curve(ctx, at(ANTENNA.under, -1), at(ANTENNA.end, -1));
}
function traceRounds(ctx, shape, radius) {
const out = SPOT.x + (BEAT.upper - BEAT.spot) * foldOf(shape);
for (let side = -1; side <= 1; side += 2) {
const [left, top] = upperOf(shape, side, { x: out, y: SPOT.y });
ctx.moveTo(left + radius, top);
ctx.arc(left, top, radius, 0, TURN);
}
}
function wear(ctx, shape, rim) {
ctx.save();
ctx.beginPath();
traceRounds(ctx, shape, SPOT.ring);
ctx.strokeStyle = rim;
ctx.lineWidth = SPOT.line;
ctx.stroke();
ctx.beginPath();
traceRounds(ctx, shape, SPOT.dot);
traceAntennae(ctx, shape);
ctx.fillStyle = rim;
ctx.fill();
ctx.restore();
}
export const MOTH = { trace, outline, wear, face: { top: -0.12, size: 1, hole: false } };
