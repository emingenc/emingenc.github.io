import { hold } from '../../view/cast/springs.js';
import { TURN } from '../../view/room/trace.js';
const NIGHT = '#05070d';
const CHIMNEY = { top: 0.095, neck: 0.06, follow: 0.5, foot: -0.47 };
const ROOF = { side: 0.345, bend: -0.51, shoulder: -0.2 };
const WALL = { side: 0.365, low: 0.19 };
const BEAM = { side: 0.47, top: 0.18, low: 0.32, inset: 0.01, height: 0.1, shade: 0.75 };
const CATCHER = { side: 0.33, drop: 0.09, high: 0.34, deep: 0.38, tooth: 0.43 };
const ARCH = { side: 0.26, shoulder: -0.17, bend: -0.43, top: -0.43, width: 0.04 };
const HEADLAMP = { high: -0.31, radius: 0.078, ring: 0.047, width: 0.022 };
const PANE = { apart: 0.18, wide: 0.13, high: 0.065, tall: 0.09 };
const FRAME = { inner: 0.025, wide: 0.23, high: -0.24, tall: 0.25, width: 0.03, shade: 0.45 };
const LIGHT = { rate: 2.5, dark: 0.22 };
const PANES = 3;
const chimneyAt = (tip) => tip[0] * CHIMNEY.follow;
const cutHigh = (gap) => hold(gap[1] + CATCHER.drop, CATCHER.high, CATCHER.deep);
const toothLow = (tail) => Math.max(tail[1], CATCHER.tooth);
function traceRoofRight(ctx, { tip, sway }) {
const middle = chimneyAt(tip);
ctx.moveTo(middle - CHIMNEY.neck, CHIMNEY.foot);
ctx.lineTo(middle - CHIMNEY.top, tip[1]);
ctx.lineTo(middle + CHIMNEY.top, tip[1]);
ctx.lineTo(middle + CHIMNEY.neck, CHIMNEY.foot);
ctx.quadraticCurveTo(ROOF.side, ROOF.bend, ROOF.side, ROOF.shoulder);
ctx.lineTo(WALL.side + sway, WALL.low);
}
function traceBeamEnd(ctx, side, [from, to]) {
ctx.lineTo(side * BEAM.side, from);
ctx.lineTo(side * BEAM.side, to);
}
function traceCatcher(ctx, { tails, gaps }) {
ctx.lineTo(CATCHER.side, BEAM.low);
for (let i = 0; i < tails.length; i++) {
ctx.lineTo(tails[i][0], toothLow(tails[i]));
if (i < gaps.length) ctx.lineTo(gaps[i][0], cutHigh(gaps[i]));
}
ctx.lineTo(-CATCHER.side, BEAM.low);
}
function trace(ctx, shape) {
const { tip, sway } = shape;
ctx.beginPath();
traceRoofRight(ctx, shape);
traceBeamEnd(ctx, 1, [BEAM.top, BEAM.low]);
traceCatcher(ctx, shape);
traceBeamEnd(ctx, -1, [BEAM.low, BEAM.top]);
ctx.lineTo(sway - WALL.side, WALL.low);
ctx.lineTo(-ROOF.side, ROOF.shoulder);
ctx.quadraticCurveTo(-ROOF.side, ROOF.bend, chimneyAt(tip) - CHIMNEY.neck, CHIMNEY.foot);
ctx.closePath();
}
const sidePoints = (side) => [[side * ROOF.side, ROOF.shoulder], [side * BEAM.side, BEAM.top], [side * BEAM.side, BEAM.low]];
const chimneyCorners = (tip) => [-1, 1].map((side) => [chimneyAt(tip) + side * CHIMNEY.top, tip[1]]);
const outline = ({ tip, tails }) => [
...chimneyCorners(tip), ...sidePoints(1), ...sidePoints(-1), ...tails.map((tail) => [tail[0], toothLow(tail)]),
];
function drawRoofLine(ctx, rim) {
ctx.beginPath();
ctx.moveTo(-ARCH.side, ARCH.shoulder);
ctx.quadraticCurveTo(-ARCH.side, ARCH.bend, 0, ARCH.top);
ctx.quadraticCurveTo(ARCH.side, ARCH.bend, ARCH.side, ARCH.shoulder);
ctx.strokeStyle = rim;
ctx.lineWidth = ARCH.width;
ctx.lineCap = 'round';
ctx.stroke();
}
function drawDisc(ctx, radius) {
ctx.beginPath();
ctx.arc(0, HEADLAMP.high, radius, 0, TURN);
}
function drawHeadLamp(ctx, rim) {
ctx.fillStyle = rim;
drawDisc(ctx, HEADLAMP.radius);
ctx.fill();
ctx.strokeStyle = NIGHT;
ctx.lineWidth = HEADLAMP.width;
drawDisc(ctx, HEADLAMP.ring);
ctx.stroke();
}
function litCount({ time, calm, still }) {
if (calm || still) return PANES;
return 1 + (Math.floor(time * LIGHT.rate) % PANES);
}
function drawPanes(ctx, shape) {
const lit = litCount(shape);
const alpha = ctx.globalAlpha;
for (let i = 0; i < PANES; i++) {
ctx.globalAlpha = i < lit ? alpha : alpha * LIGHT.dark;
ctx.fillRect((i - 1) * PANE.apart - PANE.wide / 2, PANE.high, PANE.wide, PANE.tall);
}
ctx.globalAlpha = alpha;
}
function drawFrames(ctx, rim) {
ctx.save();
ctx.globalAlpha *= FRAME.shade;
ctx.strokeStyle = rim;
ctx.lineWidth = FRAME.width;
ctx.strokeRect(FRAME.inner, FRAME.high, FRAME.wide, FRAME.tall);
ctx.strokeRect(-FRAME.inner - FRAME.wide, FRAME.high, FRAME.wide, FRAME.tall);
ctx.restore();
}
function drawBeam(ctx) {
const half = BEAM.side - BEAM.inset;
ctx.globalAlpha *= BEAM.shade;
ctx.fillRect(-half, BEAM.top + BEAM.inset, half + half, BEAM.height);
}
function wear(ctx, shape, rim) {
ctx.save();
if (!shape.still) {
drawRoofLine(ctx, rim);
drawFrames(ctx, rim);
}
drawHeadLamp(ctx, rim);
ctx.fillStyle = rim;
drawPanes(ctx, shape);
drawBeam(ctx);
ctx.restore();
}
export const CARRIAGE = { trace, outline, wear, face: { top: 0.11, size: 1.1, hole: false } };
