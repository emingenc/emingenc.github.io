import { COLOURS } from '../palette.js';
import { drawCross, stroke, traceCircle, traceLine } from './trace.js';
const AIM = { width: 0.1, dash: 0.28, gap: 0.2, speed: 4, end: 0.3, clear: 1.2 };
const CROSS = { reach: 0.24, width: 0.15, edge: 0.14 };
export function aimOf(room, look) {
const aiming = look.live && look.aim && !room.dash && !room.over;
if (!aiming) return { preview: null, cancel: false };
return { preview: look.aim.cancel ? null : look.aim.preview, cancel: look.aim.cancel };
}
function colourOf({ hits, bites, gains, bursts, mark, power }) {
if (hits.length || bites.length) return COLOURS.red;
return gains.length || bursts.length || mark || power ? COLOURS.ink : COLOURS.pale;
}
function drawEnd(ctx, at, { colour, idle }) {
if (idle && colour === COLOURS.pale) {
drawCross(ctx, at, { ...CROSS, colour });
return;
}
traceCircle(ctx, at, AIM.end);
stroke(ctx, colour, AIM.width);
}
export function offBody(from, to) {
const [across, down] = [to[0] - from[0], to[1] - from[1]];
const part = Math.min(1, AIM.clear / (Math.hypot(across, down) || 1));
return [from[0] + across * part, from[1] + down * part];
}
export function drawAimLines({ ctx, time }, preview) {
if (!preview) return;
const colour = colourOf(preview);
for (const path of preview.paths) {
ctx.setLineDash([AIM.dash, AIM.gap]);
ctx.lineDashOffset = -time * AIM.speed;
traceLine(ctx, offBody(path.from, path.to), path.to);
stroke(ctx, colour, AIM.width);
ctx.setLineDash([]);
ctx.lineDashOffset = 0;
drawEnd(ctx, path.to, { colour, idle: preview.idle });
}
}
