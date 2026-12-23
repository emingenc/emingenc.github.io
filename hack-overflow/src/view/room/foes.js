import { foeIsOpen } from '../../core/room.js';
import { COLOURS, foeColour } from '../palette.js';
import { bubbleOf, pointOf } from './bubble.js';
import { drawStriker } from './cast.js';
import { drawGauge, willBurst } from './gauge.js';
import { drawRays } from './rays.js';
import { TURN, stroke, traceLine } from './trace.js';
const FOE = { darkGain: 1.4 };
const GLANCE = { every: 2, open: 1.2, fade: 0.2, apart: 0.7, alpha: 0.9 };
const SHIELD = { plates: 6, radius: 0.78, half: 0.041, width: 0.13, edge: 0.07, turn: 0.7, fly: 0.55, tumble: 1.6 };
const NUMBER = { at: 0.5, room: 0.075 };
const CORNERS = { width: 0.14, reach: 1.05, swing: 0.1, rate: 16, inner: 0.6 };
const PING = { from: 0.9, gain: 4, width: 0.05, radius: 0.86, grow: 9 };
const LINK = { width: 0.06, alpha: 0.55, clear: 0.86, lit: { width: 0.11, alpha: 1 } };
const WAY = { dash: 0.16, back: 0.24, half: 0.15 };
const DIAGONALS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const alphaOf = (room, foe) => (room.spec.dark ? Math.min(1, foe.seen * FOE.darkGain) : 1);
function glanceOf({ time, calm }, foe) {
if (calm) return GLANCE.alpha;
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
function tracePlate(ctx, bubble, { turn, flown, half }) {
const [back, front] = [pointOf(bubble, turn - half), pointOf(bubble, turn + half)];
const middle = pointOf(bubble, turn);
const [out, tumble] = [(SHIELD.fly * flown) / bubble.radius, SHIELD.tumble * flown];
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
const bubble = bubbleOf(foe, SHIELD.radius);
for (let i = 0; i < SHIELD.plates; i++) {
const turn = i / SHIELD.plates + (time * SHIELD.turn) / TURN;
const shown = shownOf(turn);
ctx.globalAlpha = alpha * (1 - flown) * shown;
ctx.beginPath();
tracePlate(ctx, bubble, { turn, flown: calm ? 0 : flown, half: SHIELD.half * shown });
stroke(ctx, COLOURS.bg, SHIELD.width + SHIELD.edge);
stroke(ctx, COLOURS.ink, SHIELD.width);
}
ctx.globalAlpha = alpha;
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
ctx.beginPath();
ctx.arc(foe.x, foe.y, PING.radius + Math.max(0, 1 - foe.seen) * PING.grow, 0, TURN);
stroke(ctx, colour, PING.width);
}
function drawBody(pen, scene, foe) {
const { ctx } = pen;
const body = pen.bodies.foes.get(foe);
const [alpha, open] = [ctx.globalAlpha, foeIsOpen(scene.room, foe)];
const flown = open ? body.breaking() : 0;
if (flown < 1) drawShield(pen, foe, flown);
drawStriker(pen, foe, () => body.draw(pen));
if (!open) return;
ctx.globalAlpha = alpha * Math.min(flown, 1 - Math.max(0, body.lunge()));
drawGauge(pen, scene, { foe, colour: foeColour(foe.key) });
}
function drawFoe(pen, scene, foe) {
const { room, preview } = scene;
const alpha = alphaOf(room, foe);
if (alpha < 1) drawGlance(pen, foe, 1 - alpha);
if (alpha <= 0) return;
pen.ctx.globalAlpha = alpha;
drawBody(pen, scene, foe);
pen.ctx.globalAlpha = alpha;
if (willBurst(preview, foe)) drawRays(pen, [foe.x, foe.y]);
if (preview?.hits.includes(foe)) drawCorners(pen, foe);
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
function linkColour(foes, first, second) {
if (first.key !== undefined) return first.key === second.key && first.id < second.id ? foeColour(first.key) : null;
return second.order === nextOrder(foes, first) ? COLOURS.ink : null;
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
function drawLink(ctx, { room, preview }, { first, second }) {
if (room.spec.dark && (first.seen <= 0 || second.seen <= 0)) return;
const colour = linkColour(room.foes, first, second);
const way = wayBetween(first, second);
if (!colour || way.far <= LINK.clear * 2) return;
const { alpha, width } = willBurst(preview, first) && willBurst(preview, second) ? LINK.lit : LINK;
const isPair = first.key !== undefined;
const end = [second.x - way.dx * LINK.clear, second.y - way.dy * LINK.clear];
ctx.globalAlpha = alpha;
ctx.setLineDash(isPair ? [] : [WAY.dash, WAY.dash]);
traceLine(ctx, [first.x + way.dx * LINK.clear, first.y + way.dy * LINK.clear], end);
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
