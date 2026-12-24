import { COLOURS, powerColour } from '../../view/palette.js';
import { stroke, traceLine } from '../../view/room/trace.js';
import { TWIN_CUT } from '../twin.js';
import { playUse } from './use.js';
const AIM = { width: 0.1, dash: 0.28, gap: 0.2, speed: 4 };
const GLOW = { left: 0.9 };
function aim({ ctx, time }, { preview: { power } }) {
ctx.setLineDash([AIM.dash, AIM.gap]);
ctx.lineDashOffset = -time * AIM.speed;
for (const { from, to } of power.lines) {
traceLine(ctx, from, to);
stroke(ctx, COLOURS.ink, AIM.width);
}
ctx.setLineDash([]);
ctx.lineDashOffset = 0;
}
function hear(scene, event) {
playUse(scene, event, TWIN_CUT.words);
const colour = powerColour(event.name);
for (const { from, to } of event.lines) scene.marks.addBeam(scene.layer.room, { ...GLOW, from, to, colour });
}
export const TWIN_CUT_VIEW = { aim, hear };
