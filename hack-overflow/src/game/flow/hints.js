import { giftOf } from '../../core/growth.js';
import { KERNEL, ROOMS } from '../../core/levels.js';
import { callFrom } from './call.js';
import { stepGhost } from './ghost.js';
import { liveLayer } from './layers.js';
import { lessonNow } from './lessons.js';
import { stepNote } from './notes.js';
import { FEW_LOCKS, FIRST_ROOM } from './numbers.js';
const WORDS = {
tap: 'TAP TO CUT THE DARK',
squeeze: 'SQUEEZE IT UNTIL IT BURSTS',
goal: 'FILL EACH RING TO BURST THE GHOSTS',
colours: 'FILL ONE RING OF EACH COLOUR',
lock: 'NOW OPEN ITS LOCK',
prize: 'ITS LOCK HOLDS A POWER',
refused: 'LOCKED. OPEN THE ROOM BESIDE IT FIRST.',
allRooms: 'LOCKED. OPEN ALL 24 ROOMS FIRST.',
failed: 'THE LOCK DID NOT LOAD. TAP IT AGAIN.',
kernel: 'THE KERNEL IS OPEN',
glow: 'TAP A GLOWING ROOM',
};
const TIPS = {
stars: 'EACH LOCK HAS THREE STARS\nTAP A SOLVED ROOM TO EARN THEM',
echo: 'AN ECHO WAITS\nOLD PATTERN, NEW PROBLEM',
powers: 'YOU WEAR ONE POWER AT A TIME\nTAP ITS NAME TO CHANGE IT',
};
const TITLE_GONE = 0.3;
const inFirstLayer = (run) => run.id === FIRST_ROOM && liveLayer(run).index === 0;
export const isNew = (board) => board.solved.length < FEW_LOCKS;
function goalOf({ foes, twist }) {
if (twist.goal) return twist.goal;
return foes.some(({ key }) => key !== undefined) ? WORDS.colours : WORDS.goal;
}
function lockComes({ board, run }) {
if (!run || run.replay || run.kernel || board.solved.includes(run.id)) return false;
const { last, room } = liveLayer(run);
return last && room.over === 'won';
}
function lockWords(state) {
if (!lockComes(state)) return null;
if (giftOf(state.run.id)) return WORDS.prize;
return isNew(state.board) ? WORDS.lock : null;
}
const isTaught = (layer) => Boolean(layer.room.twist.goal && lessonNow(layer));
function roomHint(state) {
const { newcomer, board, run } = state;
const toLock = lockWords(state);
if (toLock) return toLock;
const layer = liveLayer(run);
if (run.replay || !isNew(board) || layer.room.over === 'won' || isTaught(layer)) return null;
if (!newcomer || !inFirstLayer(run)) return goalOf(layer.room);
return run.cuts ? WORDS.squeeze : WORDS.tap;
}
function echoWords({ family, stars }) {
return `ECHO SOLVED\n${family}: ${['NO STAR', '1 STAR'][stars] ?? `${stars} STARS`} IN SKILL`;
}
export function newsOf({ board, record }) {
if (board.refused) return board.refused.room === KERNEL.id ? WORDS.allRooms : WORDS.refused;
if (board.failed) return WORDS.failed;
if (board.echoSolved) return echoWords(board.echoSolved);
if (board.solved.length === ROOMS.length && !record.ended) return WORDS.kernel;
return isNew(board) ? WORDS.glow : null;
}
export function callOf(state) {
const { mode, board } = state;
return mode !== 'board' || newsOf(state) || board.tip ? null : callFrom(board);
}
const boardHint = (state) => callOf(state)?.words ?? newsOf(state) ?? TIPS[state.board.tip] ?? null;
const HINTS = {
room: roomHint,
board: boardHint,
flight: (state) => (state.flight.kind === 'lock' ? lockWords(state) : null),
lock: (state) => (state.lock.kind === 'lock' ? lockWords(state) : null),
};
export const hintOf = (state) => HINTS[state.mode]?.(state) ?? null;
export const ghostOf = ({ mode, run }) => (mode === 'room' ? liveLayer(run).ghost?.target ?? null : null);
export const legendOf = ({ mode, newcomer, run }) => (
mode === 'room' && newcomer && inFirstLayer(run) && liveLayer(run).cutFor >= TITLE_GONE
);
export function bannerOf({ mode, run }) {
if (mode !== 'room') return null;
const layer = liveLayer(run);
return layer.note?.words ?? lessonNow(layer);
}
export function stepHelp(run, seconds) {
const layer = liveLayer(run);
if (!stepNote(layer, seconds)) layer.taught += seconds;
if (run.cuts) layer.cutFor = (layer.cutFor ?? 0) + seconds;
if (inFirstLayer(run)) stepGhost(layer);
}
