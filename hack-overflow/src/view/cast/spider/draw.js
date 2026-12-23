import { TURN, traceCircle } from '../../room/trace.js';
import { COLOURS } from '../../palette.js';
import { createRamp, drawLimb, drawShell, traceSoft, useBodyFrame } from '../ink.js';
import { mix } from '../springs.js';

const OFF = '#6d4553';
const NEAR_LEG = createRamp(COLOURS.red, OFF);
const FAR_LEG = createRamp('#7d1c30', '#3b2933');
const JOINT = createRamp('#ff9aa6', '#8b6673');
const HOT = createRamp('#fff1f3', '#9c7f89');
const SHELL = '#170710';
const RIM = 0.065;
const NEAR = { hip: 0.13, knee: 0.11, shin: 0.08, foot: 0.04 };
const FAR = { hip: 0.09, knee: 0.08, shin: 0.06, foot: 0.03 };
const LEG = { casing: 0.07, knee: 0.048, foot: 0.052 };
const ABDOMEN = { ahead: -0.6, high: 0.12, long: 0.44, tall: 0.31, deep: 0.36, tail: 0.34 };
const THORAX = { ahead: 0.08, high: 0, long: 0.32, tall: 0.2, deep: 0.24, tail: -0.1 };
const HEAD = { ahead: 0.42, high: 0.01, long: 0.2, tall: 0.18, deep: 0.2, tail: 0 };
const EGG_POINTS = 14;
const GLASS = { along: 0.17, high: 0.15 };
const EYES = [{ ahead: 0.12, up: 0.02, out: 0.09, radius: 0.09 }, { ahead: 0.01, up: 0.09, out: 0.14, radius: 0.045 }]
  .flatMap((eye) => [eye, { ...eye, out: -eye.out }]);
const EYE = { hidden: -0.03, wide: 1.2, open: 0.6, shut: 0.18, slant: 0.5 };
const FANG = { ahead: 0.53, high: -0.1, root: 0.08, tip: 0.015 };
const CLOSED = { ahead: 0.05, high: -0.2 };
const OPEN = [{ ahead: 0.2, high: -0.12 }, { ahead: 0.24, high: 0.03 }];

function eggOf({ ahead, high, long, tall, deep, tail }, yaw) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const wide = Math.hypot(long * cos, deep * sin);
  return Array.from({ length: EGG_POINTS }, (_, i) => {
    const angle = (i / EGG_POINTS) * TURN;
    const thin = 1 + tail * cos * Math.cos(angle);
    return [ahead * cos + Math.cos(angle) * wide, high + Math.sin(angle) * tall * thin];
  });
}

function drawLeg(ctx, leg, { colour, light, widths }) {
  const { hip, knee, shin, foot } = widths;
  drawLimb(ctx, [leg.hip, leg.knee, leg.shin], { widths: [hip, knee, shin], colour, casing: LEG.casing });
  drawLimb(ctx, [leg.shin, leg.foot], { widths: [shin, foot], colour, casing: 0 });
  ctx.fillStyle = light;
  traceCircle(ctx, leg.knee, LEG.knee);
  ctx.fill();
  if (!leg.planted) return;
  traceCircle(ctx, leg.foot, LEG.foot);
  ctx.fill();
}

function drawLegs(ctx, { legs, pale }, isNear) {
  const look = isNear
    ? { colour: NEAR_LEG(pale), light: JOINT(pale), widths: NEAR }
    : { colour: FAR_LEG(pale), light: NEAR_LEG(pale), widths: FAR };
  for (const leg of legs) if ((leg.depths[2] >= 0) === isNear) drawLeg(ctx, leg, look);
}

function drawGlass(ctx, { yaw, pale, jaw }) {
  const cos = Math.cos(yaw);
  const [left, high] = [ABDOMEN.ahead * cos, ABDOMEN.high];
  const wide = GLASS.along * Math.abs(cos);
  ctx.fillStyle = jaw > 0 ? HOT(pale + (1 - jaw)) : NEAR_LEG(pale);
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(left, high);
    ctx.lineTo(left + side * wide, high + GLASS.high);
    ctx.lineTo(left + side * wide, high - GLASS.high);
    ctx.closePath();
  }
  ctx.fill();
}

function drawFangs(ctx, { yaw, jaw, pale }) {
  const cos = Math.cos(yaw);
  const { ahead, high, root, tip } = FANG;
  for (const open of OPEN) {
    const end = [(ahead + mix(CLOSED.ahead, open.ahead, jaw)) * cos, high + mix(CLOSED.high, open.high, jaw)];
    drawLimb(ctx, [[ahead * cos, high], end], { widths: [root, tip], colour: HOT(pale), casing: 0 });
  }
}

function lookOf({ scared, blinks }) {
  if (scared) return { size: EYE.wide, open: 1, slant: 0 };
  return { size: 1, open: blinks ? EYE.shut : EYE.open, slant: EYE.slant };
}

function drawEyes(ctx, pose) {
  const [cos, sin] = [Math.cos(pose.yaw), Math.sin(pose.yaw)];
  const { size, open, slant } = lookOf(pose);
  ctx.fillStyle = HOT(pose.pale);
  for (const { ahead, up, out, radius } of EYES) {
    if (ahead * sin + out * cos < EYE.hidden) continue;
    const left = (HEAD.ahead + ahead) * cos - out * sin;
    ctx.beginPath();
    ctx.ellipse(left, HEAD.high + up, radius * size, radius * size * open, -slant * Math.sign(out), 0, TURN);
    ctx.fill();
  }
}

function drawPart(ctx, part, { yaw, pale }) {
  traceSoft(ctx, eggOf(part, yaw));
  drawShell(ctx, { shell: SHELL, rim: NEAR_LEG(pale), width: RIM });
}

function inBody(ctx, pose, draw) {
  ctx.save();
  useBodyFrame(ctx, pose.frame);
  draw(ctx, pose);
  ctx.restore();
}

const drawThorax = (ctx, pose) => drawPart(ctx, THORAX, pose);

function drawAbdomen(ctx, pose) {
  drawPart(ctx, ABDOMEN, pose);
  drawGlass(ctx, pose);
}

function drawHead(ctx, pose) {
  drawFangs(ctx, pose);
  drawPart(ctx, HEAD, pose);
  drawEyes(ctx, pose);
}

export function drawSpiderPose(ctx, pose) {
  ctx.save();
  ctx.globalAlpha *= pose.fade;
  drawLegs(ctx, pose, false);
  inBody(ctx, pose, drawThorax);
  drawLegs(ctx, pose, true);
  inBody(ctx, pose, drawAbdomen);
  inBody(ctx, pose, drawHead);
  ctx.restore();
}
