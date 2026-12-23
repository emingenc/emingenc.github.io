import { foeIsOpen, pressureOf, speedFactor } from '../../core/room.js';
import { COLOURS, foeColour } from '../palette.js';
import { drawRays } from './rays.js';
import { TURN, fill, stroke, traceCircle, traceLine, traceShape } from './trace.js';

const FOE = { size: 1.3, halo: 0.62, haloAlpha: 0.3, darkGain: 1.4 };
const TRAIL = { count: 4, alpha: 0.22, gap: 0.07, radius: 0.42, shrink: 0.13 };
const SHIELD = { sides: 6, radius: 0.78, width: 0.12 };
const GAUGE = { radius: 0.74, track: 0.1, trackColour: 'rgba(232,255,248,.16)', bar: 0.17, open: 0.86 };
const WILL = { width: 0.16, alpha: 0.55, fullAlpha: 0.75, swing: 0.25, rate: 18 };
const CORNERS = { width: 0.14, reach: 1.05, swing: 0.1, rate: 16, inner: 0.6 };
const PING = { from: 0.9, gain: 4, width: 0.05, radius: 0.5, grow: 12 };
const LINK = { width: 0.05, alpha: 0.4, dash: 0.16, lit: { width: 0.11, alpha: 1 } };
const TOP = -Math.PI / 2;
const DIAGONALS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

function bodyOf(room, foe) {
  const factor = speedFactor(room, foe);
  const own = foeColour(foe.key);
  return {
    alpha: room.spec.dark ? Math.min(1, foe.seen * FOE.darkGain) : 1,
    own,
    tint: factor < 1 ? COLOURS.blue : own,
    speed: foe.speed * room.heat * factor,
  };
}

function drawTrail({ ctx }, foe, { alpha, tint, speed }) {
  for (let i = 1; i <= TRAIL.count; i++) {
    const back = speed * TRAIL.gap * i;
    traceCircle(ctx, [foe.x - foe.dx * back, foe.y - foe.dy * back], TRAIL.radius * (1 - i * TRAIL.shrink));
    fill(ctx, tint, (alpha * TRAIL.alpha) / i);
  }
}

function drawBody(pen, foe, { alpha, tint }) {
  traceCircle(pen.ctx, [foe.x, foe.y], FOE.halo);
  fill(pen.ctx, tint, alpha * FOE.haloAlpha);
  pen.ctx.globalAlpha = 1;
  pen.sprites.draw(pen.ctx, 'null', { x: foe.x, y: foe.y, size: FOE.size, alpha, tint });
}

function drawShield({ ctx, time }, foe) {
  const corners = Array.from({ length: SHIELD.sides }, (_, i) => {
    const angle = (i / SHIELD.sides) * TURN + time;
    return [foe.x + Math.cos(angle) * SHIELD.radius, foe.y + Math.sin(angle) * SHIELD.radius];
  });
  traceShape(ctx, corners);
  stroke(ctx, COLOURS.ink, SHIELD.width);
}

function traceGauge(ctx, foe, [from, to]) {
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, GAUGE.radius, TOP + from * TURN, TOP + to * TURN);
}

const turnOf = (pressure, bursts) => (bursts ? 1 : Math.min(1, pressure) * GAUGE.open);

function drawWill({ ctx, time }, foe, { now, will }) {
  ctx.globalAlpha = will >= 1 ? WILL.fullAlpha + WILL.swing * Math.sin(time * WILL.rate) : WILL.alpha;
  traceGauge(ctx, foe, [now, will]);
  stroke(ctx, COLOURS.ink, WILL.width);
  ctx.globalAlpha = 1;
}

function drawGauge(pen, foe, { colour, now, will }) {
  const { ctx } = pen;
  traceCircle(ctx, [foe.x, foe.y], GAUGE.radius);
  stroke(ctx, GAUGE.trackColour, GAUGE.track);
  if (will !== undefined && will > now) drawWill(pen, foe, { now, will });
  traceGauge(ctx, foe, [0, now]);
  stroke(ctx, colour, GAUGE.bar);
}

function drawCorners({ ctx, time }, foe) {
  const reach = CORNERS.reach + CORNERS.swing * Math.sin(time * CORNERS.rate);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  for (const [sx, sy] of DIAGONALS) {
    ctx.moveTo(foe.x + sx * reach, foe.y + sy * reach);
    ctx.lineTo(foe.x + sx * reach * CORNERS.inner, foe.y + sy * reach * CORNERS.inner);
  }
  stroke(ctx, COLOURS.red, CORNERS.width);
}

function drawPing({ ctx }, foe, colour) {
  ctx.globalAlpha = Math.min(1, (foe.seen - PING.from) * PING.gain);
  traceCircle(ctx, [foe.x, foe.y], PING.radius + Math.max(0, 1 - foe.seen) * PING.grow);
  stroke(ctx, colour, PING.width);
}

const willBurst = (preview, foe) => Boolean(preview && !preview.hits.length && preview.bursts.includes(foe));

function willOf(preview, foe) {
  if (!preview || preview.hits.length) return undefined;
  return turnOf(preview.pressure.get(foe), willBurst(preview, foe));
}

function barTurn({ marks }, room, foe) {
  const shown = marks.barOf(foe);
  return turnOf(shown, shown >= 1 && pressureOf(room, foe) >= 1);
}

export function drawFoe(pen, scene, foe) {
  const { room, preview } = scene;
  const body = bodyOf(room, foe);
  if (body.alpha <= 0) return;
  drawTrail(pen, foe, body);
  drawBody(pen, foe, body);
  pen.ctx.globalAlpha = body.alpha;
  if (foeIsOpen(room, foe)) drawGauge(pen, foe, { colour: body.own, now: barTurn(pen, room, foe), will: willOf(preview, foe) });
  else drawShield(pen, foe);
  if (willBurst(preview, foe)) drawRays(pen, [foe.x, foe.y]);
  if (preview?.hits.includes(foe)) drawCorners(pen, foe);
  if (room.spec.dark && foe.seen > PING.from) drawPing(pen, foe, body.own);
  pen.ctx.globalAlpha = 1;
}

function linkColour(first, second, adjacent) {
  if (first.key !== undefined) return first.key === second.key ? foeColour(first.key) : null;
  return adjacent ? COLOURS.ink : null;
}

function linksOf(room) {
  const marked = room.foes.filter((foe) => foe.key !== undefined || foe.order !== undefined);
  marked.sort((first, second) => (first.order ?? 0) - (second.order ?? 0));
  const shown = (foe) => !room.spec.dark || foe.seen > 0;
  const pairs = marked.flatMap((first, i) => marked.slice(i + 1).map((second, gap) => (
    { first, second, colour: linkColour(first, second, gap === 0) }
  )));
  return pairs.filter(({ first, second, colour }) => colour && shown(first) && shown(second));
}

export function drawLinks({ ctx }, { room, preview }) {
  const links = room.over ? [] : linksOf(room);
  if (!links.length) return;
  ctx.setLineDash([LINK.dash, LINK.dash]);
  for (const { first, second, colour } of links) {
    const { alpha, width } = willBurst(preview, first) && willBurst(preview, second) ? LINK.lit : LINK;
    ctx.globalAlpha = alpha;
    traceLine(ctx, [first.x, first.y], [second.x, second.y]);
    stroke(ctx, colour, width);
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}
