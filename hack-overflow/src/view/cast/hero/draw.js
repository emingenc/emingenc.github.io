import { COLOURS, powerColour } from '../../palette.js';
import { TURN, traceCircle } from '../../room/trace.js';
import { createRamp, drawLimb, drawRibbon, drawShell, drawTube, mixColour, traceBones, traceSoft, useBodyFrame } from '../ink.js';
import { hold, mix, mixPoint } from '../springs.js';
import { moved, wayTo } from '../ways.js';
import { coatOutline, drawOutline, hoodOutline, toeOf } from './figure.js';
import { drawInPixels } from './pixels.js';
import { GROWN } from './poses.js';
const LOOKS = {
hero: {
line: COLOURS.ink,
rim: createRamp(COLOURS.teal, COLOURS.ink), cloth: '#0d6a62', fold: '#19d3b0', limb: createRamp('#0c6f66', '#15b89b'), pixel: createRamp('#0f8f7f', COLOURS.teal),
},
twin: {
line: '#d9ccff',
rim: createRamp(COLOURS.violet, COLOURS.ink), cloth: '#43328c', fold: '#8a72e8', limb: createRamp('#46389a', '#7a60d6'), pixel: createRamp('#6250b8', COLOURS.violet),
},
};
const FACE_COLOUR = '#04070d';
const RIM = 0.06;
const LIMB = { arm: 0.1, leg: 0.12, casing: 0.07, hand: 0.066, foot: 0.13 };
const SCARF = { root: 0.15, tip: 0.05, knot: 0.1 };
const POWER_SCARF = { wider: 0.1, dark: 0.7, tip: 0.8, rate: 0.55, long: 0.2, thin: 0.55 };
const SEAM = { width: 0.032, drop: 0.05 };
const OPENING = { ahead: 0.09, high: -0.03, thin: 0.13, front: 0.19, tall: 0.17, line: 0.03 };
const EYES = { ahead: 0.13, side: 0.09, high: -0.02, wide: 0.042, tall: 0.072, shut: 0.14, slant: 0.3 };
const BLADE = { least: 0.05, glow: 0.15, core: 0.065 };
const LIGHT = { reach: 0.95, width: 0.22, least: 0.04, parts: 12 };
const nearness = (ahead) => (1 + ahead) / 2;
function drawWallLight(ctx, { wall, place, lit }, colour) {
if (lit < LIGHT.least) return;
const turns = Array.from({ length: LIGHT.parts + 1 }, (_, i) => (Math.PI * i) / LIGHT.parts);
const points = turns.map((turn) => wall.pointAt(place - Math.cos(turn) * LIGHT.reach * lit));
drawLimb(ctx, points, { widths: turns.map((turn) => LIGHT.width * Math.sin(turn)), colour, casing: 0 });
}
function dot(ctx, at, { radius, colour }) {
ctx.fillStyle = colour;
traceCircle(ctx, at, radius);
ctx.fill();
}
function drawArm(ctx, { root, joint, tip }, { colour, light }) {
drawTube(ctx, [root, joint, tip], { width: LIMB.arm, colour, casing: LIMB.casing });
dot(ctx, tip, { radius: LIMB.hand, colour: light });
}
function drawLeg(ctx, leg, { pose, colour }) {
drawTube(ctx, [leg.root, leg.joint, leg.tip], { width: LIMB.leg, colour, casing: LIMB.casing });
drawTube(ctx, [leg.tip, toeOf(leg, pose)], { width: LIMB.foot, colour, casing: 0 });
}
function drawCoat(ctx, pose, look) {
traceSoft(ctx, coatOutline(pose));
drawShell(ctx, { shell: look.cloth, rim: look.rim, width: RIM });
const seam = (point) => moved(point, pose.trunk.way, SEAM.width * 2 * pose.ahead);
traceBones(ctx, [seam(pose.points.neck), seam(moved(pose.points.hip, pose.trunk.up, SEAM.drop))]);
Object.assign(ctx, { strokeStyle: look.fold, lineWidth: SEAM.width });
ctx.stroke();
}
function drawBlade(ctx, { points }, colour) {
if (Math.hypot(...wayTo(points.grip, points.tip)) < BLADE.least) return;
ctx.lineCap = 'round';
traceBones(ctx, [points.grip, points.tip]);
for (const [strokeStyle, lineWidth] of [[colour, BLADE.glow], [COLOURS.ink, BLADE.core]]) {
Object.assign(ctx, { strokeStyle, lineWidth });
ctx.stroke();
}
}
function drawFace(ctx, { face: { ahead, open }, gaze, blinks }, look) {
const { thin, front, tall, line } = OPENING;
ctx.beginPath();
ctx.ellipse(OPENING.ahead * ahead, OPENING.high, mix(thin, front, open), tall, 0, 0, TURN);
drawShell(ctx, { shell: FACE_COLOUR, rim: look.fold, width: line });
ctx.fillStyle = COLOURS.ink;
for (const side of [-1, 1]) {
ctx.beginPath();
const left = EYES.ahead * ahead + side * EYES.side * open + gaze[0];
ctx.ellipse(left, EYES.high + gaze[1], EYES.wide, EYES.tall * (blinks ? EYES.shut : 1), -side * EYES.slant, 0, TURN);
ctx.fill();
}
}
function drawHead(ctx, pose, look) {
ctx.save();
useBodyFrame(ctx, pose.crown);
traceSoft(ctx, hoodOutline(pose));
drawShell(ctx, { shell: look.cloth, rim: look.rim, width: RIM });
drawFace(ctx, pose, look);
ctx.restore();
}
const darkColours = new Map();
function darkOf(name) {
if (!darkColours.has(name)) darkColours.set(name, mixColour(powerColour(name), COLOURS.bg, POWER_SCARF.dark));
return darkColours.get(name);
}
function scarfLook({ scarf, calm, time }, rim) {
if (!scarf.steps) return { ...SCARF, colour: rim, lit: false, band: null };
const wide = 1 + POWER_SCARF.wider * scarf.steps;
return {
root: SCARF.root * wide, tip: SCARF.tip * wide, knot: SCARF.knot * wide, lit: scarf.ready,
colour: scarf.ready ? powerColour(scarf.worn) : darkOf(scarf.worn),
band: scarf.ready && !calm ? (time * POWER_SCARF.rate) % 1 : null,
};
}
function pointAlong(tail, done) {
const place = hold(done, 0, 1) * (tail.length - 1);
const before = Math.min(tail.length - 2, Math.floor(place));
return mixPoint(tail[before], tail[before + 1], place - before);
}
function drawBand(ctx, tail, { root, tip, band }) {
const head = band * (1 + POWER_SCARF.long);
traceBones(ctx, [pointAlong(tail, head - POWER_SCARF.long), pointAlong(tail, head)]);
Object.assign(ctx, { lineCap: 'round', strokeStyle: COLOURS.ink, lineWidth: mix(root, tip, hold(head, 0, 1)) * POWER_SCARF.thin });
ctx.stroke();
}
function drawScarf(ctx, tails, scarf) {
for (const tail of tails) drawRibbon(ctx, tail, scarf);
if (!scarf.lit) return;
ctx.beginPath();
for (const [left, top] of tails.map((tail) => tail.at(-1))) {
ctx.moveTo(left, top);
ctx.arc(left, top, scarf.tip * POWER_SCARF.tip, 0, TURN);
}
ctx.fillStyle = COLOURS.ink;
ctx.fill();
if (scarf.band !== null) drawBand(ctx, tails[0], scarf);
}
function drawBody(ctx, pose, look) {
const { limbs, tails, ahead, points } = pose;
const near = nearness(ahead);
const shade = (part) => ({ pose, colour: look.limb(part), light: look.rim });
const armed = () => {
drawBlade(ctx, pose, look.rim);
drawArm(ctx, limbs.grip, shade(near));
};
const free = () => drawArm(ctx, limbs.palm, shade(1 - near));
const [far, close] = ahead > 0 ? [free, armed] : [armed, free];
drawScarf(ctx, tails, look.scarf);
drawOutline(ctx, pose, look.line);
far();
drawLeg(ctx, limbs.left, shade(1 - near));
drawLeg(ctx, limbs.right, shade(near));
drawCoat(ctx, pose, look);
close();
dot(ctx, points.neck, { radius: look.scarf.knot, colour: look.scarf.colour });
drawHead(ctx, pose, look);
}
function sized(ctx, { at: [left, top], size }, draw) {
ctx.save();
ctx.translate(left, top);
ctx.scale(size, size);
ctx.translate(-left, -top);
draw();
ctx.restore();
}
function drawMoved(ctx, pose, look) {
const draw = () => drawBody(ctx, pose, look);
ctx.save();
if (pose.shift) ctx.translate(...pose.shift);
sized(ctx, { at: pose.held, size: GROWN }, () => {
if (pose.whole < 1) drawInPixels(ctx, pose, { draw, colourOf: look.pixel });
else sized(ctx, pose, draw);
});
ctx.restore();
}
export function drawHero(ctx, body, pose) {
const colours = LOOKS[body.who];
const rim = colours.rim(pose.pale);
const look = { ...colours, rim, scarf: scarfLook(body, rim) };
ctx.save();
ctx.globalAlpha = 1;
drawWallLight(ctx, { wall: body.wall, place: body.place, lit: pose.lit * pose.whole }, look.rim);
drawMoved(ctx, pose, look);
ctx.restore();
}
