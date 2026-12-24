import { sharedWall } from '../../core/board.js';
import { distance } from '../../core/geometry.js';
import { KERNEL, ROOMS, roomById } from '../../core/levels.js';
import { smooth } from '../cast/springs.js';
import { circuitSeed } from '../circuits.js';
import { COLOURS, sectorColour } from '../palette.js';
import { drawIcon, iconScale } from './icons.js';
import { TURN, clamp, line, outline, paint, segment } from './pen.js';
const PIECES = [...ROOMS, KERNEL];
const TONES = { closed: '#070d18', open: '#0a1626', wall: '#2a4568' };
const WALL = 0.14;
const SOLVED = { alpha: 0.24, glow: 0.62, flow: 4, gap: 0.5 };
const GLOW = { inset: 0.93, width: 0.5, soft: 1.7, softAlpha: 0.38, core: 0.16, low: 0.65, period: 1.8, tip: 0.2, tipWidth: 0.54 };
const BIRTH = { wait: 0.45, gap: 0.35, seconds: 0.6 };
const POP = { seconds: 0.28, past: 2.4 };
const REVEAL = { from: 0.12, seconds: 0.4, part: 0.8, hold: 0.6, fade: 1.6, width: 0.13 };
const KERNEL_OUTLINE = { wait: 0.3, seconds: 0.9 };
const REFUSED = { rate: 46, decay: 9, reach: 0.11, tilt: 0.55, mark: 0.6, width: 0.2, size: 11 };
const around = (shape) => shape.reduce((sum, corner, i) => sum + distance(corner, shape[(i + 1) % shape.length]), 0);
function ringOf(shape) {
const inner = shape.map((corner) => [corner[0] * GLOW.inset, corner[1] * GLOW.inset]);
return { inner, length: around(inner) };
}
const RINGS = new Map(PIECES.map((room) => [room.id, ringOf(room.shape)]));
function birthOf({ state, calm }, room) {
const { news, arrived } = state.board;
const place = news.indexOf(room.id);
return place < 0 || calm ? null : arrived - BIRTH.wait - place * BIRTH.gap;
}
export function bornOf(pen, room) {
if (room.kernel) {
if (pen.kernel.hidden) return 0;
return pen.calm ? 1 : clamp((pen.kernel.age - KERNEL_OUTLINE.wait) / KERNEL_OUTLINE.seconds);
}
const age = birthOf(pen, room);
return age === null ? 1 : clamp(age / BIRTH.seconds);
}
function popOf(pen, room) {
const age = birthOf(pen, room);
if (age === null) return 1;
const back = clamp((age - BIRTH.seconds) / POP.seconds) - 1;
return 1 + back * back * ((POP.past + 1) * back + POP.past);
}
const refusedAt = ({ refused }, room) => (refused?.room === room.id && refused.age <= REFUSED.mark ? refused : null);
function noOf(pen, room) {
const refused = refusedAt(pen, room);
if (pen.calm || !refused) return 0;
return Math.sin(refused.age * REFUSED.rate) * Math.exp(-refused.age * REFUSED.decay);
}
export function useRoomFrame(pen, room) {
pen.stage.useFrame({ x: room.x + noOf(pen, room) * REFUSED.reach, y: room.y, k: room.k });
}
export function paintSolved(pen, room, part = 1) {
const { here, arrived } = pen.state.board;
if (part <= 0) return;
if (!pen.stage.world) {
pen.view.floor(room.shape, {
colour: sectorColour(room.sector), seed: circuitSeed(`${room.id}0`),
alpha: SOLVED.alpha * part, glow: SOLVED.glow * part, flow: room.id === here && arrived < SOLVED.flow,
});
}
outline(pen.ctx, room.shape);
line(pen.ctx, { colour: COLOURS.bg, width: SOLVED.gap, alpha: part });
}
function breathOf({ time }) {
if (!time) return 1;
return 1 - (1 - GLOW.low) * (1 - Math.sin((time / GLOW.period) * TURN)) / 2;
}
function paintOutline(pen, room, born) {
const { ctx } = pen;
const { inner, length } = RINGS.get(room.id);
const colour = sectorColour(room.sector);
const light = breathOf(pen);
outline(ctx, inner);
ctx.setLineDash([length * born, length]);
line(ctx, { colour, width: GLOW.soft, alpha: GLOW.softAlpha * light });
line(ctx, { colour, width: GLOW.width, alpha: light });
line(ctx, { colour: COLOURS.ink, width: GLOW.core, alpha: light });
if (born < 1) {
ctx.setLineDash([0, length * Math.max(0, born - GLOW.tip), length * Math.min(born, GLOW.tip), length]);
line(ctx, { colour: COLOURS.ink, width: GLOW.tipWidth });
}
ctx.setLineDash([]);
}
function paintNo(pen, room, refused) {
const { ctx } = pen;
const fade = pen.calm ? 1 : 1 - refused.age / REFUSED.mark;
outline(ctx, room.shape);
line(ctx, { colour: COLOURS.red, width: REFUSED.width, alpha: fade });
const { pixel, alpha } = iconScale(pen, room);
ctx.save();
ctx.globalAlpha = alpha * clamp(fade * 2);
ctx.rotate(noOf(pen, room) * REFUSED.tilt);
pen.view.padlock([0, 0], { size: REFUSED.size * pixel, colour: COLOURS.red });
ctx.restore();
}
function paintGround(pen, room, born) {
const { ctx } = pen;
outline(ctx, room.shape);
if (!pen.stage.world) {
paint(ctx, TONES.closed);
if (born > 0) paint(ctx, TONES.open, born);
}
line(ctx, { colour: TONES.wall, width: WALL });
}
function paintDot(pen, room, born) {
const refused = refusedAt(pen, room);
const back = refused ? refused.age / REFUSED.mark : 1;
drawIcon(pen, room, { kind: 'dot', shown: (1 - born) * back });
}
function paintIcons(pen, room, { born, pending }) {
if (born < 1) paintDot(pen, room, born);
else drawIcon(pen, room, { kind: pending ? 'padlock' : 'ghost', grow: popOf(pen, room) });
}
export function paintDark(pen, room, status) {
const { born, shut } = status;
paintGround(pen, room, born);
if (born > 0) paintOutline(pen, room, born);
if (!room.kernel && !shut) paintIcons(pen, room, status);
const refused = refusedAt(pen, room);
if (refused) paintNo(pen, room, refused);
}
function doorOf(board, id) {
const room = roomById(id);
const walls = room.from.filter((from) => board.solved.includes(from))
.map((from) => sharedWall(room.index, roomById(from).index));
return walls.find(Boolean) ?? null;
}
export function drawReveal({ ctx, state, calm }, id) {
const { board } = state;
const wall = doorOf(board, id);
const since = board.arrived - REVEAL.from;
if (calm || !wall || since <= 0) return;
const grown = smooth(since / REVEAL.seconds) * REVEAL.part;
const alpha = 1 - clamp((since - REVEAL.hold) * REVEAL.fade);
if (alpha <= 0) return;
const middle = [(wall[0][0] + wall[1][0]) / 2, (wall[0][1] + wall[1][1]) / 2];
const towards = (corner) => [middle[0] + (corner[0] - middle[0]) * grown, middle[1] + (corner[1] - middle[1]) * grown];
segment(ctx, towards(wall[0]), towards(wall[1]));
line(ctx, { colour: COLOURS.ink, width: REVEAL.width, alpha });
}
