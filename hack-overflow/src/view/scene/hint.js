import { BOARD, BOARD_FRAME } from '../../core/board.js';
import { BUTTON_ROW, TOP_LINE } from '../layout.js';
import { COLOURS, sectorColour } from '../palette.js';
import { boxOf, write } from './pen.js';
import { brimOf, fitted, paintBacking, wrapped } from './rows.js';
const HINT = { below: 34, gap: 18, under: 20, least: 20, margin: 12, pad: 8, rim: 5 };
const PLAIN = { size: 26, alpha: 0.85, colour: COLOURS.ink };
const NAME = { size: 32, alpha: 1 };
const LEAD = 1.1;
const MAP = { edge: 16, gap: 10, least: 180 };
const BUTTONS = { side: 100, pair: 184, power: 246, wide: 600 };
const LEAST_LETTERS = 20;
const half = ({ size }) => size / 2;
const rowTop = ({ edges, scale }) => edges.bottom - BUTTON_ROW / scale;
function sentencesOf({ state: { hint, call }, say }) {
const name = call ? { ...NAME, colour: sectorColour(call.sector) } : PLAIN;
return hint.split('\n').map((text, i) => ({ ...(i ? PLAIN : name), text: say(text) }));
}
function stacked(ctx, sentences, room) {
const share = Math.min(...sentences.map(({ text, size }) => fitted(ctx, text, { size, room }).size / size));
const rows = [];
for (const sentence of sentences) {
const row = { ...sentence, ...fitted(ctx, sentence.text, { size: Math.floor(sentence.size * share), room }) };
const above = rows.at(-1);
rows.push({ ...row, down: above ? above.down + (half(above) + half(row)) * LEAD : 0 });
}
const [first, last] = [rows[0], rows.at(-1)];
return { rows, first, last, deep: last.down, width: Math.max(...rows.map(({ width }) => width)) };
}
const acrossOf = ({ edges }) => [edges.left + HINT.margin, edges.right - HINT.margin];
function mapBoxOf({ stage, scale }) {
const { left, top, bottom } = boxOf(stage, BOARD_FRAME, BOARD);
return { left: left / scale, top: top / scale, bottom: bottom / scale };
}
function columnPlace(pen, map) {
const { ctx, edges } = pen;
const room = map.left - edges.left - 2 * MAP.edge;
if (room < MAP.least) return null;
const inRows = (sentence) => wrapped(ctx, sentence.text, { size: sentence.size, room }).map((text) => ({ ...sentence, text }));
const { rows, last, deep } = stacked(ctx, sentencesOf(pen).flatMap(inRows), room);
return { rows, at: [edges.left + MAP.edge, rowTop(pen) - MAP.gap - half(last) - deep], align: 'left' };
}
function hasPowerInMiddle({ state, scale, edges }) {
const wide = edges.right - edges.left;
return Boolean(state.power) && wide * scale < BUTTONS.wide && wide < edges.bottom - edges.top;
}
function betweenButtons(pen) {
const { state, scale, edges } = pen;
if (hasPowerInMiddle(pen)) return [edges.middle, edges.middle];
const atLeft = state.mode === 'board' && state.board.echo ? BUTTONS.pair : BUTTONS.side;
const atRight = state.power ? BUTTONS.power : BUTTONS.side;
return [edges.left + atLeft / scale, edges.right - atRight / scale];
}
function meetsButtons(pen, width) {
const [left, right] = betweenButtons(pen);
return pen.edges.middle - width / 2 < left || pen.edges.middle + width / 2 > right;
}
function groundsOf(pen, map) {
const { edges, scale, state } = pen;
const across = acrossOf(pen);
return [
{ across, down: [map.bottom + MAP.gap, rowTop(pen)], isBelow: true, least: 0 },
{ across, down: [state.board.card ? map.top : edges.top + TOP_LINE, map.top], least: 0 },
{ across: betweenButtons(pen), down: [map.bottom, edges.bottom], least: LEAST_LETTERS / scale },
];
}
function onGround(ctx, sentences, { across: [left, right], down: [top, bottom], isBelow, least }) {
if (right <= left) return null;
const { rows, first, last, deep } = stacked(ctx, sentences, right - left);
const free = bottom - top - half(first) - deep - half(last);
if (free < 0 || last.size < least) return null;
return { rows, at: [(left + right) / 2, top + (isBelow ? 0 : free / 2) + half(first)], align: 'center' };
}
function stripPlace(pen, map, sentences) {
const places = groundsOf(pen, map).map((ground) => onGround(pen.ctx, sentences, ground));
return places.find(Boolean) ?? null;
}
const inOneRow = ([name, line]) => [{ ...name, text: `${name.text}: ${line.text}` }];
function mapPlace(pen) {
const map = mapBoxOf(pen);
const sentences = sentencesOf(pen);
const place = columnPlace(pen, map) ?? stripPlace(pen, map, sentences);
return place ?? (pen.state.call ? stripPlace(pen, map, inOneRow(sentences)) : null);
}
function topOf(pen, deep) {
const { stage, scale, edges, roomBox } = pen;
const below = roomBox
? roomBox.bottom + brimOf(pen, 'below') + HINT.gap
: boxOf(stage, BOARD_FRAME, BOARD).bottom / scale + HINT.below;
return Math.min(below, edges.bottom - HINT.least - deep);
}
function freeTop(pen, { last, deep, width }, banner) {
const top = Math.max(topOf(pen, deep), banner + HINT.under);
const hidden = top + deep + half(last) > rowTop(pen) && meetsButtons(pen, width);
return hidden ? { top: rowTop(pen) - HINT.rim - half(last) - deep, raised: true } : { top, raised: false };
}
function roomPlace(pen, banner) {
const [left, right] = acrossOf(pen);
const lines = stacked(pen.ctx, sentencesOf(pen), right - left);
const { rows, first, last, deep, width } = lines;
const { top, raised } = freeTop(pen, lines, banner);
if (raised && banner) return null;
const wide = width + 2 * HINT.pad;
const box = [pen.edges.middle - wide / 2, top - half(first) - HINT.rim, wide, half(first) + deep + half(last) + 2 * HINT.rim];
return { rows, at: [pen.edges.middle, top], align: 'center', backing: raised || rows.length > 1 ? box : null };
}
function placeOf(pen, banner) {
const { mode, call } = pen.state;
const free = mode === 'board' ? mapPlace(pen) : null;
return free ?? (call ? null : roomPlace(pen, banner));
}
function paintHint(ctx, { rows, at: [across, top], align, backing }, shown) {
ctx.globalAlpha = shown;
if (backing) paintBacking(ctx, backing);
for (const { text, size, colour, alpha, down } of rows) {
ctx.globalAlpha = alpha * shown;
write(ctx, text, { at: [across, top + down], size, colour, align });
}
}
export function hintOf(pen, banner) {
const { ctx, state } = pen;
if (!state.hint) return null;
if (state.mode === 'flight' || state.mode === 'lock') return { text: state.hint, paint: null };
const place = placeOf(pen, banner);
return place && { text: state.hint, paint: (shown) => paintHint(ctx, place, shown) };
}
