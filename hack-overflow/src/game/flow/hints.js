import { ROOMS, SECTORS } from '../../core/levels.js';
import { recordChanged } from './board-state.js';
import { stepGhost } from './ghost.js';
import { liveLayer } from './layers.js';
import { BANNER_SECONDS, FEW_LOCKS, FIRST_ROOM } from './numbers.js';

const WORDS = {
  tap: 'TAP TO CUT THE ROOM',
  squeeze: 'SQUEEZE IT UNTIL IT BURSTS',
  refused: 'LOCKED. OPEN THE ROOM BESIDE IT FIRST.',
  failed: 'THE LOCK DID NOT LOAD. TAP IT AGAIN.',
  kernel: 'THE KERNEL IS OPEN',
  glow: 'TAP A GLOWING ROOM',
};

const inFirstLayer = (run) => run.id === FIRST_ROOM && liveLayer(run).index === 0;

function roomHint({ newcomer, run }) {
  if (!newcomer || !inFirstLayer(run)) return null;
  return run.cuts ? WORDS.squeeze : WORDS.tap;
}

function boardHint({ board, record }) {
  if (board.refused) return WORDS.refused;
  if (board.failed) return WORDS.failed;
  if (board.solved.length === ROOMS.length && !record.ended) return WORDS.kernel;
  return board.solved.length < FEW_LOCKS ? WORDS.glow : null;
}

const HINTS = { room: roomHint, board: boardHint };

export const hintOf = (state) => HINTS[state.mode]?.(state) ?? null;

export const ghostOf = ({ mode, run }) => (mode === 'room' ? liveLayer(run).ghost?.target ?? null : null);

export function stepHelp(run) {
  if (inFirstLayer(run)) stepGhost(liveLayer(run));
}

export function showBanner(flow) {
  const { run, record } = flow.state;
  const { id, name, twist, colour } = SECTORS[run.sector];
  if (!liveLayer(run).spec.twist || record.told.includes(id)) return;
  record.told.push(id);
  flow.state.banner = { title: name, line: twist, colour, left: BANNER_SECONDS };
  flow.send('banner', { sector: run.sector });
  recordChanged(flow);
}

export function stepBanner(state, seconds) {
  if (!state.banner) return;
  state.banner.left -= seconds;
  if (state.banner.left <= 0) state.banner = null;
}
