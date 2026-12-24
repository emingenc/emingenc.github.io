import { sizeOf } from '../../../core/room.js';
import { hold, smooth } from '../../../view/cast/springs.js';
import { landedOf } from '../../../view/cast/foe/rig.js';
import { COLOURS } from '../../../view/palette.js';
import { TURN, line } from '../../../view/room/trace.js';
import { bossIn } from '../../boss/boss.js';
import { numbers } from '../../numbers.js';
import { windOf } from '../../strike.js';
import { bossLook, bossShown, drawPart } from '../boss.js';
const BOX = numbers('121 0 106 277');
const LEGS = [
{ part: numbers('0 0 127 277'), hip: 121, side: -1 },
{ part: numbers('221 0 127 277'), hip: 227, side: 1 },
];
const BOX_MIDDLE = 119;
const NARROW = 0.86;
const WALK = { rest: 0.035, fast: 0.08, full: 2.6, beat: 0.7 };
const BOB = { high: 0.06, rate: 3 };
const WIND = { turn: 0.17, rise: 0.26 };
const STAMP = { seconds: 0.45, drop: 0.24, stretch: 0.13, turn: 0.07 };
const MASK = 0.72;
const SNAP = { delay: 0.12, seconds: 0.22, high: 1.3, grow: 0.9, fade: 3, flash: 0.16 };
const LANDED = 0.75;
const LOCKED = LANDED + SNAP.delay + SNAP.seconds;
const CLICK = [
{ seconds: 0.05, volume: 0.4, highpass: 1800, lowpass: 9000 },
{ seconds: 0.12, volume: 0.3, highpass: 100, lowpass: 900 },
];
const RING = { seconds: 0.35, from: 0.9, grow: 1.6, width: 0.14 };
const BLOW = { low: 1.3, flat: 0.32, from: 1.6, grow: 2.2, width: 0.14 };
function snapOf(rig) {
if (rig.calm) return 1;
return hold((landedOf(rig) - SNAP.delay) / SNAP.seconds, 0, 1);
}
function strikeAct({ room, calm }) {
const { wind, past } = windOf(room);
if (calm) return { wind: Math.ceil(wind), stamp: 0 };
return { wind: smooth(wind), stamp: Math.max(0, 1 - past / STAMP.seconds) ** 2 };
}
function walkOf({ room, foe, wave, calm }) {
if (calm) return 0;
const pace = Math.min(1, (foe.speed * room.heat) / WALK.full);
return (WALK.rest + WALK.fast * pace) * Math.sin(wave * WALK.beat);
}
function stanceOf(rig) {
const { wind, stamp } = strikeAct(rig);
const bob = rig.calm ? 0 : BOB.high * Math.sin(rig.time * BOB.rate);
return {
lift: stamp * STAMP.drop - wind * WIND.rise + bob,
stretch: 1 + stamp * STAMP.stretch,
walk: walkOf(rig),
turn: wind * WIND.turn - stamp * STAMP.turn,
};
}
function drawSide(ctx, picture, { leg, stance }) {
const { unit, wide, high } = picture;
const [left, top] = [leg.hip * unit - wide / 2, BOX_MIDDLE * unit - high / 2];
ctx.save();
ctx.translate(left, top + stance.lift);
ctx.rotate(stance.walk + leg.side * stance.turn);
ctx.scale(NARROW, stance.stretch);
ctx.translate(-left, -top);
drawPart(ctx, picture, leg.part);
ctx.restore();
}
function drawSpiderBody(ctx, picture) {
const stance = stanceOf(picture.rig);
for (const leg of LEGS) drawSide(ctx, picture, { leg, stance });
ctx.save();
ctx.translate(0, stance.lift);
drawPart(ctx, picture, BOX);
ctx.restore();
}
const lensAt = (rig, eyes) => {
const { lift } = stanceOf(rig);
return eyes.map((eye) => eye.map(([left, top]) => [left, top + lift]));
};
const BODY = bossLook('spider', { draw: drawSpiderBody, eyes: lensAt });
const SPIDER = { wide: 4.2, pixels: 320, rows: 277 };
const BOX_HIGH = ((BOX_MIDDLE - SPIDER.rows / 2) * SPIDER.wide) / SPIDER.pixels;
const BOX_HALF = 0.66;
const boxHigh = (rig) => BOX_HIGH + stanceOf(rig).lift;
function onBox(ctx, rig, draw) {
const done = snapOf(rig);
const left = 1 - done;
const size = sizeOf(rig.foe);
const scale = MASK * (1 + SNAP.grow * left * left);
ctx.save();
ctx.globalAlpha *= Math.min(1, done * SNAP.fade);
ctx.translate(0, (boxHigh(rig) - SNAP.high * (1 - done * done)) / size);
ctx.scale(scale, scale);
draw();
ctx.restore();
}
function flashOf(rig) {
const since = landedOf(rig) - SNAP.delay - SNAP.seconds;
return rig.calm || since < 0 ? 0 : Math.max(0, 1 - since / SNAP.flash);
}
function flashLock(ctx, rig, mask) {
const white = flashOf(rig);
if (!white) return;
ctx.save();
ctx.globalAlpha *= white;
ctx.fillStyle = COLOURS.ink;
mask.flash(ctx, rig);
ctx.restore();
}
const isOn = (rig, mask) => mask.ready() && snapOf(rig) > 0;
function traceBox(ctx, rig) {
const unit = 1 / sizeOf(rig.foe);
ctx.save();
ctx.scale(unit, unit);
ctx.beginPath();
ctx.rect(-BOX_HALF, boxHigh(rig) - BOX_HALF, 2 * BOX_HALF, 2 * BOX_HALF);
ctx.restore();
}
function flashBoth(ctx, rig, mask) {
traceBox(ctx, rig);
ctx.fill();
if (isOn(rig, mask)) onBox(ctx, rig, () => mask.flash(ctx, rig));
}
function wearBoth(ctx, rig, mask) {
BODY.wear(ctx, rig);
if (!isOn(rig, mask)) return;
onBox(ctx, rig, () => {
mask.wear(ctx, rig);
flashLock(ctx, rig, mask);
});
}
function showEyes(ctx, rig, mask) {
if (isOn(rig, mask)) onBox(ctx, rig, () => mask.face.eyes(ctx, rig));
else BODY.face.eyes(ctx, rig);
}
export function guardLook(mask) {
return {
...BODY,
load: () => {
BODY.load();
mask.load();
},
wear: (ctx, rig) => wearBoth(ctx, rig, mask),
flash: (ctx, rig) => flashBoth(ctx, rig, mask),
face: { ...BODY.face, eyes: (ctx, rig) => showEyes(ctx, rig, mask) },
};
}
function drawBlow(pen, room) {
const shown = bossShown(pen, room);
const { stamp } = strikeAct({ room, calm: pen.calm });
if (!shown || !stamp) return;
const radius = BLOW.from + BLOW.grow * (1 - stamp);
pen.ctx.beginPath();
pen.ctx.ellipse(shown[0], shown[1] + BLOW.low, radius, radius * BLOW.flat, 0, 0, TURN);
line(pen.ctx, { colour: COLOURS.pale, width: BLOW.width, alpha: stamp });
}
function drawLock(pen, room) {
const shown = bossShown(pen, room);
if (!shown || pen.calm) return;
const done = (pen.bodies.foes.get(bossIn(room)).landed() - SNAP.delay - SNAP.seconds) / RING.seconds;
if (done < 0 || done >= 1) return;
pen.ctx.beginPath();
pen.ctx.arc(shown[0], shown[1] + BOX_HIGH, RING.from + RING.grow * done, 0, TURN);
line(pen.ctx, { colour: COLOURS.ink, width: RING.width, alpha: 1 - done });
}
function hearClick({ sound, calm }, event) {
if (event.type !== 'enter') return;
for (const click of CLICK) sound.noise({ ...click, delay: calm ? 0 : LOCKED });
}
export const guardShow = () => ({
floor: (pen, { room }) => drawBlow(pen, room),
over: (pen, { room }) => drawLock(pen, room),
hear: hearClick,
});
