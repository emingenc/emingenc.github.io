import { KERNEL, ROOMS, openRooms, roomById } from '../../core/levels.js';
import { starsOf } from '../../core/skill.js';
import { isSolved } from '../record.js';
import { FIRST_ROOM, SETTLED, WAVE_SECONDS } from './numbers.js';
export const BOARD_ROOMS = [...ROOMS, KERNEL];
export const frameOfRoom = ({ x, y, k }) => ({ x, y, k });
export const NO_STARS = starsOf(null);
function echoState({ echo, looks }) {
if (!echo) return null;
return looks[echo] ? 'open' : 'new';
}
export function syncBoard({ board, record }) {
const ids = ROOMS.map((room) => room.id);
board.solved = ids.filter((id) => isSolved(record, id));
board.open = openRooms(board.solved);
board.pending = ids.filter((id) => record.cleared[id] && !isSolved(record, id));
board.stars = Object.fromEntries(board.solved.map((id) => [id, starsOf(record.locks[id].best)]));
board.echo = echoState(record);
board.hasSkill = Object.values(record.looks).some(({ n }) => n > 0);
}
export function newBoard(record) {
const board = {
solved: [], open: [], pending: [], news: [], arrived: SETTLED,
here: FIRST_ROOM, selected: null, refused: null, failed: null, wave: null, done: null, next: null, tip: null, earned: null,
echoSolved: null, gift: null, card: null, keys: false,
};
syncBoard({ board, record });
board.here = board.solved.at(-1) ?? FIRST_ROOM;
return board;
}
export function recordChanged(flow) {
syncBoard(flow.state);
flow.send('record');
}
export function sectorSolved(board, sector) {
return ROOMS.filter((room) => room.sector === sector).every((room) => board.solved.includes(room.id));
}
export const sectorOf = (id) => roomById(id).sector;
export function nextSector({ open, solved }) {
const id = open.find((one) => one !== KERNEL.id && !solved.includes(one));
return id ? sectorOf(id) : null;
}
function stepWords(board, name, seconds) {
if (!board[name]) return;
board[name].left -= seconds;
if (board[name].left <= 0) board[name] = null;
}
export function useKeys(board, on) {
board.keys = on;
if (!on) board.selected = null;
}
export function ringAtHome({ mode, board }) {
if (mode === 'board' && board.keys) board.selected ??= board.here;
}
function stepEchoMark(board, seconds) {
if (!board.echoSolved?.isCovered()) stepWords(board, 'echoSolved', seconds);
}
function stepWave(board, seconds) {
if (!board.wave) return;
board.wave.elapsed += seconds;
if (board.wave.elapsed >= WAVE_SECONDS) board.wave = null;
}
export function stepBoard(board, seconds, flying) {
if (!flying) board.arrived += seconds;
if (flying || board.refused) board.failed = null;
if (flying) Object.assign(board, { echoSolved: null, card: null });
for (const name of ['refused', 'failed', 'card']) stepWords(board, name, seconds);
stepEchoMark(board, seconds);
stepWave(board, seconds);
}
