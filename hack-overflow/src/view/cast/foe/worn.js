import { COLOURS, FONT } from '../../palette.js';
import { stroke } from '../../room/trace.js';
import { mix } from '../springs.js';
import { pressPoint, pressSize } from './press.js';

const CLOTH = '#05070d';
const SHOULDER = { top: { x: 0.37, y: -0.13 }, low: { x: 0.43, y: 0.03 } };
const CUFF = { top: { x: -0.22, y: 0 }, low: { x: -0.29, y: 0.14 }, rest: { x: 0.42, y: 0.3 } };
const BAND = { line: 0.055, tint: 0.3, cuff: 0.02 };
const NUMBER = { high: 0.39, scale: 0.01, font: 92, edge: 16, least: 0.75 };

const cuffX = (point, side, fold) => side * mix(CUFF.rest.x, point.x, fold);
const cuffY = (point, fold) => mix(CUFF.rest.y, point.y, fold);

function traceSleeve(ctx, side, fold) {
  const { top, low } = SHOULDER;
  ctx.beginPath();
  ctx.moveTo(side * top.x, top.y);
  ctx.lineTo(cuffX(CUFF.top, side, fold), cuffY(CUFF.top, fold));
  ctx.lineTo(cuffX(CUFF.low, side, fold), cuffY(CUFF.low, fold));
  ctx.quadraticCurveTo(side * mix(low.x, low.x / 2, fold), low.y + BAND.cuff, side * low.x, low.y);
}

function fillSleeve(ctx, rim) {
  ctx.fillStyle = CLOTH;
  ctx.fill();
  ctx.save();
  ctx.globalAlpha *= BAND.tint;
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.restore();
}

export function drawArms(ctx, rim, fold) {
  if (fold <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, fold);
  Object.assign(ctx, { lineCap: 'round', lineJoin: 'round' });
  for (let side = -1; side <= 1; side += 2) {
    traceSleeve(ctx, side, fold);
    fillSleeve(ctx, rim);
    stroke(ctx, rim, BAND.line);
  }
  ctx.restore();
}

export function drawNumber(ctx, rig) {
  const { label, foe, shift, bob, states, risen } = rig;
  const alpha = risen * (1 - Math.max(0, states.lunge));
  if (!label || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const [right, down] = pressPoint(rig, [shift[0], shift[1] + bob + NUMBER.high * states.size]);
  const scale = NUMBER.scale * states.size * Math.max(NUMBER.least, pressSize(rig));
  ctx.translate(foe.x + right, foe.y + down);
  ctx.scale(scale, scale);
  Object.assign(ctx, { font: `${NUMBER.font}px ${FONT}`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' });
  ctx.strokeStyle = COLOURS.bg;
  ctx.lineWidth = NUMBER.edge;
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = COLOURS.ink;
  ctx.fillText(label, 0, 0);
  ctx.restore();
}
