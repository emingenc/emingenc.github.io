import { BOARD, BOARD_FRAME } from '../../core/board.js';
import { powerOf } from '../../core/room/powers.js';
import { hold, smooth } from '../../view/cast/springs.js';
import { BUTTON_ROW, TOP_LINE, wordScale } from '../../view/layout.js';
import { COLOURS, powerColour } from '../../view/palette.js';
import { traceCrown } from '../../view/room/trace.js';
import { boxOf, clamp, line, outline, paint, write } from '../../view/scene/pen.js';
import { MANNER, ONCE } from '../words.js';
import { createDemo, fillBox } from './demo.js';
const PLATE = { colour: COLOURS.bg, alpha: 0.98, cut: 9, line: 1.5, lineAlpha: 0.8, pad: 12, share: 0.085 };
const COLUMN = { edge: 16, above: 12, words: 90, least: 180, most: 300, tall: 300, low: 144 };
const STRIP = { least: 280, most: 420, edge: 8, high: 124, low: 84, gap: 8, clear: 4, top: 8 };
const PICTURE = { shape: 1.29, share: 0.46, less: 0.08, tries: 3, gap: 10 };
const TEXT = { label: 17, title: 44, manner: 17, does: 21, letter: 0.4, least: 15, step: 0.05, steps: 10, fine: 3, slack: 0.01 };
const ABOVE = { title: 1, manner: 5, does: 2, next: 0, beside: 8 };
const LABELS = { won: 'NEW POWER', told: 'YOU WEAR' };
const LABEL_COLOURS = { won: COLOURS.ink, told: COLOURS.pale };
const CROWN = { half: 0.3, low: 0.26, gap: 0.3 };
const MOTION = { comes: 0.2, goes: 0.12, rise: 10, light: 0.6, glow: 0.3, halo: 6, haloAlpha: 0.5 };
const widthOf = (text, size) => text.length * TEXT.letter * size;
const crownRoom = (size) => (2 * CROWN.half + CROWN.gap) * size;
const rowWidth = ({ text, size, crown }) => widthOf(text, size) + (crown ? crownRoom(size) : 0);
const rowsWithin = (text, letters) => text.split(' ').reduce((rows, word) => {
const longer = rows.length ? `${rows.at(-1)} ${word}` : word;
const fits = rows.length && longer.length <= letters;
return fits ? [...rows.slice(0, -1), longer] : [...rows, word];
}, []);
function wrapped(text, size, wide) {
let letters = Math.max(1, Math.floor(wide / (TEXT.letter * size)));
const { length } = rowsWithin(text, letters);
while (letters > 1 && rowsWithin(text, letters - 1).length === length) letters -= 1;
return rowsWithin(text, letters);
}
const labelOf = ({ kind }, sizes) => ({ text: LABELS[kind], size: sizes.label, colour: LABEL_COLOURS[kind], crown: kind === 'won' });
const apartRows = (manner) => ({ card, sizes }, wide) => {
const { title, does } = powerOf(card.name).words;
const sentences = does.split('. ').flatMap((sentence) => wrapped(sentence, sizes.does, wide));
return [
{ ...labelOf(card, sizes), above: 0 },
{ text: title, size: sizes.title, colour: powerColour(card.name), above: ABOVE.title },
{ text: manner, size: sizes.manner, colour: COLOURS.pale, above: ABOVE.manner },
...sentences.map((text, index) => ({ text, size: sizes.does, colour: COLOURS.ink, above: index ? ABOVE.next : ABOVE.does })),
];
};
function ruleRows({ manner, does }, size, wide) {
const [whole, alone] = [`${manner} ${does}`, does].map((text) => wrapped(text, size, wide));
const [first, ...more] = alone.length < whole.length ? [manner, ...alone] : whole;
const row = (text, index) => ({ text: text.replace(/\.$/, ''), size, colour: COLOURS.ink, above: index ? ABOVE.next : ABOVE.does });
const pale = { ...row(manner, 0), colour: COLOURS.pale };
const rest = first.slice(manner.length + 1);
const beside = rest ? [{ ...row(rest, 0), beside: pale, left: widthOf(`${manner} `, size), gap: 0 }] : [];
return { rows: [first.startsWith(manner) ? pale : row(first, 0), ...more.map((text) => row(text, 1))], beside };
}
const closeRows = (manner) => ({ card, sizes }, wide) => {
const { title, does } = powerOf(card.name).words;
const label = labelOf(card, sizes);
const name = { text: title, size: sizes.title, colour: powerColour(card.name), above: 0 };
const { rows, beside } = ruleRows({ manner, does }, sizes.does, wide);
return [name, ...rows, { ...label, beside: name, left: wide - rowWidth(label), gap: ABOVE.beside }, ...beside];
};
function stacked(rows, share) {
let high = 0;
const placed = [];
for (const row of rows.filter(({ beside }) => !beside)) {
high += row.above * share + row.size;
placed.push({ left: 0, ...row, down: high - row.size / 2 });
}
const downOf = (row) => placed[rows.indexOf(row.beside)].down;
const all = [...placed, ...rows.filter(({ beside }) => beside).map((row) => ({ ...row, down: downOf(row) }))];
return { rows: all, high, wide: Math.max(...all.map((row) => row.left + rowWidth(row))) };
}
function fitsOn(block, ground) {
const clear = block.rows.every((row) => !row.beside || row.left >= rowWidth(row.beside) + row.gap);
return clear && block.high <= ground.high && block.wide <= ground.wide + TEXT.slack;
}
function blockAt(words, wide, { rowsOf, step }) {
const share = 1 - step * TEXT.step;
const sized = (size) => Math.max(TEXT.least / words.scale, Math.floor(size * share));
const sizes = { label: sized(TEXT.label), title: sized(TEXT.title), manner: sized(TEXT.manner), does: sized(TEXT.does) };
return { ...stacked(rowsOf({ ...words, sizes }, wide), share), step, name: sizes.title };
}
function blockIn(words, ground, rowsOf) {
for (let step = 0; step < TEXT.steps; step += 1) {
const block = blockAt(words, ground.wide, { rowsOf, step });
if (fitsOn(block, ground)) return block;
}
return null;
}
function largestIn(words, ground, kind) {
const full = blockIn(words, ground, kind(MANNER));
return full && full.step <= TEXT.fine ? full : blockIn(words, ground, kind(ONCE));
}
function wordsOn(words, ground) {
const [apart, close] = [apartRows, closeRows].map((kind) => largestIn(words, ground, kind));
if (apart && (apart.step <= TEXT.fine || !close || apart.name >= close.name)) return apart;
return close ?? { ...blockAt(words, ground.wide, { rowsOf: apartRows(ONCE), step: TEXT.steps - 1 }), tight: true };
}
const padOf = (high) => Math.min(PLATE.pad, high * PLATE.share);
function besideAt(plate, words, share) {
const pad = padOf(plate.high);
const inner = { wide: plate.wide - 2 * pad, high: plate.high - 2 * pad };
const high = Math.min(inner.high, (inner.wide * share) / PICTURE.shape);
const picture = { left: plate.left + pad, top: plate.top + (plate.high - high) / 2, wide: high * PICTURE.shape, high };
const block = wordsOn(words, { wide: inner.wide - picture.wide - pad, high: inner.high });
const at = [picture.left + picture.wide + pad, plate.top + (plate.high - block.high) / 2];
return { plate, picture, block, at };
}
function besideIn(plate, words) {
const places = Array.from({ length: PICTURE.tries }, (_, index) => besideAt(plate, words, PICTURE.share - index * PICTURE.less));
return places.find(({ block }) => !block.tight) ?? places.at(-1);
}
function overIn({ left, top, wide, free }, words) {
const pad = PLATE.pad;
const picture = { left: left + pad, top: top + pad, wide: wide - 2 * pad, high: (wide - 2 * pad) / PICTURE.shape };
const used = picture.high + PICTURE.gap + 2 * pad;
const block = wordsOn(words, { wide: picture.wide, high: free - used });
return { plate: { left, top, wide, high: used + block.high }, picture, block, at: [picture.left, picture.top + picture.high + PICTURE.gap] };
}
function columnPlace({ edges, map, rowTop }, words) {
const room = map.left - edges.left - 2 * COLUMN.edge;
if (room < COLUMN.least) return null;
const [left, top] = [edges.left + COLUMN.edge, edges.top + TOP_LINE + COLUMN.above];
const free = rowTop - COLUMN.words - top;
const wide = Math.min(room, COLUMN.most);
if (free >= COLUMN.tall) return overIn({ left, top, wide, free }, words);
return besideIn({ left, top, wide: room, high: hold(free, STRIP.low, COLUMN.low) }, words);
}
function stripPlace({ edges, map }, words) {
const [least, most] = [edges.left + STRIP.edge, edges.right - STRIP.edge];
const under = map.top - STRIP.gap - STRIP.high;
if (under < edges.top + TOP_LINE + STRIP.clear) {
const top = edges.top + STRIP.top;
return besideIn({ left: least, top, wide: most - least, high: hold(map.top - STRIP.gap - top, STRIP.low, STRIP.high) }, words);
}
const wide = Math.min(most - least, STRIP.most, Math.max(STRIP.least, map.right - map.left));
const left = hold((map.left + map.right - wide) / 2, least, most - wide);
return besideIn({ left, top: under, wide, high: STRIP.high }, words);
}
function groundOf({ stage, edges }) {
const scale = wordScale(stage.size);
const shrunk = (box) => Object.fromEntries(Object.entries(box).map(([side, at]) => [side, at / scale]));
const ground = { scale, edges: shrunk(edges), map: shrunk(boxOf(stage, BOARD_FRAME, BOARD)) };
return { ...ground, rowTop: ground.edges.bottom - BUTTON_ROW / scale };
}
function placeOf(pen, card) {
const ground = groundOf(pen);
const words = { card, scale: ground.scale };
return { ...(columnPlace(ground, words) ?? stripPlace(ground, words)), scale: ground.scale };
}
function tracePlate(ctx, { left, top, wide, high }, cut) {
const [right, bottom] = [left + wide, top + high];
outline(ctx, [
[left + cut, top], [right - cut, top], [right, top + cut], [right, bottom - cut],
[right - cut, bottom], [left + cut, bottom], [left, bottom - cut], [left, top + cut],
]);
}
function drawPlate(ctx, { plate }, { colour, shown, light }) {
const cut = Math.min(PLATE.cut, plate.high / 2);
tracePlate(ctx, plate, cut);
paint(ctx, PLATE.colour, PLATE.alpha * shown);
paint(ctx, colour, MOTION.glow * light * shown);
line(ctx, { colour, width: MOTION.halo, alpha: MOTION.haloAlpha * light * shown });
line(ctx, { colour, width: PLATE.line, alpha: PLATE.lineAlpha * shown });
}
function drawCrown(ctx, [left, middle], { size, colour }) {
const half = CROWN.half * size;
traceCrown(ctx, [left + half, middle + CROWN.low * size], half);
paint(ctx, colour, ctx.globalAlpha);
}
function drawWords(ctx, { block, at: [left, top] }, { colour, shown }) {
for (const row of block.rows) {
const at = [left + row.left, top + row.down];
ctx.globalAlpha = shown;
if (row.crown) drawCrown(ctx, at, { size: row.size, colour });
ctx.globalAlpha = shown;
write(ctx, row.text, { at: [at[0] + (row.crown ? crownRoom(row.size) : 0), at[1]], size: row.size, colour: row.colour });
}
ctx.globalAlpha = 1;
}
function drawPicture({ ctx, stage }, { picture, scale }, { demo, rise, shown }) {
const box = {
left: picture.left * scale, top: (picture.top + rise) * scale, width: picture.wide * scale, height: picture.high * scale,
};
demo.draw(box);
stage.usePixels();
if (shown < 1) fillBox(ctx, box, 1 - shown);
}
function drawCard(pen, place, look) {
const { ctx } = pen;
ctx.save();
ctx.scale(place.scale, place.scale);
ctx.translate(0, look.rise);
drawPlate(ctx, place, look);
drawWords(ctx, place, look);
ctx.restore();
drawPicture(pen, place, look);
}
const cardOf = ({ mode, board }) => (mode === 'board' ? board.card ?? null : null);
function stepCard(held, seconds, state) {
const card = cardOf(state);
if (card && card !== held.card) {
Object.assign(held, { card, age: 0, place: null });
held.demo.show(card.name);
}
const change = card ? seconds / MOTION.comes : -seconds / MOTION.goes;
held.shown = held.calm ? Number(Boolean(card)) : clamp(held.shown + change);
held.age += seconds;
if (held.shown > 0) held.demo.step(seconds);
}
function placeNow(held, pen) {
if (pen.state.mode !== 'board') return held.place;
const { size: { width, height }, camera } = pen.stage;
const key = [width, height, camera.x, camera.y, camera.s].join(' ');
if (!held.place || held.key !== key) Object.assign(held, { key, place: placeOf(pen, held.card) });
return held.place;
}
function paintCard(held, pen) {
if (!held.card || held.shown <= 0) return;
const place = placeNow(held, pen);
if (!place) return;
const shown = smooth(held.shown);
const light = held.calm ? 0 : clamp(1 - held.age / MOTION.light);
drawCard(pen, place, { colour: powerColour(held.card.name), shown, light, rise: (1 - shown) * MOTION.rise, demo: held.demo });
}
export function createPowerCard(kit, makeDemo = createDemo) {
const held = { calm: kit.calm, demo: makeDemo(kit), card: null, age: 0, shown: 0, place: null, key: '' };
return {
step: (seconds, state) => stepCard(held, seconds, state),
draw: (pen) => paintCard(held, pen),
};
}
