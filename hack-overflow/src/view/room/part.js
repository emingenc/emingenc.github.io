import { centerOf, halfOf, ngon, sideOf } from '../../core/geometry.js';
import { mixColour } from '../cast/ink.js';
import { COLOURS } from '../palette.js';
import { TURN, fill, stroke, traceLine, traceShape } from './trace.js';

const CORNERS = 3;
const LOOSE = { seconds: 0.34, gap: 0.25, share: 3, glow: 0.55, lip: 0.08, white: 0.55, open: 0.001 };
const FLASH = { seconds: 0.18, alpha: 0.5, white: 0.45 };
const LIGHT = { least: 0.16, perUnit: 0.03, most: 0.35, band: 0.6, ease: 0.4, edge: 0.1, wide: 40, near: 0.001 };
const FAINT = { alpha: 0.04, glow: 0.16 };
const FLOW = { seconds: 1.4, fade: 0.4 };
const ROUND = 28;

export const FRESH_SECONDS = FLOW.seconds;

const origins = new WeakMap();

const depthOf = (slide, [left, top]) => left * slide[0] + top * slide[1];

function lineAt([sx, sy], offset) {
  const from = [sx * offset, sy * offset];
  return { from, to: [from[0] - sy, from[1] + sx] };
}

const past = (shape, slide, offset) => halfOf(shape, lineAt(slide, offset), -1);
const short = (shape, slide, offset) => halfOf(shape, lineAt(slide, offset), 1);

function paintShape(ctx, shape, { colour, alpha }) {
  if (shape.length < CORNERS) return;
  traceShape(ctx, shape);
  fill(ctx, colour, alpha);
}

const headAt = (age, far) => {
  const seconds = Math.min(LIGHT.most, LIGHT.least + LIGHT.perUnit * far);
  const done = Math.min(1, age / seconds);
  return (far + LIGHT.band) * done * (1 + LIGHT.ease - LIGHT.ease * done);
};

function within(ctx, trace, paint) {
  ctx.save();
  trace();
  ctx.clip();
  paint();
  ctx.restore();
}

function paintEdge(pen, visible, trace) {
  const { ctx } = pen;
  within(ctx, () => traceShape(ctx, visible), () => {
    trace();
    stroke(ctx, pen.colour, LIGHT.edge);
  });
}

function edgeAt(shape, slide, offset) {
  const [start, end] = shape.filter((corner) => Math.abs(depthOf(slide, corner) - offset) < LIGHT.near);
  return end ? [start, end] : null;
}

function lineFront(pen, { part, age, visible, line, far }) {
  const { ctx } = pen;
  const { slide } = part;
  const head = headAt(age, far);
  const lit = head > 0 ? short(visible, slide, line + head) : [];
  const edge = edgeAt(lit, slide, line + head);
  return {
    lit,
    band: lit.length < CORNERS ? [] : past(lit, slide, line + head - LIGHT.band),
    clipBand: () => traceShape(ctx, visible),
    edge: edge && (() => traceLine(ctx, ...edge)),
  };
}

function inCircle(shape, at, radius) {
  const ring = ngon(ROUND, [radius, radius]).map(([left, top]) => [at[0] + left, at[1] + top]);
  return ring.reduce((rest, from, i) => {
    const edge = { from, to: ring[(i + 1) % ring.length] };
    return rest.length < CORNERS ? [] : halfOf(rest, edge, Math.sign(sideOf(edge, at)));
  }, shape);
}

function traceOutside(ctx, at, radius) {
  ctx.beginPath();
  ctx.arc(at[0], at[1], radius + LIGHT.wide, 0, TURN);
  ctx.arc(at[0], at[1], radius, TURN, 0, true);
}

function ringFront(pen, { part, age, at }) {
  const { ctx } = pen;
  const far = Math.max(...part.shape.map((corner) => Math.hypot(corner[0] - at[0], corner[1] - at[1])));
  const head = headAt(age, far);
  const lit = head > 0 ? inCircle(part.shape, at, head) : [];
  const inner = Math.max(0, head - LIGHT.band);
  return {
    lit,
    band: inner < far ? lit : [],
    clipBand: () => traceOutside(ctx, at, inner),
    edge: () => {
      ctx.beginPath();
      ctx.arc(at[0], at[1], head, 0, TURN);
    },
  };
}

function paintLight(pen, { visible, front, age, look }) {
  const { floors, ctx } = pen;
  floors.paint(visible, { ...look, ...FAINT });
  const flow = Math.min(1, (FLOW.seconds - age) / FLOW.fade);
  if (front.lit.length >= CORNERS) floors.paint(front.lit, { ...look, flow });
  if (front.band.length < CORNERS) return;
  within(ctx, front.clipBand, () => floors.light(front.band, look));
  if (front.edge) paintEdge(pen, visible, front.edge);
}

function paintGap(pen, { part, visible, line, gap, widest }) {
  if (gap < LOOSE.open) return;
  const { ctx, colour } = pen;
  paintShape(ctx, short(part.shape, part.slide, line + gap), { colour, alpha: LOOSE.glow });
  const edge = edgeAt(visible, part.slide, line + gap);
  if (!edge) return;
  traceLine(ctx, ...edge);
  ctx.globalAlpha = gap / widest;
  stroke(ctx, mixColour(colour, COLOURS.ink, LOOSE.white), LOOSE.lip);
  ctx.globalAlpha = 1;
}

function paintFlash({ ctx, colour }, visible, age) {
  const left = 1 - age / FLASH.seconds;
  if (left <= 0) return;
  paintShape(ctx, visible, { colour: mixColour(colour, COLOURS.ink, FLASH.white), alpha: FLASH.alpha * left * left });
  ctx.globalAlpha = 1;
}

function paintCut(pen, { part, age, look }) {
  const depths = part.shape.map((corner) => depthOf(part.slide, corner));
  const line = Math.min(...depths);
  const far = Math.max(...depths) - line;
  const widest = Math.min(LOOSE.gap, far / LOOSE.share);
  const gap = age < LOOSE.seconds ? widest * (1 - (age / LOOSE.seconds) ** CORNERS) : 0;
  const visible = gap < LOOSE.open ? part.shape : past(part.shape, part.slide, line + gap);
  const front = lineFront(pen, { part, age, visible, line, far });
  paintLight(pen, { visible, front, age, look });
  paintFlash(pen, visible, age);
  paintGap(pen, { part, visible, line, gap, widest });
}

function paintBurst(pen, { part, age, look, hole }) {
  if (!origins.has(part)) origins.set(part, hole ?? centerOf(part.shape));
  const front = ringFront(pen, { part, age, at: origins.get(part) });
  paintLight(pen, { visible: part.shape, front, age, look });
}

export function paintFreshPart(pen, fresh) {
  const isFreed = !fresh.part.slide[0] && !fresh.part.slide[1];
  if (isFreed) paintBurst(pen, fresh);
  else paintCut(pen, fresh);
}
