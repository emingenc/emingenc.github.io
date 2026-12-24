import { foeIsOpen, pressureOf } from '../../core/room.js';
import { COLOURS } from '../palette.js';
import { FRESH_SECONDS, paintFreshPart } from './part.js';
import { fill, stroke, traceLine, traceShape } from './trace.js';
const TONES = { base: '#04070d', pocket: '#05080f', veil: '#1b0410' };
const HEAT = { from: 0.35, alpha: 0.42, swing: 0.1 };
const BORDER = { seconds: 0.4, width: 0.16, near: 0.001 };
const GAIN = { alpha: 0.24, clear: 0.1, swing: 0.05, rate: 8 };
const LINES = { pocket: 0.08, wall: 0.17 };
const BAND = { alpha: 0.14, side: 0.13, step: 0.16, steps: 3, top: -9, height: 18 };
const VEIL = { most: 0.72, rate: 1.4 };
function paintPart(pen, scene, part) {
const age = pen.marks.timeOf(scene.room) - part.born;
const look = { colour: pen.colour, wires: scene.wires, time: pen.time };
const isOld = pen.calm || age >= FRESH_SECONDS;
if (isOld && !pen.clear) pen.floors.paint(part.shape, look);
if (!isOld) paintFreshPart(pen, { part, age, look });
}
function heatingFoe(room, pocket) {
if (room.foes.some(({ boss }) => boss)) return undefined;
return room.foes.find((foe) => foe.pocket === pocket && foeIsOpen(room, foe));
}
function paintPocket(pen, room, pocket) {
const foe = heatingFoe(room, pocket);
traceShape(pen.ctx, pocket.shape);
if (!pen.clear) fill(pen.ctx, TONES.pocket);
if (!foe) return;
const { shown, phase } = pen.marks.heatOf(foe) ?? { shown: pressureOf(room, foe), phase: 0 };
if (shown <= HEAT.from) return;
const throb = HEAT.alpha + HEAT.swing * Math.sin(pen.calm ? 0 : phase);
fill(pen.ctx, COLOURS.red, (shown - HEAT.from) * throb);
pen.ctx.globalAlpha = 1;
}
function bordersOf(room, { shape, slide }) {
const depthOf = ([left, top]) => left * slide[0] + top * slide[1];
const line = Math.min(...shape.map(depthOf));
const onLine = (corner) => Math.abs(depthOf(corner) - line) < BORDER.near;
return room.pockets
.flatMap((pocket) => pocket.shape.map((from, i) => [from, pocket.shape[(i + 1) % pocket.shape.length]]))
.filter(([from, to]) => onLine(from) && onLine(to));
}
function paintBorders(pen, room) {
if (pen.calm) return;
const fresh = room.claimed.filter((part) => !part.burst && room.time - part.born < BORDER.seconds);
for (const part of fresh) {
const left = 1 - (room.time - part.born) / BORDER.seconds;
for (const [from, to] of bordersOf(room, part)) {
traceLine(pen.ctx, from, to);
pen.ctx.globalAlpha = left * left;
stroke(pen.ctx, COLOURS.ink, BORDER.width * left);
}
}
pen.ctx.globalAlpha = 1;
}
function paintGains(pen, preview) {
if (!preview) return;
const isHit = preview.hits.length > 0;
const alpha = pen.clear && !isHit ? GAIN.clear : GAIN.alpha;
for (const shape of preview.gains) {
traceShape(pen.ctx, shape);
fill(pen.ctx, isHit ? COLOURS.red : pen.colour, alpha + GAIN.swing * Math.sin(pen.time * GAIN.rate));
}
pen.ctx.globalAlpha = 1;
}
function paintBand({ ctx }, room) {
const { band, shape } = room;
if (!band?.rate || room.over) return;
const left = band.x - band.width / 2;
ctx.save();
traceShape(ctx, shape);
ctx.clip();
ctx.fillStyle = COLOURS.ice;
ctx.globalAlpha = BAND.alpha;
ctx.fillRect(left, BAND.top, band.width, BAND.height);
ctx.globalAlpha = BAND.side;
for (let strip = 1; strip <= BAND.steps; strip += 1) {
const wide = strip * BAND.step;
ctx.fillRect(left, BAND.top, wide, BAND.height);
ctx.fillRect(left + band.width - wide, BAND.top, wide, BAND.height);
}
ctx.restore();
ctx.globalAlpha = 1;
}
export function paintWall({ ctx, colour }, room) {
traceShape(ctx, room.shape);
stroke(ctx, room.over === 'lost' ? COLOURS.red : colour, LINES.wall);
}
export function paintGround(pen, scene) {
const { ctx } = pen;
const { room } = scene;
pen.marks.setTint(room, pen.colour);
traceShape(ctx, room.shape);
if (!pen.clear) fill(ctx, TONES.base);
for (const part of room.claimed) paintPart(pen, scene, part);
for (const pocket of room.pockets) paintPocket(pen, room, pocket);
paintGains(pen, scene.preview);
for (const pocket of room.pockets) {
traceShape(ctx, pocket.shape);
stroke(ctx, pen.colour, LINES.pocket);
}
paintBorders(pen, room);
paintBand(pen, room);
paintWall(pen, room);
}
export function paintVeil(pen, layer) {
if (layer.room.over !== 'lost') return;
traceShape(pen.ctx, layer.room.shape);
fill(pen.ctx, TONES.veil, Math.min(VEIL.most, layer.since * VEIL.rate));
pen.ctx.globalAlpha = 1;
}
