import { pieceAt } from '../../core/board.js';
import { roomById } from '../../core/levels.js';
import { BOARD_ROOMS, frameOfRoom } from './board-state.js';
import { boardTarget, spotTarget } from './flights.js';
import { flyToLock } from './lock.js';
import { BOARD_PRESS_DELAY, REFUSED_SECONDS } from './numbers.js';
import { enterRoom } from './room-run.js';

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

function pick(flow, room) {
  const { board } = flow.state;
  board.selected = room.id;
  if (board.pending.includes(room.id)) visitLock(flow, room);
  else if (board.open.includes(room.id)) enterRoom(flow, room, false);
  else refuse(flow, room);
}

export function pressBoard(flow, point) {
  if (flow.state.board.arrived < BOARD_PRESS_DELAY) return;
  const index = pieceAt(point);
  const room = BOARD_ROOMS.find((candidate) => candidate.index === index);
  if (room) pick(flow, room);
}

export function turnBoard({ state }, step) {
  const { board } = state;
  const ids = BOARD_ROOMS.map((room) => room.id)
    .filter((id) => board.open.includes(id) || board.pending.includes(id));
  const from = ids.indexOf(board.selected ?? board.here);
  const move = board.selected ? step : 0;
  board.selected = ids.at((Math.max(0, from) + move) % ids.length);
}

export function confirmBoard(flow) {
  const room = roomById(flow.state.board.selected);
  if (room) pressBoard(flow, [room.x, room.y]);
}
