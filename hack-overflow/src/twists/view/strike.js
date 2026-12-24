import { halfOf } from '../../core/geometry.js';
import { mix } from '../../view/cast/springs.js';
import { COLOURS } from '../../view/palette.js';
import { line, paint, traceCircle, traceLine } from '../../view/room/trace.js';
import { partAt, strikeOf } from '../strike.js';
import { inTurn } from './in-turn.js';
import { createMemory, rimmed } from './signs.js';
const FLOOR = { base: 0.16, fill: 0.3 };
const FLASH = { base: 0.5, edge: 0.24, seconds: 0.25 };
const FRONT = 0.12;
const EDGE = { width: 0.1 };
const ON_FRONT = 0.001;
const BLINK = { seconds: 0.2, beat: 0.05 };
const AFTER = { white: 0.06, fade: 0.25, thing: 0.42, still: 0.5, whiteAlpha: 0.45, redAlpha: 0.5 };
const LANDS = { radius: 0.5, edge: 0.1 };
const RISE = { steps: 4, from: 180, to: 520, volume: 0.05, louder: 0.35, type: 'triangle' };
const CRASH = { seconds: 0.22, volume: 0.42, highpass: 60, lowpass: 3200, to: 200 };
const THUMP = { from: 120, to: 40, seconds: 0.32, type: 'square', volume: 0.16 };
const KICK = 5;
const LEAVE = { text: 'LEAVE THE RED', reach: { up: 1.6, down: 1.6, side: 1 }, rank: Infinity };
const dot = ([left, top], [dx, dy]) => left * dx + top * dy;
const asideOf = ([dx, dy]) => [-dy, dx];
const at = (way, along, across = 0) => [way[0] * along - way[1] * across, way[1] * along + way[0] * across];
function spanOf(shape, way) {
const places = shape.map((corner) => dot(corner, way));
return [Math.min(...places), Math.max(...places)];
}
function traceAll(ctx, shapes) {
ctx.beginPath();
for (const corners of shapes) {
corners.forEach(([left, top], i) => (i ? ctx.lineTo(left, top) : ctx.moveTo(left, top)));
ctx.closePath();
}
}
function filledOf({ shape, way, open }, done) {
const front = mix(...spanOf(shape, way), done);
const from = at(way, front);
const across = { from, to: [from[0] + way[1], from[1] - way[0]] };
return { front, filled: open.map((piece) => halfOf(piece, across, -1)).filter((piece) => piece.length > 2) };
}
function drawFront(ctx, way, { front, piece }) {
const ends = piece.filter((corner) => Math.abs(dot(corner, way) - front) < ON_FRONT);
if (ends.length < 2) return;
const [low, high] = spanOf(ends, asideOf(way));
traceLine(ctx, at(way, front, low), at(way, front, high));
line(ctx, { colour: COLOURS.red, width: FRONT });
}
const blinksAt = (left) => left < BLINK.seconds && Math.floor(left / BLINK.beat) % 2 === 1;
function drawFilled(ctx, part, done) {
const { front, filled } = filledOf(part, done);
traceAll(ctx, filled);
paint(ctx, COLOURS.red, FLOOR.fill);
for (const piece of filled) drawFront(ctx, part.way, { front, piece });
}
function drawLight({ ctx, calm }, part, { left, seconds }) {
const flash = calm ? 0 : Math.max(0, 1 - (seconds - left) / FLASH.seconds);
traceAll(ctx, part.open);
paint(ctx, COLOURS.red, mix(FLOOR.base, FLASH.base, flash));
drawFilled(ctx, part, 1 - left / seconds);
traceAll(ctx, part.open);
rimmed(ctx, { colour: !calm && blinksAt(left) ? COLOURS.ink : COLOURS.red, width: mix(EDGE.width, FLASH.edge, flash) });
}
function drawThrough(pen, { shape, way, open }, { done, drawThing }) {
const { ctx } = pen;
const [start, end] = spanOf(shape, way);
const [low, high] = spanOf(shape, asideOf(way));
ctx.save();
traceAll(ctx, open);
ctx.clip();
ctx.translate(...at(way, start, (low + high) / 2));
ctx.rotate(Math.atan2(way[1], way[0]));
drawThing(pen, { deep: end - start, half: (high - low) / 2, way, done });
ctx.restore();
}
function drawBlow(pen, { parts, since }, drawThing) {
const { ctx } = pen;
const isWhite = !pen.calm && since < AFTER.white;
const fade = Math.max(0, 1 - Math.max(0, since - AFTER.white) / AFTER.fade);
const done = pen.calm ? AFTER.still : since / AFTER.thing;
for (const part of parts) {
traceAll(ctx, part.open);
paint(ctx, isWhite ? COLOURS.ink : COLOURS.red, isWhite ? AFTER.whiteAlpha : AFTER.redAlpha * fade);
if (since < AFTER.thing) drawThrough(pen, part, { done, drawThing });
}
}
function drawAim(ctx, { room, preview }) {
const light = strikeOf({ ...room, pockets: preview.left });
for (const { to } of preview.paths) {
if (!light || !partAt(light.parts, to)) continue;
traceCircle(ctx, to, LANDS.radius);
line(ctx, { colour: COLOURS.bg, width: 2 * LANDS.edge });
paint(ctx, COLOURS.red);
}
}
function soundWarn(sound, seconds) {
const { steps, from, to, volume, louder, type } = RISE;
const pitch = (step) => from * (to / from) ** (step / steps);
const long = seconds / steps;
for (let i = 0; i < steps; i += 1) {
sound.tone(pitch(i), { to: pitch(i + 1), seconds: long, type, delay: i * long, volume: volume * (1 + i * louder) });
}
}
function soundBlow({ sound, effects }, [{ way }]) {
sound.noise(CRASH);
const { from, ...look } = THUMP;
sound.tone(from, look);
effects.kick(way, KICK);
}
function drawStrike(pen, room, { blow, drawThing }) {
const light = strikeOf(room);
for (const part of light?.parts ?? []) drawLight(pen, part, light);
if (blow && blow.since < Math.max(AFTER.thing, AFTER.white + AFTER.fade)) drawBlow(pen, blow, drawThing);
}
function moveBlow({ blow }, seconds) {
if (blow) blow.since += seconds;
}
function hearWarn(scene, { seconds }, now) {
soundWarn(scene.sound, seconds);
const { index, room: { hero } } = scene.layer;
if (index || now.isTold) return;
now.isTold = true;
scene.say([hero.x, hero.y], { ...LEAVE, seconds });
}
function hearStrike(scene, event, memory) {
const now = memory(scene.layer.room);
if (event.type === 'warn') hearWarn(scene, event, now);
if (event.type !== 'strike') return;
now.blow = { parts: event.parts, since: 0 };
soundBlow(scene, event.parts);
}
export function withStrike(view, { drawThing }) {
const memory = createMemory(() => ({ blow: null, isTold: false }));
const ground = { floor: (pen, { room }) => drawStrike(pen, room, { blow: memory(room).blow, drawThing }) };
return inTurn(ground, view, {
step: (room, seconds) => moveBlow(memory(room), seconds),
aim: (pen, scene) => drawAim(pen.ctx, scene),
hear: (scene, event) => hearStrike(scene, event, memory),
});
}
