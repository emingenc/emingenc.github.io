import { ROOMS } from '../core/levels.js';
import { hasMouse } from './device.js';
const WAYS = { keys: 'Arrow keys choose a room, Enter goes in.', finger: 'Tap a room to go in.' };
const mapText = ({ solved }, way) => `Map. ${solved.length} of ${ROOMS.length} locks open. ${way}`;
function stateText({ solved, pending, stars }, id) {
if (pending.includes(id)) return 'The ghosts are gone, its lock waits.';
if (!solved.includes(id)) return 'Open.';
const earned = Object.values(stars[id]);
return `Solved, ${earned.filter(Boolean).length} of ${earned.length} stars.`;
}
function roomText(board, id) {
const place = ROOMS.findIndex((room) => room.id === id) + 1;
return `${place ? `Room ${place}` : 'The kernel'}. ${stateText(board, id)}`;
}
const spoken = (words) => `${words.replace('\n', '. ')}.`;
const echoText = ({ board, hint }) => (board.echoSolved ? [spoken(hint)] : []);
const callText = ({ call }) => (call ? [spoken(call.words)] : []);
function newsOf(state, room, { isBack, isMoved, way }) {
const { board } = state;
if (isBack && board.failed) return [];
const isNews = Boolean(room) && (isBack || isMoved);
const back = isBack ? [...echoText(state), mapText(board, way), ...callText(state)] : [];
return [...back, ...(isNews ? [roomText(board, room)] : [])];
}
export function createMapWords(win) {
const way = hasMouse(win) ? WAYS.keys : WAYS.finger;
let before = { mode: null, room: null };
return (state) => {
const { mode, board } = state;
const room = mode === 'board' ? board.selected ?? null : null;
const isBack = mode === 'board' && before.mode !== null && before.mode !== 'board';
const isMoved = room !== before.room;
before = { mode, room };
return newsOf(state, room, { isBack, isMoved, way });
};
}
