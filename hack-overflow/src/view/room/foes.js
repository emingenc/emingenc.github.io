import { foeIsOpen, isShielded, sizeOf } from '../../core/room.js';
import { COLOURS, foeColour } from '../palette.js';
import { bubbleOf, pointOf } from './bubble.js';
import { drawStriker } from './cast.js';
import { drawGauge, willBurst } from './gauge.js';
import { drawCorners, drawRays } from './rays.js';
import { TURN, stroke, traceLine } from './trace.js';
const FOE = { darkGain: 1.4 };
const GLANCE = { every: 2, open: 1.2, fade: 0.2, apart: 0.7, alpha: 0.9 };
const SHIELD = { dashes: 6, radius: 0.78, half: 0.05, width: 0.07, alpha: 0.75, turn: 0.5, fly: 0.55, tumble: 1.6 };
const NUMBER = { at: 0.5, room: 0.075 };
const PING = { from: 0.9, gain: 4, width: 0.05, radius: 0.86, grow: 9 };
const LINK = { width: 0.06, alpha: 0.55, clear: 0.86, lit: { width: 0.11, alpha: 1 } };
const WAY = { dash: 0.16, back: 0.24, half: 0.15 };
const alphaOf = (room, foe) => (room.spec.dark ? Math.min(1, foe.seen * FOE.darkGain) : 1);
function glanceOf({ time, calm }, foe) {
if (calm || foe.boss) return GLANCE.alpha;
const now = (time + foe.id * GLANCE.apart) % GLANCE.every;
return GLANCE.alpha * Math.max(0, Math.min(1, now / GLANCE.fade, (GLANCE.open - now) / GLANCE.fade));
}
function drawGlance(pen, foe, share) {
pen.ctx.globalAlpha = share * glanceOf(pen, foe);
if (pen.ctx.globalAlpha > 0) pen.bodies.foes.get(foe).drawEyes(pen);
pen.ctx.globalAlpha = 1;
}
function shownOf(turn) {
const away = Math.abs((turn % 1) - NUMBER.at) - NUMBER.room;
return Math.max(0, Math.min(1, away / SHIELD.half));
}
function traceDash(ctx, bubble, { turn, flown, half, size }) {
const [back, front] = [pointOf(bubble, turn - half), pointOf(bubble, turn + half)];
const middle = pointOf(bubble, turn);
const [out, tumble] = [(SHIELD.fly * size * flown) / bubble.radius, SHIELD.tumble * flown];
const left = middle[0] + (middle[0] - bubble.at[0]) * out;
const top = middle[1] + (middle[1] - bubble.at[1]) * out;
const [dx, dy] = [(front[0] - back[0]) / 2, (front[1] - back[1]) / 2];
const [cos, sin] = [Math.cos(tumble) * (1 - flown / 2), Math.sin(tumble) * (1 - flown / 2)];
const [across, down] = [dx * cos - dy * sin, dx * sin + dy * cos];
ctx.moveTo(left - across, top - down);
ctx.lineTo(left + across, top + down);
}
function drawShield({ ctx, time, calm }, foe, flown) {
const alpha = ctx.globalAlpha;
const size = sizeOf(foe);
const bubble = bubbleOf(foe, SHIELD.radius * size);
for (let i = 0; i < SHIELD.dashes; i++) {
const turn = i / SHIELD.dashes + (time * SHIELD.turn) / TURN;
const shown = shownOf(turn);
ctx.globalAlpha = alpha * SHIELD.alpha * (1 - flown) * shown;
ctx.beginPath();
traceDash(ctx, bubble, { turn, flown: calm ? 0 : flown, half: SHIELD.half * shown, size });
stroke(ctx, foeColour(foe.key), SHIELD.width * Math.sqrt(size));
}
ctx.globalAlpha = alpha;
}
function drawPing({ ctx }, foe, colour) {
ctx.globalAlpha = Math.min(1, (foe.seen - PING.from) * PING.gain);
ctx.beginPath();
ctx.arc(foe.x, foe.y, PING.radius * sizeOf(foe) + Math.max(0, 1 - foe.seen) * PING.grow, 0, TURN);
stroke(ctx, colour, PING.width);
}
function drawBody(pen, scene, foe) {
const { ctx } = pen;
const body = pen.bodies.foes.get(foe);
const alpha = ctx.globalAlpha;
const flown = isShielded(scene.room, foe) ? 0 : body.breaking();
const stands = !body.arriving();
if (stands && flown < 1) drawShield(pen, foe, flown);
drawStriker(pen, foe, () => body.draw(pen));
if (!stands || !foeIsOpen(scene.room, foe)) return;
ctx.globalAlpha = alpha * Math.min(flown, 1 - Math.max(0, body.lunge()));
drawGauge(pen, scene, { foe, colour: foeColour(foe.key) });
}
function drawRaysRound(pen, foe) {
const size = sizeOf(foe);
if (size === 1) {
drawRays(pen, [foe.x, foe.y]);
return;
}
pen.ctx.save();
pen.ctx.translate(foe.x, foe.y);
pen.ctx.scale(size, size);
drawRays(pen, [0, 0]);
pen.ctx.restore();
}
function drawFoe(pen, scene, foe) {
const { room, preview } = scene;
const alpha = alphaOf(room, foe);
if (alpha < 1) drawGlance(pen, foe, 1 - alpha);
if (alpha <= 0) return;
pen.ctx.globalAlpha = alpha;
drawBody(pen, scene, foe);
pen.ctx.globalAlpha = alpha;
if (willBurst(preview, foe)) drawRaysRound(pen, foe);
if (preview?.hits.includes(foe)) drawCorners(pen, [foe.x, foe.y], sizeOf(foe));
if (room.spec.dark && foe.seen > PING.from) drawPing(pen, foe, foeColour(foe.key));
pen.ctx.globalAlpha = 1;
}
function drawLiving(pen, scene, strikes) {
for (const foe of scene.room.foes) {
if (pen.bodies.foes.get(foe).lunge() > 0 === strikes) drawFoe(pen, scene, foe);
}
}
export function drawFoes(pen, scene) {
pen.bodies.foes.forEach((body) => {
if (!body.isBurst()) return;
pen.ctx.globalAlpha = 1;
body.draw(pen);
});
drawLiving(pen, scene, false);
drawLiving(pen, scene, true);
}
function nextOrder(foes, { order }) {
let next = Infinity;
for (const other of foes) if (other.order > order) next = Math.min(next, other.order);
return next;
}
function linkColour(room, first, second) {
if (first.key === undefined) return second.order === nextOrder(room.foes, first) ? COLOURS.ink : null;
return first.id < second.id && room.twist.links(room, first, second) ? foeColour(first.key) : null;
}
function wayBetween(first, second) {
const [dx, dy] = [second.x - first.x, second.y - first.y];
const far = Math.hypot(dx, dy);
return { dx: dx / far, dy: dy / far, far };
}
function traceArrow(ctx, { dx, dy }, [left, top]) {
const [back, down] = [left - dx * WAY.back, top - dy * WAY.back];
ctx.beginPath();
ctx.moveTo(back - dy * WAY.half, down + dx * WAY.half);
ctx.lineTo(left, top);
ctx.lineTo(back + dy * WAY.half, down - dx * WAY.half);
}
function linkBetween({ room, preview }, first, second) {
if (room.spec.dark && (first.seen <= 0 || second.seen <= 0)) return null;
const colour = linkColour(preview?.after ?? room, first, second);
const way = wayBetween(first, second);
const clear = [LINK.clear * sizeOf(first), LINK.clear * sizeOf(second)];
return colour && way.far > clear[0] + clear[1] ? { colour, way, clear } : null;
}
function drawLink(ctx, scene, { first, second }) {
const link = linkBetween(scene, first, second);
if (!link) return;
const { colour, way, clear: [near, far] } = link;
const { alpha, width } = [first, second].every((foe) => willBurst(scene.preview, foe)) ? LINK.lit : LINK;
const isPair = first.key !== undefined;
const end = [second.x - way.dx * far, second.y - way.dy * far];
ctx.globalAlpha = alpha;
ctx.setLineDash(isPair ? [] : [WAY.dash, WAY.dash]);
traceLine(ctx, [first.x + way.dx * near, first.y + way.dy * near], end);
stroke(ctx, colour, width);
ctx.setLineDash([]);
if (isPair) return;
traceArrow(ctx, way, end);
stroke(ctx, colour, width);
}
function drawLinksFrom(ctx, scene, first) {
for (const second of scene.room.foes) if (first !== second) drawLink(ctx, scene, { first, second });
}
const isMarked = ({ key, order }) => key !== undefined || order !== undefined;
export function drawLinks({ ctx }, scene) {
const { foes, over } = scene.room;
if (over || !foes.some(isMarked)) return;
for (const first of foes) drawLinksFrom(ctx, scene, first);
ctx.globalAlpha = 1;
}
