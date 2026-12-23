import { KERNEL, ROOMS, openRooms, roomById } from '../../core/levels.js';
import { isSolved } from '../record.js';
import { FIRST_ROOM, SETTLED, WAVE_SECONDS } from './numbers.js';

export const BOARD_ROOMS = [...ROOMS, KERNEL];

export const frameOfRoom = ({ x, y, k }) => ({ x, y, k });

function syncBoard(board, record) {
  const ids = ROOMS.map((room) => room.id);
  board.solved = ids.filter((id) => isSolved(record, id));
  board.open = openRooms(board.solved);
  board.pending = ids.filter((id) => record.cleared[id] && !isSolved(record, id));
}

export function newBoard(record) {
  const board = {
    solved: [], open: [], pending: [], news: [], arrived: SETTLED,
    here: FIRST_ROOM, selected: null, refused: null, failed: null, wave: null,
  };
  syncBoard(board, record);
  board.here = board.solved.at(-1) ?? FIRST_ROOM;
  return board;
}

export function recordChanged(flow) {
  syncBoard(flow.state.board, flow.state.record);
  flow.send('record');
}

export function sectorSolved(board, sector) {
  return ROOMS.filter((room) => room.sector === sector).every((room) => board.solved.includes(room.id));
}

export const sectorOf = (id) => roomById(id).sector;

function stepWords(board, name, seconds) {
  if (!board[name]) return;
  board[name].left -= seconds;
  if (board[name].left <= 0) board[name] = null;
}

function stepWave(board, seconds) {
  if (!board.wave) return;
  board.wave.elapsed += seconds;
  if (board.wave.elapsed >= WAVE_SECONDS) board.wave = null;
}

export function stepBoard(board, seconds, flying) {
  if (!flying) board.arrived += seconds;
  if (flying || board.refused) board.failed = null;
  stepWords(board, 'refused', seconds);
  stepWords(board, 'failed', seconds);
  stepWave(board, seconds);
}
