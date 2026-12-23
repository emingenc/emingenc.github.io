import { smooth } from '../cast/springs.js';
import { COLOURS, FONT, sectorColour } from '../palette.js';
import { boardness, countLayout, drawCount } from './hud-count.js';
import { drawFoes, foeRow } from './hud-foes.js';
import { drawHearts, heartsOf } from './hud-hearts.js';
import { HUD_SECONDS, createHudMotion } from './hud-motion.js';
import { clamp, drawLarge, line, outline, paint, write } from './pen.js';
const WORDMARK = 'HACK://OVERFLOW';
const ROW = { top: 34, left: 20, right: 20 };
const SLIDE = { rise: 80 };
const SHEETS = { below: 22, gap: 15, wide: 6, high: 3.5, live: 1.3, line: 1.5 };
const PULSE = { swell: 1, reach: 2.6, width: 1.5 };
const WORDS = { size: 16, beside: 8, heart: 25, inset: 12, comes: 6, goes: 4 };
const ARRIVED = 0.02;
const MARK = { size: 30, above: 34, least: 78, clear: 10, wide: 0.8, line: 62 };
const RESTART = {
radius: 20, width: 4, from: -1.2, sweep: 5.2, seconds: 0.85, after: 0.2, fade: 0.2, alpha: 0.85, clear: 70, apart: 2.8,
};
const ARROW = { front: 7, back: 6, side: 4 };
function traceSheet(ctx, [left, top], part) {
const [wide, high] = [SHEETS.wide * part, SHEETS.high * part];
outline(ctx, [[left - wide, top], [left, top - high], [left + wide, top], [left, top + high]]);
}
function emptySheet(ctx, at) {
traceSheet(ctx, at, 1);
line(ctx, { colour: COLOURS.dim, width: SHEETS.line });
}
function pulseOf({ pulse }, index) {
if (pulse?.index !== index || pulse.age >= HUD_SECONDS.pulse) return 0;
return Math.sin((pulse.age / HUD_SECONDS.pulse) * Math.PI);
}
function paintWon(ctx, at, { motion, index }) {
const colour = sectorColour(motion.run.sector);
const swell = pulseOf(motion, index);
traceSheet(ctx, at, 1 + PULSE.swell * swell);
paint(ctx, colour);
if (!swell) return;
const done = motion.pulse.age / HUD_SECONDS.pulse;
traceSheet(ctx, at, 1 + PULSE.reach * smooth(done));
line(ctx, { colour, width: PULSE.width, alpha: 1 - done });
}
function paintSheet(ctx, place, { motion, index }) {
const { live, dot } = motion;
const at = place(index);
if (index < live) return paintWon(ctx, at, { motion, index });
if (index > live) return emptySheet(ctx, at);
if (Math.abs(dot.value - live) > ARRIVED) emptySheet(ctx, at);
traceSheet(ctx, place(dot.value), SHEETS.live);
return paint(ctx, COLOURS.ink);
}
function shownFor({ since, calm }, seconds) {
if (since >= seconds) return 0;
return calm ? 1 : clamp(Math.min(since * WORDS.comes, (seconds - since) * WORDS.goes));
}
function fadedWords(ctx, text, { shown, ...look }) {
if (!shown) return;
ctx.globalAlpha = shown;
write(ctx, text, { size: WORDS.size, colour: COLOURS.ink, ...look });
ctx.globalAlpha = 1;
}
const canSay = ({ state }, { arrived }) => arrived && !state.legend;
function drawDepth(pen, motion, middle) {
const { ctx, edges } = pen;
const { run: { depth }, layer } = motion;
if (depth < 2) return;
const text = `LAYER ${layer.index + 1} OF ${depth}`;
const shown = canSay(pen, motion) ? shownFor(motion, HUD_SECONDS.layerWords) : 0;
ctx.font = `${WORDS.size}px ${FONT}`;
const aside = smooth(shown) * (WORDS.beside + ctx.measureText(text).width) / 2;
const top = edges.top + ROW.top + SHEETS.below;
const place = (index) => [middle - aside + (index - (depth - 1) / 2) * SHEETS.gap, top];
for (let index = 0; index < depth; index += 1) paintSheet(ctx, place, { motion, index });
fadedWords(ctx, text, { shown, at: [middle - aside + (depth * SHEETS.gap) / 2 + WORDS.beside, top], align: 'left' });
}
function drawHealed(pen, motion) {
if (!motion.layer.healed || !canSay(pen, motion)) return;
const { ctx, edges } = pen;
const at = [edges.left + WORDS.inset, edges.top + ROW.top + WORDS.heart];
const shown = shownFor(motion, HUD_SECONDS.healedWords);
fadedWords(ctx, `${heartsOf(motion.layer)} LIVES AGAIN`, { shown, at, align: 'left' });
}
function drawRow(pen, motion, right) {
if (!motion.presence && !motion.shows) return;
const { ctx, edges } = pen;
const row = foeRow(pen, motion.layer, right);
ctx.save();
ctx.translate(0, (smooth(motion.presence) - 1) * (edges.top + SLIDE.rise));
drawHearts(pen, motion, ROW.top);
drawFoes(pen, motion, { row, top: ROW.top });
drawDepth(pen, motion, row.middle);
drawHealed(pen, motion);
ctx.restore();
}
function signSpot(stage, { frame, room }, radius) {
const clear = Math.max(RESTART.clear, radius * RESTART.apart);
const [left, top] = stage.pixelOf(frame, [0, 0]);
const hero = stage.pixelOf(frame, [room.hero.x, room.hero.y]);
const [across, down] = [left - hero[0], top - hero[1]];
const gap = Math.hypot(across, down);
if (gap >= clear) return [left, top];
if (!gap) return [left, top + clear];
return [hero[0] + (across / gap) * clear, hero[1] + (down / gap) * clear];
}
function traceArrowTip(ctx, [left, top], part) {
ctx.beginPath();
ctx.moveTo(left + ARROW.front * part, top);
ctx.lineTo(left - ARROW.back * part, top - ARROW.back * part);
ctx.lineTo(left - ARROW.side * part, top + ARROW.front * part);
}
function drawSign(ctx, [left, top], { since, calm, radius }) {
const shown = calm ? 1 : clamp((since - RESTART.after) / RESTART.fade);
if (!shown) return;
const alpha = shown * RESTART.alpha;
const angle = RESTART.from + (calm ? 1 : clamp(since / RESTART.seconds)) * RESTART.sweep;
const part = radius / RESTART.radius;
ctx.beginPath();
ctx.arc(left, top, radius, RESTART.from, angle);
line(ctx, { colour: COLOURS.ink, width: RESTART.width * part, alpha });
traceArrowTip(ctx, [left + Math.cos(angle) * radius, top + Math.sin(angle) * radius], part);
paint(ctx, COLOURS.ink, alpha);
}
function drawRestart({ ctx, stage, calm, state }) {
if (state.mode !== 'room') return;
const layer = state.run.layers.at(-1);
if (layer.room.over !== 'lost') return;
const radius = Math.max(RESTART.radius, layer.frame.k * stage.camera.s);
drawSign(ctx, signSpot(stage, layer, radius), { since: layer.since, calm, radius });
}
function tallMark({ ctx, stage, scale, edges, roomBox }) {
const { width, height } = stage.size;
if (scale > 1 || height <= width) return null;
ctx.font = `${MARK.size}px ${FONT}`;
const size = (MARK.size * MARK.wide * width) / ctx.measureText(WORDMARK).width;
const top = edges.top + MARK.line;
if (roomBox.top - top < size) return null;
return { size, at: [edges.middle, (top + roomBox.top) / 2], align: 'center' };
}
function firstMark({ edges, roomBox }) {
const top = Math.max(edges.top + MARK.least, roomBox.top - MARK.above);
if (roomBox.top - top >= MARK.clear) return { at: [edges.middle, top], align: 'center' };
return { at: [edges.right - ROW.right, edges.top + ROW.top], align: 'right' };
}
function writeMark(ctx, { shown, at, align, size = MARK.size }) {
if (!shown) return;
ctx.globalAlpha = shown;
write(ctx, WORDMARK, { size, colour: COLOURS.teal, at, align });
ctx.globalAlpha = 1;
}
function drawWordmark(pen, { title }) {
const { ctx, state, edges, roomBox } = pen;
writeMark(ctx, { shown: boardness(state), at: [edges.left + ROW.left, edges.top + ROW.top] });
if (roomBox) writeMark(ctx, { shown: title, ...(tallMark(pen) ?? firstMark(pen)) });
}
function drawLine(pen, motion) {
const count = countLayout(pen, motion, ROW);
drawRow(pen, motion, count.left);
drawCount(pen, motion, count);
drawWordmark(pen, motion);
}
function drawHud(pen, motion) {
motion.watch(pen.state);
drawLarge(pen, (large) => drawLine(large, motion));
drawRestart(pen);
}
export function createHud(calm) {
const motion = createHudMotion(calm);
return {
step: motion.step,
draw: (pen) => drawHud(pen, motion),
drawTitle: (pen) => drawLarge(pen, (large) => drawWordmark(large, motion)),
};
}
