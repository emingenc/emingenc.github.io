import { onlyInside } from '../../view/cast/ink.js';
import { hold } from '../../view/cast/springs.js';
import { COLOURS } from '../../view/palette.js';
import { line, paint, traceLine, traceShape } from '../../view/room/trace.js';
const RIM = 0.08;
const DASH = { long: 0.28, gap: 0.2, speed: 4 };
const HEAD = { back: 0.42, half: 0.3 };
const CHEVRON = { back: 0.5 };
const SWING = { past: 1.4, ease: 3 };
const wayOf = ([left, top], [toLeft, toTop]) => {
const far = Math.hypot(toLeft - left, toTop - top);
return { far, way: [(toLeft - left) / far, (toTop - top) / far] };
};
const beside = ([left, top], [dx, dy], { along = 0, aside = 0 }) => [left + dx * along - dy * aside, top + dy * along + dx * aside];
export function rimmed(ctx, look) {
line(ctx, { ...look, colour: COLOURS.bg, width: look.width + 2 * RIM });
line(ctx, look);
}
export function drawDashes(ctx, { from, to }, { flow = 0, ...look }) {
ctx.setLineDash([DASH.long, DASH.gap]);
ctx.lineDashOffset = -flow * DASH.speed;
traceLine(ctx, from, to);
line(ctx, look);
ctx.setLineDash([]);
ctx.lineDashOffset = 0;
}
function drawShaft(ctx, { from, to }, look) {
if (look.flow !== undefined) return drawDashes(ctx, { from, to }, look);
traceLine(ctx, from, to);
line(ctx, look);
}
export function drawArrow(ctx, { from, to }, { size = 1, ...look }) {
const { far, way } = wayOf(from, to);
if (!far) return;
const back = HEAD.back * size;
if (far > back) drawShaft(ctx, { from, to: beside(to, way, { along: -back }) }, look);
const wings = [1, -1].map((side) => beside(to, way, { along: -back, aside: side * HEAD.half * size }));
traceShape(ctx, [wings[0], to, wings[1]]);
paint(ctx, look.colour, look.alpha);
}
export function chevronAt(at, way, high) {
const wing = (side) => beside(at, way, { along: -high * CHEVRON.back, aside: (side * high) / 2 });
return [wing(1), at, wing(-1)];
}
export function boxAlong(at, way, { long, deep }) {
const [ahead, aside] = [long / 2, deep / 2];
return [[-ahead, -aside], [ahead, -aside], [ahead, aside], [-ahead, aside]]
.map(([along, across]) => beside(at, way, { along, aside: across }));
}
export function drawPlate(ctx, corners, { face, edge, width, alpha = 1 }) {
traceShape(ctx, corners);
line(ctx, { colour: COLOURS.bg, width: width + 2 * RIM, alpha });
paint(ctx, face, alpha);
line(ctx, { colour: edge, width, alpha });
}
export { onlyInside as drawInside };
export function swingIn(done) {
const left = 1 - hold(done, 0, 1);
return 1 - left ** SWING.ease * (1 + SWING.past) + SWING.past * left ** (SWING.ease - 1);
}
export function createMemory(make) {
const kept = new WeakMap();
return (room) => {
if (!kept.has(room)) kept.set(room, make(room));
return kept.get(room);
};
}
