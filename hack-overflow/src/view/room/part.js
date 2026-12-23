import { halfOf } from '../../core/geometry.js';
import { mixColour } from '../cast/ink.js';
import { COLOURS } from '../palette.js';
import { fill, stroke, traceLine, traceShape } from './trace.js';
const CORNERS = 3;
const LOOSE = { seconds: 0.34, gap: 0.25, share: 3, glow: 0.55, lip: 0.08, white: 0.55, open: 0.001, near: 0.001 };
const FLASH = { seconds: 0.18, alpha: 0.5, white: 0.45 };
const FLOW = { seconds: 1.4, fade: 0.4 };
export const FRESH_SECONDS = FLOW.seconds;
const depthOf = (slide, [left, top]) => left * slide[0] + top * slide[1];
function lineAt([sx, sy], offset) {
const from = [sx * offset, sy * offset];
return { from, to: [from[0] - sy, from[1] + sx] };
}
const past = (shape, slide, offset) => halfOf(shape, lineAt(slide, offset), -1);
const short = (shape, slide, offset) => halfOf(shape, lineAt(slide, offset), 1);
function paintShape(ctx, shape, { colour, alpha }) {
if (shape.length < CORNERS) return;
traceShape(ctx, shape);
fill(ctx, colour, alpha);
}
function edgeAt(shape, slide, offset) {
const [start, end] = shape.filter((corner) => Math.abs(depthOf(slide, corner) - offset) < LOOSE.near);
return end ? [start, end] : null;
}
function looseOf({ shape, slide }, age) {
const depths = shape.map((corner) => depthOf(slide, corner));
const line = Math.min(...depths);
const widest = Math.min(LOOSE.gap, (Math.max(...depths) - line) / LOOSE.share);
const gap = age < LOOSE.seconds ? widest * (1 - (age / LOOSE.seconds) ** CORNERS) : 0;
const isShut = gap < LOOSE.open;
return { visible: isShut ? shape : past(shape, slide, line + gap), edge: line + gap, open: isShut ? 0 : gap / widest };
}
function paintGap({ ctx, colour }, { shape, slide }, { visible, edge, open }) {
if (!open) return;
paintShape(ctx, short(shape, slide, edge), { colour, alpha: LOOSE.glow });
const lip = edgeAt(visible, slide, edge);
if (!lip) return;
traceLine(ctx, ...lip);
ctx.globalAlpha = open;
stroke(ctx, mixColour(colour, COLOURS.ink, LOOSE.white), LOOSE.lip);
ctx.globalAlpha = 1;
}
function paintFlash({ ctx, colour }, visible, age) {
const left = 1 - age / FLASH.seconds;
if (left <= 0) return;
paintShape(ctx, visible, { colour: mixColour(colour, COLOURS.ink, FLASH.white), alpha: FLASH.alpha * left * left });
ctx.globalAlpha = 1;
}
export function paintFreshPart(pen, { part, age, look }) {
const loose = part.burst ? null : looseOf(part, age);
const visible = loose ? loose.visible : part.shape;
if (!pen.clear) pen.floors.paint(visible, { ...look, flow: Math.min(1, (FLOW.seconds - age) / FLOW.fade) });
if (!loose) return;
if (!pen.clear) paintFlash(pen, visible, age);
paintGap(pen, part, loose);
}
