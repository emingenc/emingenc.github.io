import { BOARD, BOARD_FRAME } from '../../core/board.js';
import { hold, smooth } from '../cast/springs.js';
import { BUTTON_ROW, isWide } from '../layout.js';
import { COLOURS, FONT } from '../palette.js';
import { offBody } from '../room/aim.js';
import { TURN, boxOf, drawLarge, line, segment, write } from './pen.js';
const BACKING = 'rgba(7,11,20,.8)';
const SOFT = { comes: 0.2, goes: 0.15 };
const HALO = 0.85;
const HINT = { size: 26, below: 34, gap: 18, under: 20, least: 20, margin: 12, alpha: 0.85, pad: 8, rim: 5 };
const HINT_LEAD = 1.1;
const MAP = { edge: 16, gap: 10, line: 50, least: 180 };
const BUTTON_SIDE = 100;
const BUTTON_PAIR = 184;
const BANNER = { gap: 10, near: 4, pad: 12, rim: 8, edge: 10 };
const TITLE = { size: 30, high: 30 };
const LINE = { size: 24, high: 28 };
const GHOST = { rate: 0.55, run: 1.6, alpha: 0.6, fade: 0.6, width: 3, dash: 9, space: 8 };
const RING = { radius: 8, from: 0.55, grow: 70, alpha: 0.9, fade: 2 };
function fitted(ctx, text, { size, room }) {
ctx.font = `${size}px ${FONT}`;
const { width } = ctx.measureText(text);
return width > room ? { size: Math.floor((size * room) / width), width: room } : { size, width };
}
function haloOf({ stage, scale, state }) {
return (HALO * state.run.layers.at(-1).frame.k * stage.camera.s) / scale;
}
function hintTop(pen, deep) {
const { stage, scale, edges, roomBox } = pen;
const below = roomBox
? roomBox.bottom + haloOf(pen) + HINT.gap
: boxOf(stage, BOARD_FRAME, BOARD).bottom / scale + HINT.below;
return Math.min(below, edges.bottom - HINT.least - deep);
}
function paintBacking(ctx, box) {
ctx.fillStyle = BACKING;
ctx.fillRect(...box);
}
function placeBeside(pen) {
const { edges, roomBox } = pen;
const right = roomBox.left - haloOf(pen) - BANNER.gap;
const middle = (roomBox.top + roomBox.bottom) / 2;
return {
align: 'left', room: right - edges.left - BANNER.edge - 2 * BANNER.pad,
boxAt: (wide, high) => [right - wide, middle - high / 2],
};
}
function placeBelow(pen) {
const { scale, edges, roomBox } = pen;
const top = roomBox.bottom + haloOf(pen) + BANNER.near;
const bottom = edges.bottom - BUTTON_ROW / scale - BANNER.near;
return {
align: 'center', room: edges.right - edges.left - 2 * (BANNER.edge + BANNER.pad),
boxAt: (wide, high) => [edges.middle - wide / 2, Math.min(top, bottom - high)],
};
}
function wrapped(ctx, text, { size, room }) {
ctx.font = `${size}px ${FONT}`;
return text.split(' ').reduce((rows, word) => {
const longer = rows.length ? `${rows.at(-1)} ${word}` : word;
const fits = rows.length && ctx.measureText(longer).width <= room;
return fits ? [...rows.slice(0, -1), longer] : [...rows, word];
}, []);
}
function rowsOf(ctx, { text, colour, look }, { align, room }) {
const rows = align === 'left' ? wrapped(ctx, text, { size: look.size, room }) : [text];
return rows.map((row) => ({ row, colour, high: look.high, ...fitted(ctx, row, { size: look.size, room }) }));
}
function writeRows(ctx, rows, { across, top, align }) {
let next = top + BANNER.rim;
for (const { row, colour, high, size } of rows) {
write(ctx, row, { at: [across, next + high / 2], size, colour, align });
next += high;
}
}
function bannerOf(pen) {
const { ctx, state: { banner }, roomBox } = pen;
if (!banner || !roomBox) return null;
const place = isWide(pen.stage.size) ? placeBeside(pen) : placeBelow(pen);
const rows = [
...rowsOf(ctx, { text: pen.say(banner.title), colour: COLOURS[banner.colour], look: TITLE }, place),
...rowsOf(ctx, { text: pen.say(banner.line), colour: COLOURS.ink, look: LINE }, place),
];
const wide = Math.max(...rows.map((row) => row.width)) + 2 * BANNER.pad;
const high = rows.reduce((sum, row) => sum + row.high, 2 * BANNER.rim);
const [left, top] = place.boxAt(wide, high);
const isBelow = place.align === 'center';
const paint = (shown) => {
ctx.globalAlpha = shown;
paintBacking(ctx, [left, top, wide, high]);
writeRows(ctx, rows, { across: left + (isBelow ? wide / 2 : BANNER.pad), top, align: place.align });
};
return { text: banner.title, paint, bottom: isBelow ? top + high : 0 };
}
function meetsButtons({ state, scale, edges }, width) {
const atLeft = state.mode === 'board' && state.board.echo ? BUTTON_PAIR : BUTTON_SIDE;
return edges.middle - width / 2 < edges.left + atLeft / scale
|| edges.middle + width / 2 > edges.right - BUTTON_SIDE / scale;
}
function hintPlace(pen, { size, width, deep, banner }) {
const top = Math.max(hintTop(pen, deep), banner + HINT.under);
const row = pen.edges.bottom - BUTTON_ROW / pen.scale;
const hidden = top + deep + size / 2 > row && meetsButtons(pen, width);
return hidden ? { top: row - HINT.rim - size / 2 - deep, raised: true } : { top, raised: false };
}
function hintLines({ ctx, state, edges, say }) {
const lines = state.hint.split('\n').map(say);
const room = edges.right - edges.left - 2 * HINT.margin;
const size = Math.min(...lines.map((text) => fitted(ctx, text, { size: HINT.size, room }).size));
const width = Math.max(...lines.map((text) => fitted(ctx, text, { size, room }).width));
return { lines, size, width };
}
const rowTop = ({ edges, scale }) => edges.bottom - BUTTON_ROW / scale;
function mapBoxOf({ stage, scale }) {
const { left, top, bottom } = boxOf(stage, BOARD_FRAME, BOARD);
return { left: left / scale, top: top / scale, bottom: bottom / scale };
}
function columnPlace(pen, map) {
const { ctx, state, edges, say } = pen;
const room = map.left - edges.left - 2 * MAP.edge;
if (room < MAP.least) return null;
const lines = state.hint.split('\n').flatMap((text) => wrapped(ctx, say(text), { size: HINT.size, room }));
const size = Math.min(...lines.map((text) => fitted(ctx, text, { size: HINT.size, room }).size));
const top = rowTop(pen) - MAP.gap - size / 2 - size * HINT_LEAD * (lines.length - 1);
return { lines, size, at: [edges.left + MAP.edge, top], align: 'left' };
}
function stripPlace(pen, map) {
const { lines, size } = hintLines(pen);
const high = size * HINT_LEAD * (lines.length - 1) + size;
const place = (top) => ({ lines, size, at: [pen.edges.middle, top + size / 2], align: 'center' });
if (map.bottom + MAP.gap + high <= rowTop(pen)) return place(map.bottom + MAP.gap);
const line = pen.edges.top + MAP.line;
const spare = map.top - line - high;
return spare >= 0 ? place(line + spare / 2) : null;
}
function mapPlace(pen) {
if (pen.state.mode !== 'board') return null;
const map = mapBoxOf(pen);
return columnPlace(pen, map) ?? stripPlace(pen, map);
}
function writeHint(ctx, { lines, size, at, align }, shown) {
const [across, top] = at;
ctx.globalAlpha = HINT.alpha * shown;
lines.forEach((text, i) => {
write(ctx, text, { at: [across, top + i * size * HINT_LEAD], size, colour: COLOURS.ink, align });
});
}
function roomPlace(pen, banner) {
const { lines, size, width } = hintLines(pen);
const deep = size * HINT_LEAD * (lines.length - 1);
const { top, raised } = hintPlace(pen, { size, width, deep, banner });
if (raised && banner) return null;
const wide = width + 2 * HINT.pad;
const box = [pen.edges.middle - wide / 2, top - size / 2 - HINT.rim, wide, deep + size + 2 * HINT.rim];
return { lines, size, at: [pen.edges.middle, top], align: 'center', backing: raised || lines.length > 1 ? box : null };
}
function hintOf(pen, banner) {
const { ctx, state } = pen;
if (!state.hint) return null;
if (state.mode === 'flight' || state.mode === 'lock') return { text: state.hint, paint: null };
const place = mapPlace(pen) ?? roomPlace(pen, banner);
if (!place) return null;
const paint = (shown) => {
ctx.globalAlpha = shown;
if (place.backing) paintBacking(ctx, place.backing);
writeHint(ctx, place, shown);
};
return { text: state.hint, paint };
}
function isWanted(place, words, calm) {
if (!words) return false;
const same = words.text === place.text;
return words.paint ? calm || place.shown <= 0 || same : same;
}
function createPlace(calm) {
const place = { text: null, paint: null, wanted: false, shown: 0 };
return {
isFree: () => calm || place.shown <= 0,
step(seconds) {
const change = place.wanted ? seconds / SOFT.comes : -seconds / SOFT.goes;
place.shown = hold(place.shown + change, 0, 1);
},
draw(ctx, words) {
place.wanted = isWanted(place, words, calm);
if (place.wanted) Object.assign(place, { text: words.text, paint: words.paint ?? place.paint });
if (calm) place.shown = place.wanted ? 1 : 0;
if (place.wanted || place.shown > 0) place.paint(smooth(place.shown));
ctx.globalAlpha = 1;
},
};
}
export function createWords(calm) {
const [banner, hint] = [createPlace(calm), createPlace(calm)];
let bottom = 0;
const drawBoth = (pen) => {
const words = bannerOf(pen);
const next = words?.bottom ?? 0;
const isSettled = Boolean(next) === Boolean(bottom) || (banner.isFree() && hint.isFree());
if (isSettled) bottom = next;
banner.draw(pen.ctx, isSettled ? words : null);
hint.draw(pen.ctx, isSettled ? hintOf(pen, bottom) : null);
};
return {
step(seconds) {
banner.step(seconds);
hint.step(seconds);
},
draw: (pen) => drawLarge(pen, drawBoth),
};
}
function ghostPhase({ time, calm }) {
const phase = (time * GHOST.rate) % 1;
return calm ? { reach: 1, alpha: GHOST.alpha, late: 0 } : {
reach: Math.min(1, phase * GHOST.run),
alpha: GHOST.alpha * (1 - phase * GHOST.fade),
late: Math.max(0, phase - RING.from),
};
}
export function drawGhostLine(pen) {
const { ctx, state, stage } = pen;
if (!state.ghost || state.aim || state.mode !== 'room') return;
const { frame, room } = state.run.layers.at(-1);
const from = stage.pixelOf(frame, offBody([room.hero.x, room.hero.y], state.ghost));
const target = stage.pixelOf(frame, state.ghost);
const { reach, alpha, late } = ghostPhase(pen);
const look = { colour: COLOURS.ink, width: GHOST.width };
ctx.setLineDash([GHOST.dash, GHOST.space]);
segment(ctx, from, [from[0] + (target[0] - from[0]) * reach, from[1] + (target[1] - from[1]) * reach]);
line(ctx, { ...look, alpha });
ctx.setLineDash([]);
ctx.beginPath();
ctx.arc(target[0], target[1], RING.radius + late * RING.grow, 0, TURN);
line(ctx, { ...look, alpha: Math.max(0, RING.alpha - late * RING.fade) });
}
