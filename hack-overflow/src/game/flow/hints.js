import { KERNEL, ROOMS, SECTORS } from '../../core/levels.js';
import { stepGhost } from './ghost.js';
import { liveLayer } from './layers.js';
import { lessonNow } from './lessons.js';
import { stepNote } from './notes.js';
import { FEW_LOCKS, FIRST_ROOM, NEXT_PLACE } from './numbers.js';
const WORDS = {
tap: 'TAP TO CUT THE DARK',
squeeze: 'SQUEEZE IT UNTIL IT BURSTS',
goal: 'FILL EACH RING TO BURST THE GHOSTS',
pairs: 'FILL ONE RING OF EACH PAIR',
colours: 'FILL ONE RING OF EACH COLOUR',
lock: 'NOW OPEN ITS LOCK',
refused: 'LOCKED. OPEN THE ROOM BESIDE IT FIRST.',
allRooms: 'LOCKED. OPEN ALL 24 ROOMS FIRST.',
failed: 'THE LOCK DID NOT LOAD. TAP IT AGAIN.',
kernel: 'THE KERNEL IS OPEN',
glow: 'TAP A GLOWING ROOM',
};
const TIPS = {
stars: 'EACH LOCK HAS THREE STARS\nTAP A SOLVED ROOM TO EARN THEM',
echo: 'AN ECHO WAITS\nOLD PATTERN, NEW PROBLEM',
};
const TITLE_GONE = 0.3;
const inFirstLayer = (run) => run.id === FIRST_ROOM && liveLayer(run).index === 0;
export const isNew = (board) => board.solved.length < FEW_LOCKS;
function goalOf({ foes }) {
const keys = foes.map(({ key }) => key);
if (keys.every((key) => key === undefined)) return WORDS.goal;
const isPaired = (key) => key !== undefined && keys.filter((other) => other === key).length === 2;
return keys.every(isPaired) ? WORDS.pairs : WORDS.colours;
}
function lockComes({ board, run }) {
if (!run || run.replay || run.kernel || !isNew(board) || board.solved.includes(run.id)) return false;
const { last, room } = liveLayer(run);
return last && room.over === 'won';
}
function roomHint(state) {
const { newcomer, board, run } = state;
if (lockComes(state)) return WORDS.lock;
if (run.replay || !isNew(board) || liveLayer(run).room.over === 'won') return null;
if (!newcomer || !inFirstLayer(run)) return goalOf(liveLayer(run).room);
return run.cuts ? WORDS.squeeze : WORDS.tap;
}
function echoWords({ family, stars }) {
return `ECHO SOLVED\n${family}: ${['NO STAR', '1 STAR'][stars] ?? `${stars} STARS`} IN SKILL`;
}
const nextPlace = ({ next, arrived }) => (arrived < NEXT_PLACE ? null : `NOW WAKE ${SECTORS[next].place}`);
function boardHint({ board, record }) {
if (board.refused) return board.refused.room === KERNEL.id ? WORDS.allRooms : WORDS.refused;
if (board.failed) return WORDS.failed;
if (board.echoSolved) return echoWords(board.echoSolved);
if (board.solved.length === ROOMS.length && !record.ended) return WORDS.kernel;
if (board.next !== null) return nextPlace(board);
if (board.tip) return TIPS[board.tip];
return isNew(board) ? WORDS.glow : null;
}
const toLock = (kind, state) => (kind === 'lock' && lockComes(state) ? WORDS.lock : null);
const HINTS = {
room: roomHint,
board: boardHint,
flight: (state) => toLock(state.flight.kind, state),
lock: (state) => toLock(state.lock.kind, state),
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
