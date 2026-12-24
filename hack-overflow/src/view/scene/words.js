import { hold, smooth } from '../cast/springs.js';
import { BUTTON_ROW, isWide, wordScale } from '../layout.js';
import { COLOURS } from '../palette.js';
import { offBody } from '../room/aim.js';
import { hintOf } from './hint.js';
import { TURN, drawLarge, line, segment, write } from './pen.js';
import { brimOf, fitted, paintBacking, wrapped } from './rows.js';
const SOFT = { comes: 0.1, goes: 0.05 };
const BANNER = { gap: 10, near: 4, pad: 12, rim: 8, edge: 10 };
const TITLE = { size: 30, high: 30 };
const LINE = { size: 24, high: 28 };
const GHOST = { rate: 0.55, run: 1.6, alpha: 0.85, fade: 0.6, width: 3, dash: 9, space: 8 };
const RING = { radius: 8, from: 0.55, grow: 70, alpha: 0.9, fade: 2 };
function placeBeside(pen) {
const { edges, roomBox } = pen;
const right = roomBox.left - brimOf(pen, 'beside') - BANNER.gap;
const middle = (roomBox.top + roomBox.bottom) / 2;
return {
align: 'left', room: right - edges.left - BANNER.edge - 2 * BANNER.pad, ground: Infinity,
boxAt: (wide, high) => [right - wide, middle - high / 2],
};
}
function placeBelow(pen) {
const { scale, edges, roomBox } = pen;
const top = roomBox.bottom + brimOf(pen, 'below') + BANNER.near;
const bottom = edges.bottom - BUTTON_ROW / scale - BANNER.near;
return {
align: 'center', room: edges.right - edges.left - 2 * (BANNER.edge + BANNER.pad), ground: bottom - top,
boxAt: (wide, high) => [edges.middle - wide / 2, Math.min(top, bottom - high)],
};
}
const sentencesOf = (text) => text.replaceAll('. ', '.\n').split('\n');
const MANY = 4;
const SMALL = 0.8;
function columnOf(ctx, texts, { size, room }) {
const rowsAt = (part) => texts.flatMap((text) => wrapped(ctx, text, { size: size * part, room }));
const rows = rowsAt(1);
return rows.length > MANY ? { rows: rowsAt(SMALL), part: SMALL } : { rows, part: 1 };
}
function rowsOf(ctx, texts, { colour, look: { size, high }, place: { align, room } }) {
const { rows, part } = align === 'left' ? columnOf(ctx, texts, { size, room }) : { rows: texts, part: 1 };
return rows.map((row) => ({ row, colour, high: high * part, ...fitted(ctx, row, { size: size * part, room }) }));
}
const highOf = (rows) => rows.reduce((sum, row) => sum + row.high, 2 * BANNER.rim);
function bannerRows({ ctx, say, state: { banner } }, place) {
const title = rowsOf(ctx, [say(banner.title)], { colour: COLOURS[banner.colour], look: TITLE, place });
const linesOf = (texts) => [...title, ...rowsOf(ctx, texts, { colour: COLOURS.ink, look: LINE, place })];
const rows = linesOf(sentencesOf(say(banner.line)));
return highOf(rows) > place.ground ? linesOf([say(banner.line)]) : rows;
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
const rows = bannerRows(pen, place);
const wide = Math.max(...rows.map((row) => row.width)) + 2 * BANNER.pad;
const high = highOf(rows);
const [left, top] = place.boxAt(wide, high);
const isBelow = place.align === 'center';
const paint = (shown) => {
ctx.globalAlpha = shown;
paintBacking(ctx, [left, top, wide, high]);
writeRows(ctx, rows, { across: left + (isBelow ? wide / 2 : BANNER.pad), top, align: place.align });
};
return { text: `${banner.title} ${banner.line}`, paint, bottom: isBelow ? top + high : 0 };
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
hint.draw(pen.ctx, isSettled && !pen.stage.world?.speaks() ? hintOf(pen, bottom) : null);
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
const scale = wordScale(stage.size);
const look = { colour: COLOURS.ink, width: GHOST.width * scale };
ctx.setLineDash([GHOST.dash * scale, GHOST.space * scale]);
segment(ctx, from, [from[0] + (target[0] - from[0]) * reach, from[1] + (target[1] - from[1]) * reach]);
line(ctx, { ...look, alpha });
ctx.setLineDash([]);
ctx.beginPath();
ctx.arc(target[0], target[1], (RING.radius + late * RING.grow) * scale, 0, TURN);
line(ctx, { ...look, alpha: Math.max(0, RING.alpha - late * RING.fade) });
}
