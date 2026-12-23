import { COLOURS } from '../../palette.js';
import { TURN, traceCircle } from '../../room/trace.js';
import { createRamp, drawLimb, drawRibbon, drawShell, drawTube, traceBones, traceSoft, useBodyFrame } from '../ink.js';
import { mix } from '../springs.js';
import { moved, unitOf, wayTo } from '../ways.js';
import { drawInPixels } from './pixels.js';

const LOOKS = {
  hero: {
    rim: createRamp(COLOURS.teal, COLOURS.ink), cloth: '#0a3238', fold: '#0f8f7f', limb: createRamp('#0c6f66', '#15b89b'), pixel: createRamp('#0f8f7f', COLOURS.teal),
  },
  twin: {
    rim: createRamp(COLOURS.violet, COLOURS.ink), cloth: '#1d1740', fold: '#6250b8', limb: createRamp('#46389a', '#7a60d6'), pixel: createRamp('#6250b8', COLOURS.violet),
  },
};
const FACE_COLOUR = '#04070d';
const RIM = 0.06;
const LIMB = { arm: 0.1, leg: 0.12, casing: 0.07, hand: 0.066, foot: 0.13, toe: 0.09 };
const SCARF = { root: 0.15, tip: 0.05, knot: 0.1 };
const COAT = { shoulder: 0.12, drop: 0.05, notch: 0.12, seam: 0.032 };
const HOOD = { long: 0.27, front: 0.27, tall: 0.25, points: 14, tipAhead: -0.5, tipUp: 0.3, tipOpen: 0.06 };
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

function toeOf({ joint, tip }, { stand, ahead, grounded }) {
  const flying = unitOf(wayTo(joint, tip));
  const flat = [stand.way[0] * ahead, stand.way[1] * ahead];
  return moved(tip, [mix(flying[0], flat[0], grounded), mix(flying[1], flat[1], grounded)], LIMB.toe);
}

function drawLeg(ctx, leg, { pose, colour }) {
  drawTube(ctx, [leg.root, leg.joint, leg.tip], { width: LIMB.leg, colour, casing: LIMB.casing });
  drawTube(ctx, [leg.tip, toeOf(leg, pose)], { width: LIMB.foot, colour, casing: 0 });
}

function coatOutline({ points, trunk, coat: [left, right] }) {
  const shoulder = (side) => moved(moved(points.neck, trunk.way, side * COAT.shoulder), trunk.up, -COAT.drop);
  const [first, last] = [left.at(-1), right.at(-1)];
  const middle = moved([(first[0] + last[0]) / 2, (first[1] + last[1]) / 2], trunk.up, COAT.notch);
  return [shoulder(-1), ...left, first, middle, last, ...[...right].reverse(), shoulder(1)];
}

function drawCoat(ctx, pose, look) {
  traceSoft(ctx, coatOutline(pose));
  drawShell(ctx, { shell: look.cloth, rim: look.rim, width: RIM });
  const seam = (point) => moved(point, pose.trunk.way, COAT.seam * 2 * pose.ahead);
  traceBones(ctx, [seam(pose.points.neck), seam(moved(pose.points.hip, pose.trunk.up, COAT.drop))]);
  Object.assign(ctx, { strokeStyle: look.fold, lineWidth: COAT.seam });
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

function hoodOutline({ face: { ahead, open }, droop }) {
  const wide = Math.hypot(HOOD.long * ahead, HOOD.front * open);
  const tip = [HOOD.tipAhead * ahead + droop[0], HOOD.tipUp + HOOD.tipOpen * open + droop[1]];
  const from = Math.atan2(tip[1], tip[0]);
  const round = Array.from({ length: HOOD.points - 1 }, (_, i) => {
    const angle = from + ((i + 1) / HOOD.points) * TURN;
    return [Math.cos(angle) * wide, Math.sin(angle) * HOOD.tall];
  });
  return [tip, tip, ...round];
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
  far();
  for (const tail of tails) drawRibbon(ctx, tail, { ...SCARF, colour: look.rim });
  drawLeg(ctx, limbs.left, shade(1 - near));
  drawLeg(ctx, limbs.right, shade(near));
  drawCoat(ctx, pose, look);
  close();
  dot(ctx, points.neck, { radius: SCARF.knot, colour: look.rim });
  drawHead(ctx, pose, look);
}

function drawMoved(ctx, pose, look) {
  ctx.save();
  if (pose.shift) ctx.translate(...pose.shift);
  if (pose.whole < 1) drawInPixels(ctx, pose, { draw: () => drawBody(ctx, pose, look), colourOf: look.pixel });
  else drawSized(ctx, pose, look);
  ctx.restore();
}

function drawSized(ctx, pose, look) {
  const [left, top] = pose.at;
  ctx.save();
  ctx.translate(left, top);
  ctx.scale(pose.size, pose.size);
  ctx.translate(-left, -top);
  drawBody(ctx, pose, look);
  ctx.restore();
}

export function drawHero(ctx, body, pose) {
  const colours = LOOKS[body.who];
  const look = { ...colours, rim: colours.rim(pose.pale) };
  ctx.save();
  ctx.globalAlpha = 1;
  drawWallLight(ctx, { wall: body.wall, place: body.place, lit: pose.lit * pose.whole }, look.rim);
  drawMoved(ctx, pose, look);
  ctx.restore();
}
