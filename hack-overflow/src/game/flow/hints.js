import { ROOMS } from '../../core/levels.js';
import { stepGhost } from './ghost.js';
import { liveLayer } from './layers.js';
import { lessonNow } from './lessons.js';
import { stepNote } from './notes.js';
import { FEW_LOCKS, FIRST_ROOM } from './numbers.js';

const WORDS = {
  tap: 'TAP TO CUT THE ROOM',
  squeeze: 'SQUEEZE IT UNTIL IT BURSTS',
  goal: 'FILL EACH RING TO BURST THE GHOSTS',
  refused: 'LOCKED. OPEN THE ROOM BESIDE IT FIRST.',
  failed: 'THE LOCK DID NOT LOAD. TAP IT AGAIN.',
  kernel: 'THE KERNEL IS OPEN',
  glow: 'TAP A GLOWING ROOM',
};
const TIPS = {
  stars: 'EACH LOCK HAS THREE STARS\nTAP A SOLVED ROOM TO EARN THEM',
  echo: 'AN ECHO WAITS\nA NEW PROBLEM. FIND ITS PATTERN.',
};

const inFirstLayer = (run) => run.id === FIRST_ROOM && liveLayer(run).index === 0;

export const isNew = (board) => board.solved.length < FEW_LOCKS;

function roomHint({ newcomer, board, run }) {
  if (run.replay || !isNew(board) || liveLayer(run).room.over === 'won') return null;
  if (!newcomer || !inFirstLayer(run)) return WORDS.goal;
  return run.cuts ? WORDS.squeeze : WORDS.tap;
}

function boardHint({ board, record }) {
  if (board.refused) return WORDS.refused;
  if (board.failed) return WORDS.failed;
  if (board.solved.length === ROOMS.length && !record.ended) return WORDS.kernel;
  if (board.tip) return TIPS[board.tip];
  return isNew(board) ? WORDS.glow : null;
}

const HINTS = { room: roomHint, board: boardHint };

export const hintOf = (state) => HINTS[state.mode]?.(state) ?? null;

export const ghostOf = ({ mode, run }) => (mode === 'room' ? liveLayer(run).ghost?.target ?? null : null);

export const legendOf = ({ mode, newcomer, run }) => (
  mode === 'room' && newcomer && inFirstLayer(run) && run.cuts > 0
);

export function bannerOf({ mode, run }) {
  if (mode !== 'room') return null;
  const layer = liveLayer(run);
  return layer.note?.words ?? lessonNow(layer);
}

export function stepHelp(run, seconds) {
  const layer = liveLayer(run);
  if (!stepNote(layer, seconds)) layer.taught += seconds;
  if (inFirstLayer(run)) stepGhost(layer);
}
