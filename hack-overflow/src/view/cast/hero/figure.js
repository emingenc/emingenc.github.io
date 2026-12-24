import { COLOURS } from '../../palette.js';
import { TURN } from '../../room/trace.js';
import { addBones, addSoft } from '../ink.js';
import { mix } from '../springs.js';
import { moved, unitOf, wayTo } from '../ways.js';
const COAT = { shoulder: 0.12, drop: 0.05, notch: 0.12 };
const HOOD = { long: 0.27, front: 0.27, tall: 0.25, points: 14, tipAhead: -0.5, tipUp: 0.3, tipOpen: 0.06 };
const TOE = 0.09;
const LINES = { limb: 0.32, cloth: 0.2, edge: 0.14 };
export function toeOf({ joint, tip }, { stand, ahead, grounded }) {
const flying = unitOf(wayTo(joint, tip));
const flat = [stand.way[0] * ahead, stand.way[1] * ahead];
return moved(tip, [mix(flying[0], flat[0], grounded), mix(flying[1], flat[1], grounded)], TOE);
}
export function coatOutline({ points, trunk, coat: [left, right] }) {
const shoulder = (side) => moved(moved(points.neck, trunk.way, side * COAT.shoulder), trunk.up, -COAT.drop);
const [first, last] = [left.at(-1), right.at(-1)];
const middle = moved([(first[0] + last[0]) / 2, (first[1] + last[1]) / 2], trunk.up, COAT.notch);
return [shoulder(-1), ...left, first, middle, last, ...[...right].reverse(), shoulder(1)];
}
export function hoodOutline({ face: { ahead, open }, droop }) {
const wide = Math.hypot(HOOD.long * ahead, HOOD.front * open);
const tip = [HOOD.tipAhead * ahead + droop[0], HOOD.tipUp + HOOD.tipOpen * open + droop[1]];
const from = Math.atan2(tip[1], tip[0]);
const round = Array.from({ length: HOOD.points - 1 }, (_, i) => {
const angle = from + ((i + 1) / HOOD.points) * TURN;
return [Math.cos(angle) * wide, Math.sin(angle) * HOOD.tall];
});
return [tip, tip, ...round];
}
function traceLimbs(ctx, pose) {
const { grip, palm, left, right } = pose.limbs;
ctx.beginPath();
for (const { root, joint, tip } of [grip, palm]) addBones(ctx, [root, joint, tip]);
for (const leg of [left, right]) addBones(ctx, [leg.root, leg.joint, leg.tip, toeOf(leg, pose)]);
}
function traceCloth(ctx, pose) {
const { at, way, up } = pose.crown;
ctx.beginPath();
addSoft(ctx, coatOutline(pose));
addSoft(ctx, hoodOutline(pose).map(([across, high]) => moved(moved(at, way, across), up, high)));
}
function strokeRound(ctx, pose, { colour, edge }) {
Object.assign(ctx, { lineCap: 'round', lineJoin: 'round', strokeStyle: colour });
for (const [trace, width] of [[traceLimbs, LINES.limb], [traceCloth, LINES.cloth]]) {
trace(ctx, pose);
ctx.lineWidth = width + edge;
ctx.stroke();
}
}
export function drawOutline(ctx, pose, colour) {
strokeRound(ctx, pose, { colour: COLOURS.bg, edge: LINES.edge });
strokeRound(ctx, pose, { colour, edge: 0 });
}
