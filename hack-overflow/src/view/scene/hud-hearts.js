import { RULES } from '../../core/room.js';
import { createRamp } from '../cast/ink.js';
import { hold, mix, smooth } from '../cast/springs.js';
import { COLOURS } from '../palette.js';
import { HUD_SECONDS } from './hud-motion.js';
import { line, paint } from './pen.js';

export const HEARTS = { left: 26, gap: 27, size: 9, emptyAlpha: 0.4, emptyWidth: 2 };
const HEART = { tip: 0.9, dip: 0.45, wide: 1.7, shoulder: 0.2, lobe: 0.9, crown: 1.3 };
const CRACK = [
  { x: 0, y: -0.45 }, { x: 0.36, y: -0.15 }, { x: -0.28, y: 0.2 }, { x: 0.24, y: 0.55 }, { x: 0, y: 0.95 },
];
const CUT = { top: -2, bottom: 2, side: 3 };
const BLOW = { seconds: 0.11, large: 1.55, small: 1.3, crackWidth: 2 };
const FALL = { apart: 2.5, drift: 15, hop: 60, pull: 340, turn: 0.6, fadeFrom: 0.55, pivot: 0.8, cool: 0.16 };
const FILL = { from: 0.3, past: 0.35 };
const BEAT = { seconds: 1, short: 0.16, second: 0.22, grow: 0.08 };
const cooling = createRamp(COLOURS.ink, COLOURS.red);

export const heartsOf = (layer) => layer.spec.hearts || RULES.hearts;

function traceHeart(ctx, [left, top], size) {
  const side = (sign) => [
    left + sign * size * HEART.wide, top - size * HEART.shoulder,
    left + sign * size * HEART.lobe, top - size * HEART.crown,
  ];
  ctx.beginPath();
  ctx.moveTo(left, top + size * HEART.tip);
  ctx.bezierCurveTo(...side(-1), left, top - size * HEART.dip);
  ctx.bezierCurveTo(...side(1).slice(2), ...side(1).slice(0, 2), left, top + size * HEART.tip);
}

function fillHeart(ctx, at, { size, colour }) {
  traceHeart(ctx, at, size);
  paint(ctx, colour);
}

function emptyHeart(ctx, at) {
  traceHeart(ctx, at, HEARTS.size);
  line(ctx, { colour: COLOURS.red, width: HEARTS.emptyWidth, alpha: HEARTS.emptyAlpha });
}

function traceCrack(ctx, size) {
  CRACK.forEach(({ x, y }, i) => {
    if (i) ctx.lineTo(x * size, y * size);
    else ctx.moveTo(x * size, y * size);
  });
}

function drawBlow(ctx, [left, top], age) {
  const size = HEARTS.size * mix(BLOW.large, BLOW.small, smooth(age / BLOW.seconds));
  fillHeart(ctx, [left, top], { size, colour: COLOURS.ink });
  ctx.save();
  ctx.translate(left, top);
  ctx.beginPath();
  traceCrack(ctx, size);
  line(ctx, { colour: COLOURS.bg, width: BLOW.crackWidth });
  ctx.restore();
}

function clipHalf(ctx, size, side) {
  ctx.beginPath();
  ctx.moveTo(0, CUT.top * size);
  for (const { x, y } of CRACK) ctx.lineTo(x * size, y * size);
  ctx.lineTo(0, CUT.bottom * size);
  ctx.lineTo(side * CUT.side * size, CUT.bottom * size);
  ctx.lineTo(side * CUT.side * size, CUT.top * size);
  ctx.closePath();
  ctx.clip();
}

function drawHalf(ctx, [left, top], { side, since }) {
  const size = HEARTS.size * BLOW.small;
  const done = since / (HUD_SECONDS.fall - BLOW.seconds);
  const pivot = side * FALL.pivot * size;
  ctx.save();
  ctx.translate(left + pivot + side * (FALL.apart + FALL.drift * since), top + since * (FALL.pull * since - FALL.hop));
  ctx.rotate(side * FALL.turn * done);
  ctx.translate(-pivot, 0);
  clipHalf(ctx, size, side);
  traceHeart(ctx, [0, 0], size);
  paint(ctx, cooling(since / FALL.cool), 1 - smooth((done - FALL.fadeFrom) / (1 - FALL.fadeFrom)));
  ctx.restore();
}

function drawFall(ctx, at, age) {
  if (age < BLOW.seconds) return drawBlow(ctx, at, age);
  for (const side of [-1, 1]) drawHalf(ctx, at, { side, since: age - BLOW.seconds });
  return undefined;
}

function beatAt(time) {
  const part = time % BEAT.seconds;
  const since = part < BEAT.second ? part : part - BEAT.second;
  return since < BEAT.short ? Math.sin((since / BEAT.short) * Math.PI) : 0;
}

function fillScale(done) {
  return mix(FILL.from, 1, smooth(done)) + FILL.past * Math.sin(hold(done, 0, 1) * Math.PI);
}

function drawFull(ctx, at, { index, motion }) {
  const age = motion.fills.get(index);
  if (age < 0) return emptyHeart(ctx, at);
  if (age !== undefined) emptyHeart(ctx, at);
  const beats = motion.hearts === 1 && !motion.calm;
  const scale = age === undefined ? 1 + (beats ? BEAT.grow * beatAt(motion.time) : 0) : fillScale(age / HUD_SECONDS.fill);
  return fillHeart(ctx, at, { size: HEARTS.size * scale, colour: COLOURS.red });
}

export function drawHearts({ ctx, edges }, motion, top) {
  const { layer } = motion;
  for (let index = 0; index < heartsOf(layer); index += 1) {
    const at = [edges.left + HEARTS.left + index * HEARTS.gap, edges.top + top];
    if (index < layer.room.hearts) {
      drawFull(ctx, at, { index, motion });
      continue;
    }
    emptyHeart(ctx, at);
    if (motion.falls.has(index)) drawFall(ctx, at, motion.falls.get(index));
  }
}
