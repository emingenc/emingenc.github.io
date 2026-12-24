import { pieceAt } from '../../core/board.js';
import { roomById } from '../../core/levels.js';
import { BOARD_ROOMS, frameOfRoom } from './board-state.js';
import { boardTarget, spotTarget } from './flights.js';
import { flyToLock } from './lock.js';
import { GIFT_SEEN, GIFT_WAIT, KEY_VIEW, REFUSED_SECONDS } from './numbers.js';
import { giveGift } from './powers.js';
import { enterRoom } from './room-run.js';
const canEnter = (board, { id }) => board.open.includes(id) || board.pending.includes(id);
function roomAt(point) {
const index = pieceAt(point);
return BOARD_ROOMS.find((room) => room.index === index);
}
function visitLock(flow, room) {
flow.state.run = null;
flow.state.board.here = room.id;
const to = spotTarget(frameOfRoom(room), [0, 0]);
flyToLock(flow, room.id, { from: boardTarget(), to });
}
function refuse(flow, room) {
flow.state.board.refused = { room: room.id, left: REFUSED_SECONDS };
flow.send('refused', { room: room.id });
}
export function pickRoom(flow, room) {
const { board } = flow.state;
flow.goal = null;
if (!canEnter(board, room)) {
refuse(flow, room);
return;
}
board.selected = room.id;
if (giveGift(flow)) {
flow.goal = { kind: 'room', id: room.id, wait: GIFT_SEEN };
return;
}
if (board.pending.includes(room.id) || board.solved.includes(room.id)) visitLock(flow, room);
else enterRoom(flow, room, boardTarget());
}
export function pressBoard(flow, point) {
const { board } = flow.state;
board.echoSolved = null;
const room = roomAt(point);
if (room) pickRoom(flow, room);
else if (board.arrived >= GIFT_WAIT.padlock) giveGift(flow);
}
export function pressAhead(flow, point) {
const { flight } = flow.state;
if (flight.kind !== 'out' || flight.elapsed < flight.seconds / 2) return;
flow.goal = { kind: 'press', point };
}
function farness(from, room, [wayX, wayY]) {
const [across, down] = [room.x - from.x, room.y - from.y];
const along = across * wayX + down * wayY;
const aside = Math.abs(across * wayY - down * wayX);
return aside > along * KEY_VIEW.wide ? Infinity : along + aside * KEY_VIEW.aside;
}
export function turnBoard({ state }, way) {
const { board } = state;
const from = roomById(board.selected ?? board.here);
const seen = BOARD_ROOMS.filter((room) => room !== from && canEnter(board, room))
.map((room) => ({ id: room.id, far: farness(from, room, way) }))
.filter(({ far }) => far < Infinity)
.sort((one, other) => one.far - other.far);
board.selected = (seen[0] ?? from).id;
}
export function confirmBoard(flow) {
const room = roomById(flow.state.board.selected);
if (room) pressBoard(flow, [room.x, room.y]);
}
