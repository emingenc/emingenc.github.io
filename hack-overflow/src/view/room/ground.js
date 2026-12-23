import { pressureOf } from '../../core/room.js';
import { COLOURS } from '../palette.js';
import { fill, stroke, traceShape } from './trace.js';

const TONES = { base: '#04070d', pocket: '#05080f', veil: '#1b0410' };
const SLIDE = { seconds: 0.34, reach: 0.9, flash: 0.85, flow: 1.4 };
const HEAT = { from: 0.35, alpha: 0.42, swing: 0.1, rate: 6, rise: 10 };
const GAIN = { alpha: 0.24, swing: 0.05, rate: 8 };
const LINES = { pocket: 0.08, wall: 0.17 };
const BAND = { alpha: 0.16, edgeAlpha: 0.8, edge: 0.08, top: -9, height: 18 };
const VEIL = { most: 0.72, rate: 1.4 };

function paintPart(pen, scene, part) {
  const age = scene.room.time - part.born;
  const done = Math.min(1, age / SLIDE.seconds);
  const away = pen.calm ? 0 : (1 - done) ** 2 * SLIDE.reach;
  const offset = [part.slide[0] * away, part.slide[1] * away];
  const look = { colour: pen.colour, wires: scene.wires, offset, flow: age < SLIDE.flow, time: pen.time };
  pen.floors.paint(part.shape, look);
  if (done >= 1 || pen.calm) return;
  traceShape(pen.ctx, part.shape, offset);
  fill(pen.ctx, COLOURS.ink, SLIDE.flash * (1 - done));
  pen.ctx.globalAlpha = 1;
}

function paintPocket(pen, room, pocket) {
  const foe = room.foes.find((one) => one.pocket === pocket);
  const pressure = foe ? pressureOf(room, foe) : 0;
  traceShape(pen.ctx, pocket.shape);
  fill(pen.ctx, TONES.pocket);
  if (pressure <= HEAT.from) return;
  const throb = HEAT.alpha + HEAT.swing * Math.sin(pen.time * (HEAT.rate + pressure * HEAT.rise));
  fill(pen.ctx, COLOURS.red, (pressure - HEAT.from) * throb);
  pen.ctx.globalAlpha = 1;
}

function paintGains(pen, preview) {
  if (!preview) return;
  const colour = preview.hits.length ? COLOURS.red : pen.colour;
  for (const shape of preview.gains) {
    traceShape(pen.ctx, shape);
    fill(pen.ctx, colour, GAIN.alpha + GAIN.swing * Math.sin(pen.time * GAIN.rate));
  }
  pen.ctx.globalAlpha = 1;
}

function paintBand({ ctx }, room) {
  const { band, shape } = room;
  if (!band || room.over) return;
  const left = band.x - band.width / 2;
  ctx.save();
  traceShape(ctx, shape);
  ctx.clip();
  ctx.fillStyle = COLOURS.green;
  ctx.globalAlpha = BAND.alpha;
  ctx.fillRect(left, BAND.top, band.width, BAND.height);
  ctx.globalAlpha = BAND.edgeAlpha;
  ctx.fillRect(left - BAND.edge / 2, BAND.top, BAND.edge, BAND.height);
  ctx.fillRect(left + band.width - BAND.edge / 2, BAND.top, BAND.edge, BAND.height);
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function paintGround(pen, scene) {
  const { ctx } = pen;
  const { room } = scene;
  traceShape(ctx, room.shape);
  fill(ctx, TONES.base);
  for (const part of room.claimed) paintPart(pen, scene, part);
  for (const pocket of room.pockets) paintPocket(pen, room, pocket);
  paintGains(pen, scene.preview);
  for (const pocket of room.pockets) {
    traceShape(ctx, pocket.shape);
    stroke(ctx, pen.colour, LINES.pocket);
  }
  paintBand(pen, room);
  traceShape(ctx, room.shape);
  stroke(ctx, room.over === 'lost' ? COLOURS.red : pen.colour, LINES.wall);
}

export function paintVeil(pen, layer) {
  if (layer.room.over !== 'lost') return;
  traceShape(pen.ctx, layer.room.shape);
  fill(pen.ctx, TONES.veil, Math.min(VEIL.most, layer.since * VEIL.rate));
  pen.ctx.globalAlpha = 1;
}
