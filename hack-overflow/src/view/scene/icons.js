import { drawFoeIcon } from '../cast/foe/index.js';
import { smooth } from '../cast/springs.js';
import { wordScale } from '../layout.js';
import { COLOURS, sectorColour } from '../palette.js';
import { traceCrown } from '../room/trace.js';
import { circle, clamp, paint } from './pen.js';
const FADE = { from: 1.3, gone: 2.6 };
const GHOST = { size: 29, halo: 15, haloAlpha: 0.22, bob: 2.5, rate: 3 };
const BLINK = { period: 3.7, seconds: 0.14, open: 0.1 };
const GLANCE = { period: 6.3, seconds: 1.3, ease: 0.25, lean: 0.2, shift: 2.5 };
const PHASE = 1.73;
const LOCK = { size: 12, lift: 1, hang: 0.94, swing: 0.17, rate: 2.6 };
const HELD = { units: 1, up: 0.4 };
const DOT = { radius: 4, alpha: 0.5 };
const CROWN = { half: 10, low: 6, alpha: 0.8 };
const EYES = { open: 1, aside: 0 };
function glanceOf(clock) {
const into = clock % GLANCE.period;
if (into > GLANCE.seconds) return 0;
const way = Math.floor(clock / GLANCE.period) % 2 ? -1 : 1;
return way * smooth(into / GLANCE.ease) * smooth((GLANCE.seconds - into) / GLANCE.ease);
}
function idleOf({ time }, room) {
if (!time) return { top: 0, ...EYES };
const clock = time + room.index * PHASE;
const open = clock % BLINK.period < BLINK.seconds ? BLINK.open : EYES.open;
return { top: Math.sin(clock * GHOST.rate) * GHOST.bob, open, aside: glanceOf(clock) };
}
function drawGhost(pen, { room, pixel, alpha, grow }) {
const { ctx } = pen;
const { top, open, aside } = idleOf(pen, room);
const size = GHOST.size * pixel * grow;
ctx.save();
ctx.translate(aside * GLANCE.shift * pixel, top * pixel);
ctx.rotate(aside * GLANCE.lean);
circle(ctx, [0, 0], GHOST.halo * pixel * grow);
paint(ctx, COLOURS.red, alpha * GHOST.haloAlpha);
const look = { sector: room.sector, crown: room.boss, colour: COLOURS.red, eyes: { open, aside } };
drawFoeIcon(ctx, { at: [0, 0], ...look, size, alpha });
ctx.restore();
}
function drawLock(pen, { room, pixel, grow }) {
const { ctx, time } = pen;
const rest = LOCK.size * pixel * grow;
const { size, lift, alpha } = lockPlace(pen, room, rest);
const swing = LOCK.swing * (rest / size);
const angle = time ? Math.sin(time * LOCK.rate + room.index * PHASE) * swing : 0;
ctx.save();
ctx.globalAlpha = alpha;
ctx.translate(0, -lift - LOCK.hang * size);
ctx.rotate(angle);
pen.view.padlock([0, LOCK.hang * size], { size, colour: sectorColour(room.sector) });
ctx.restore();
}
function drawCrown(ctx, { room, pixel, alpha }) {
traceCrown(ctx, [0, CROWN.low * pixel], CROWN.half * pixel);
paint(ctx, sectorColour(room.sector), alpha * CROWN.alpha);
}
function drawDot({ ctx }, look) {
if (look.room.boss) {
drawCrown(ctx, look);
return;
}
circle(ctx, [0, 0], DOT.radius * look.pixel);
paint(ctx, COLOURS.dim, look.alpha * DOT.alpha);
}
const ICONS = { ghost: drawGhost, padlock: drawLock, dot: drawDot };
export function iconScale({ stage, zoom }, room) {
return { pixel: wordScale(stage.size) / (stage.camera.s * room.k), alpha: clamp((FADE.gone - zoom) / (FADE.gone - FADE.from)) };
}
function isVisited({ state }, room) {
const { board, mode, flight } = state;
if (board.here !== room.id) return false;
return mode === 'lock' || flight?.kind === 'lock' || flight?.from?.view === 'spot';
}
export function lockPlace(pen, room, rest) {
const { pixel, alpha } = iconScale(pen, room);
const lift = LOCK.lift * pixel;
if (!isVisited(pen, room)) return { size: rest, lift, alpha };
const up = HELD.up * (1 - LOCK.size * pixel);
return { size: Math.max(rest, HELD.units), lift: Math.max(lift, up), alpha: 1 };
}
export function drawIcon(pen, room, { kind, grow = 1, shown = 1 }) {
const { pixel, alpha } = iconScale(pen, room);
if ((kind !== 'padlock' && alpha * shown <= 0) || grow <= 0) return;
ICONS[kind](pen, { room, pixel, alpha: alpha * shown, grow });
}
