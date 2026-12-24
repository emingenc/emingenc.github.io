import { BOARD, BOARD_FRAME } from '../../core/board.js';
import { KERNEL, ROOMS } from '../../core/levels.js';
import { COLOURS } from '../palette.js';
import { createBoardHero } from './board-hero.js';
import { createChipLight, drawKernel } from './board-kernel.js';
import { createOpening } from './board-open.js';
import { bornOf, drawReveal, paintDark, paintSolved, useRoomFrame } from './board-pieces.js';
import { createRing } from './board-ring.js';
import { createStars } from './board-stars.js';
import { drawEndingLight } from './map-ending.js';
import { line, outline, paint } from './pen.js';
import { drawWaves } from './waves.js';
const PIECES = [...ROOMS, KERNEL];
const TABLE = { colour: '#050a13', rim: 0.06 };
const UNSEEN = new Set(['room', 'lock']);
function statusOf(pen, room) {
const born = bornOf(pen, room);
const { pending, open } = pen.state.board;
const shows = open.includes(room.id) ? born : 0;
return { born: shows, pending: pending.includes(room.id) };
}
function paintPiece(pen, room, opening) {
useRoomFrame(pen, room);
if (opening.shut() === room.id) {
paintDark(pen, room, { born: 1, pending: true, shut: true });
paintSolved(pen, room, opening.light());
opening.draw(pen);
} else if (pen.state.board.solved.includes(room.id)) paintSolved(pen, room);
else paintDark(pen, room, statusOf(pen, room));
}
function paintTable(pen) {
pen.stage.useFrame(BOARD_FRAME);
outline(pen.ctx, BOARD);
if (!pen.stage.world) paint(pen.ctx, TABLE.colour);
line(pen.ctx, { colour: COLOURS.edge, width: TABLE.rim });
}
function solvedIn(opening, { board }) {
const shut = opening.clicked() ? null : opening.shut();
return shut ? board.solved.filter((id) => id !== shut) : board.solved;
}
function lightOf(opening, id, { board }) {
if (opening.shut() === id) return opening.light();
return board.solved.includes(id) ? 1 : 0;
}
function isComplete(opening, state) {
return state.board.open.includes(KERNEL.id) && solvedIn(opening, state).length === ROOMS.length;
}
function boardPen(pen, opening) {
return { ...pen, solved: solvedIn(opening, pen.state), fresh: opening.fresh() };
}
function drawBoard(parts, pen) {
const full = boardPen(pen, parts.opening);
paintTable(full);
for (const room of PIECES) paintPiece(full, room, parts.opening);
parts.stars.draw(full, parts.opening.shut());
full.stage.useFrame(BOARD_FRAME);
for (const id of full.state.board.news) drawReveal(full, id);
drawKernel(full, parts.light.of(isComplete(parts.opening, full.state)));
parts.hero.draw(full);
parts.ring.draw(full);
drawWaves(full);
drawEndingLight(full);
}
function stepBoard({ calm, opening, light, hero, ring, stars }, seconds, state) {
opening.step(seconds, state);
stars.step(seconds, { state, shut: opening.shut() });
if (UNSEEN.has(state.mode)) {
hero.step(0, { state, calm });
return;
}
light.step(seconds, isComplete(opening, state));
hero.step(seconds, { state, calm });
ring.step(seconds, state);
}
export function createBoard(calm) {
const parts = {
calm, opening: createOpening(calm), light: createChipLight(calm), hero: createBoardHero(calm), ring: createRing(),
stars: createStars(calm),
};
return {
step: (seconds, state) => stepBoard(parts, seconds, state),
draw: (pen) => drawBoard(parts, pen),
hold: parts.opening.hold,
unlock: parts.opening.unlock,
chime: parts.stars.chime,
cheer: parts.hero.cheer,
solvedIn: (state) => solvedIn(parts.opening, state),
lightOf: (id, state) => lightOf(parts.opening, id, state),
};
}
