import { COLOURS } from '../../palette.js';
import { TURN, stroke, traceCrown } from '../../room/trace.js';
import { createRamp } from '../ink.js';
import { mix } from '../springs.js';
import { kindOf, lookFor } from './kinds.js';
import { pressOf } from './press.js';
import { leanOf } from './rig.js';
import { REST } from './robe.js';
import { isWhite } from './states.js';
import { drawArms, drawNumber } from './worn.js';
const NIGHT = '#05070d';
const HOLE = '#010206';
const TINT = 0.56;
const RIM = 0.07;
const STUNG = 0.85;
const CASING = 0.17;
const FACE = { top: -0.47, wide: 0.24, brow: -0.37, middle: -0.17, chin: -0.02, turn: 0.035 };
const EDGE = { width: 0.04, shade: 0.5 };
const CREASE = { high: 0.06, inward: 0.7, width: 0.04, shade: 0.4 };
const EYE = { apart: 0.11, high: -0.2, wide: 0.053, tall: 0.085, slant: 0.6, look: 0.055, nod: 0.035, shown: 0.5, dark: 1.9 };
const LID = { shut: 0.3, half: 0.5 };
const PUDDLE = { base: 0.46, wide: 0.5, tall: 0.14 };
const ICON = { high: 1.16, middle: 0.04, eyes: 1.3, rim: 0.09 };
const CROWN = { sits: 0.09, half: 0.3, edge: 0.12 };
const ramps = new Map();
const gaze = { left: 0, top: EYE.high, open: 1, size: 1, round: 0, apart: EYE.apart };
const STILL_EYES = { open: 1, aside: 0 };
const WIDE = { press: 0.45, lunge: 0.3, round: 0.7, lift: 0.08, apart: 0.035 };
const STRETCH = { along: 0.16, across: 0.1 };
const MOUTH = { high: 0.07, wide: 0.23, tall: 0.17, rim: 0.05, drop: 0.36, broad: 0.06, least: 0.25 };
const FANG = { apart: 0.085, half: 0.042, long: 0.11, side: 0.06, inset: 0.1 };
export function clothsOf(colour) {
if (!ramps.has(colour)) ramps.set(colour, createRamp(colour, COLOURS.ice));
return ramps.get(colour);
}
export function lookOf(rig, { rim, clothAt }) {
const kind = lookFor(rig);
return { rim: kind.colour ?? rim, cloth: clothAt(rig.slow.value), kind };
}
function fillCloth(ctx, cloth) {
ctx.fillStyle = NIGHT;
ctx.fill();
ctx.save();
ctx.globalAlpha *= TINT;
ctx.fillStyle = cloth;
ctx.fill();
ctx.restore();
}
export function drawCloth(ctx, shape, { rim, cloth, kind }) {
kind.trace(ctx, shape);
ctx.lineJoin = 'round';
ctx.strokeStyle = COLOURS.bg;
ctx.lineWidth = CASING;
ctx.stroke();
fillCloth(ctx, cloth);
ctx.strokeStyle = rim;
ctx.lineWidth = shape === REST ? ICON.rim : RIM;
ctx.stroke();
}
function drawFaint(ctx, rim, { width, shade }) {
ctx.save();
ctx.globalAlpha *= shade;
ctx.strokeStyle = rim;
ctx.lineWidth = width;
ctx.lineCap = 'round';
ctx.stroke();
ctx.restore();
}
function drawCreases(ctx, { gaps }, rim) {
ctx.beginPath();
for (let i = 0; i < gaps.length; i++) {
const left = gaps[i][0];
ctx.moveTo(left, gaps[i][1]);
ctx.quadraticCurveTo(left, CREASE.high, left * CREASE.inward, CREASE.high);
}
drawFaint(ctx, rim, CREASE);
}
export function drawHole(ctx, rim, { turn, jaw = 0 }) {
const { top, brow, middle } = FACE;
const [wide, chin] = [FACE.wide + MOUTH.broad * jaw, FACE.chin + MOUTH.drop * jaw];
ctx.beginPath();
ctx.moveTo(turn, top);
ctx.quadraticCurveTo(turn + wide, brow, turn + wide, middle);
ctx.quadraticCurveTo(turn, chin, turn - wide, middle);
ctx.quadraticCurveTo(turn - wide, brow, turn, top);
ctx.closePath();
ctx.fillStyle = HOLE;
ctx.fill();
drawFaint(ctx, rim, EDGE);
}
function drawEyes(ctx, colour = COLOURS.ink) {
const { left, top, open, size, round, apart } = gaze;
const isShut = open < LID.shut;
const tall = EYE.tall * (isShut ? open : 1) * size;
const [wide, slant] = [mix(EYE.wide, EYE.tall, round) * size, EYE.slant * (1 - round)];
const lid = isShut ? -TURN / 2 / 2 : (LID.half - open) * (TURN / 2);
ctx.fillStyle = colour;
for (let side = -1; side <= 1; side += 2) {
ctx.beginPath();
ctx.ellipse(left + side * apart, top, wide, tall, side * slant, lid, TURN / 2 - lid);
ctx.fill();
}
}
function drawPuddle(ctx, { foe, risen }, colour) {
ctx.save();
ctx.translate(foe.x, foe.y);
ctx.globalAlpha *= 1 - risen;
ctx.fillStyle = colour;
ctx.beginPath();
ctx.ellipse(0, PUDDLE.base, PUDDLE.wide, PUDDLE.tall, 0, 0, TURN);
ctx.fill();
ctx.restore();
}
function growFromHem(ctx, risen) {
ctx.translate(0, PUDDLE.base);
ctx.scale(1, risen);
ctx.translate(0, -PUDDLE.base);
}
function stretchToHero(ctx, { toHero, lunge }) {
if (!lunge) return;
const axis = Math.atan2(toHero[1], toHero[0]);
ctx.rotate(axis);
ctx.scale(1 + STRETCH.along * lunge, 1 - STRETCH.across * lunge);
ctx.rotate(-axis);
}
function comeDown(ctx, { drop, grow }) {
ctx.translate(0, -drop);
ctx.scale(grow, grow);
}
export function useFoeFrame(ctx, rig) {
const { foe, normal, along, across, shift, states } = rig;
const axis = Math.atan2(normal[1], normal[0]);
ctx.translate(foe.x, foe.y);
if (rig.drop) comeDown(ctx, rig);
else if (rig.press) ctx.transform(...pressOf(rig));
ctx.translate(shift[0], shift[1]);
stretchToHero(ctx, states);
ctx.rotate(axis);
ctx.scale(along, across);
ctx.rotate(-axis);
ctx.rotate(leanOf(rig));
ctx.translate(0, rig.bob);
ctx.scale(states.size, states.size);
if (rig.risen < 1 && rig.risen > 0) growFromHem(ctx, rig.risen);
}
function traceMaw(ctx, open) {
const [wide, tall] = [MOUTH.wide * open, MOUTH.tall * open];
const top = MOUTH.high - tall / 2;
ctx.beginPath();
ctx.moveTo(-wide, top);
ctx.quadraticCurveTo(0, top - tall / 2, wide, top);
ctx.quadraticCurveTo(wide, top + tall * 2, 0, top + tall * 2);
ctx.quadraticCurveTo(-wide, top + tall * 2, -wide, top);
ctx.closePath();
}
function traceFangs(ctx, open) {
const top = MOUTH.high - (MOUTH.tall * open) / 2 - FANG.inset * FANG.apart;
const bottom = MOUTH.high + MOUTH.tall * open * (1 + 1 / 2) - FANG.inset * FANG.apart;
ctx.beginPath();
for (let side = -1; side <= 1; side += 2) {
traceFang(ctx, { left: side * FANG.apart, top, way: 1 });
traceFang(ctx, { left: side * FANG.side, top: bottom, way: -1 });
}
}
function traceFang(ctx, { left, top, way }) {
ctx.moveTo(left - FANG.half, top);
ctx.lineTo(left, top + way * FANG.long);
ctx.lineTo(left + FANG.half, top);
}
function drawMouth(ctx, rim, open) {
if (open < MOUTH.least) return;
traceMaw(ctx, open);
ctx.fillStyle = HOLE;
ctx.fill();
ctx.strokeStyle = rim;
ctx.lineWidth = MOUTH.rim;
ctx.stroke();
traceFangs(ctx, open);
ctx.fillStyle = COLOURS.ink;
ctx.fill();
}
function aimEyes({ lookX, lookY, open, states }) {
const { press, lunge } = states;
const strike = Math.max(0, lunge);
gaze.left = lookX.value * EYE.look;
gaze.top = EYE.high + lookY.value * EYE.nod - WIDE.lift * strike;
gaze.open = open;
gaze.size = 1 + WIDE.press * press + WIDE.lunge * strike;
gaze.round = Math.min(1, WIDE.round * press);
gaze.apart = EYE.apart + WIDE.apart * strike;
}
export function useFace(ctx, { face }) {
ctx.translate(0, face.top);
ctx.scale(face.size, face.size);
}
function drawFace(ctx, rig, { rim, kind }) {
const strike = Math.max(0, rig.states.lunge);
ctx.save();
useFace(ctx, kind);
if (kind.face.hole) drawHole(ctx, rim, { turn: rig.lookX.value * FACE.turn, jaw: strike });
drawMouth(ctx, rim, strike);
if (rig.risen >= EYE.shown) {
aimEyes(rig);
drawEyes(ctx);
}
ctx.restore();
}
function drawRobe(ctx, rig, look) {
const { rim, kind } = look;
drawCloth(ctx, rig, look);
if (kind.wear) kind.wear(ctx, rig, rim);
else drawCreases(ctx, rig, rim);
drawArms(ctx, rim, rig.states.fold.value);
drawFace(ctx, rig, look);
}
function drawGhost(ctx, rig, look) {
const { kind } = look;
if (kind.face.eyes) {
kind.wear(ctx, rig);
kind.face.eyes(ctx, rig);
} else drawRobe(ctx, rig, look);
if (isWhite(rig)) drawStung(ctx, rig, kind);
}
function drawStung(ctx, rig, kind) {
ctx.save();
ctx.globalAlpha *= STUNG;
ctx.fillStyle = COLOURS.ink;
if (kind.flash) kind.flash(ctx, rig);
else {
kind.trace(ctx, rig);
ctx.fill();
}
ctx.restore();
}
export function drawGaze(ctx, look) {
Object.assign(gaze, { apart: EYE.apart }, look);
drawEyes(ctx);
}
export function drawFoeBody(ctx, rig, ink) {
if (rig.risen < 1) drawPuddle(ctx, rig, ink.rim);
if (rig.risen <= 0) return;
ctx.save();
useFoeFrame(ctx, rig);
drawGhost(ctx, rig, lookOf(rig, ink));
ctx.restore();
drawNumber(ctx, rig);
}
export function drawFoeEyes(ctx, rig) {
if (rig.risen < EYE.shown) return;
ctx.save();
useFoeFrame(ctx, rig);
const kind = lookFor(rig);
if (kind.face.eyes) kind.face.eyes(ctx, rig);
else drawDarkEyes(ctx, rig, kind);
ctx.restore();
}
function drawDarkEyes(ctx, rig, kind) {
useFace(ctx, kind);
aimEyes(rig);
gaze.size *= EYE.dark;
gaze.apart *= EYE.dark;
drawEyes(ctx);
}
function drawCrown(ctx, kind, colour) {
const head = Math.min(...kind.outline(REST).map(([, top]) => top));
traceCrown(ctx, [0, head + CROWN.sits], CROWN.half);
stroke(ctx, NIGHT, CROWN.edge);
ctx.fillStyle = colour;
ctx.fill();
}
function inSmall(ctx, { at, size, sector, alpha = 1 }, draw) {
ctx.save();
ctx.globalAlpha *= alpha;
ctx.translate(at[0], at[1]);
ctx.scale(size / ICON.high, size / ICON.high);
ctx.translate(0, ICON.middle);
draw(kindOf(sector));
ctx.restore();
}
export function drawSign(ctx, { paper, ...place }) {
inSmall(ctx, place, (kind) => {
kind.trace(ctx, REST);
ctx.fillStyle = COLOURS.bg;
ctx.fill();
useFace(ctx, kind);
Object.assign(gaze, { apart: EYE.apart, left: 0, top: EYE.high, open: 1, size: ICON.eyes, round: 0 });
drawEyes(ctx, paper);
});
}
export function drawIcon(ctx, { colour, crown, eyes = STILL_EYES, ...place }) {
inSmall(ctx, place, (kind) => {
drawCloth(ctx, REST, { rim: colour, cloth: colour, kind });
kind.wear?.(ctx, REST, colour);
useFace(ctx, kind);
if (kind.face.hole) drawHole(ctx, colour, { turn: eyes.aside * FACE.turn });
drawGaze(ctx, { left: eyes.aside * EYE.look, top: EYE.high, open: eyes.open, size: ICON.eyes, round: 0 });
if (crown) drawCrown(ctx, kind, colour);
});
}
