import { holds, rimPoint, rimPosition } from '../../core/geometry.js';
import { COLOURS } from '../palette.js';
import { drawCorners, drawRays } from './rays.js';
import { widestLine } from './slim.js';
import { TURN, drawCross, paint, stroke, traceLine } from './trace.js';
const CANCEL = { reach: 0.36, width: 0.13, edge: 0.26 };
const TREMBLE = 0.07;
const SPIDER = { far: 9, sense: 5 };
const WAY = { first: 1.3, last: 0.9, gap: 0.7, radius: 0.12, grow: 0.07, speed: 1.4, come: 0.2 };
const GLOW = [{ width: 0.8, alpha: 0.35, core: false }, { width: 0.34, alpha: 0.8, core: false }, { width: 0.13, alpha: 1, core: true }];
const closenessOf = (spider) => Math.max(0, 1 - (spider.gap ?? SPIDER.far) / SPIDER.sense);
function wayLeft({ rim, hero }, spider) {
const ahead = (rimPosition(rim, [hero.x, hero.y]) - spider.at) * spider.turn;
return ((ahead % rim.length) + rim.length) % rim.length;
}
function drawWay({ ctx, time, calm }, room, spider) {
if (room.over || spider.fleeing > 0 || !spider.turn) return;
const end = wayLeft(room, spider) - WAY.last;
const close = closenessOf(spider);
const radius = WAY.radius + WAY.grow * close;
ctx.beginPath();
for (let along = WAY.first + ((time * WAY.speed) % WAY.gap); along < end; along += WAY.gap) {
const [left, top] = rimPoint(room.rim, spider.at + along * spider.turn);
ctx.moveTo(left + radius, top);
ctx.arc(left, top, radius, 0, TURN);
}
paint(ctx, COLOURS.red, calm ? 1 : Math.min(1, room.time / WAY.come));
}
function willSquash(preview, at) {
return Boolean(preview && !preview.hits.length && preview.parts.some((shape) => holds(shape, at)));
}
export function joltOf(blow, swing) {
if (!blow || !swing) return null;
const { way, who, striker } = blow;
return { shift: [way[0] * TREMBLE * swing, way[1] * TREMBLE * swing], who, striker };
}
export function drawStriker({ ctx, jolt }, thing, draw) {
ctx.save();
if (jolt?.striker === thing) ctx.translate(...jolt.shift);
draw();
ctx.restore();
}
export function drawSpider(pen, { room, preview }, spider) {
const body = pen.bodies.spiders.get(spider);
if (spider.away > 0) {
body.draw(pen);
return;
}
const at = rimPoint(room.rim, spider.at).slice(0, 2);
const scared = willSquash(preview, at);
drawWay(pen, room, spider);
drawStriker(pen, spider, () => body.draw(pen, { scared }));
if (scared) drawRays(pen, at);
if (preview?.bites.includes(spider)) drawCorners(pen, body.pose()?.at ?? at);
}
export function drawDash(pen, room) {
if (!room.dash) return;
const { ctx } = pen;
ctx.save();
ctx.globalCompositeOperation = 'lighter';
ctx.lineCap = 'round';
for (const path of room.dash.paths.filter((one) => one.head)) {
const colour = path.who === 'twin' ? COLOURS.violet : pen.colour;
const most = widestLine(room, path.from, path.head);
for (const { width, alpha, core } of GLOW) {
ctx.globalAlpha = alpha;
traceLine(ctx, path.from, path.head);
stroke(ctx, core ? COLOURS.ink : colour, Math.min(width, most));
}
}
ctx.restore();
}
export function drawBodies({ ctx, bodies, jolt }) {
for (const who of ['twin', 'hero']) bodies[who]?.draw({ ctx, shift: jolt?.who === who ? jolt.shift : null });
}
export function drawCancel({ ctx, bodies }) {
drawCross(ctx, bodies.hero.pose().chest, { ...CANCEL, colour: COLOURS.ink });
}
