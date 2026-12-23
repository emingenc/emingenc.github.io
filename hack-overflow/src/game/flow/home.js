import { KERNEL, ROOMS } from '../../core/levels.js';
import { sectorOf, sectorSolved } from './board-state.js';
import { startEnding } from './ending.js';
import { boardTarget, startFlight } from './flights.js';
import { FAILED_SECONDS } from './numbers.js';

function announceSector(flow, key) {
  const { board } = flow.state;
  const sector = sectorOf(key);
  if (!sectorSolved(board, sector)) return;
  board.wave = { sector, elapsed: 0 };
  flow.send('sector-complete', { sector });
}

function announce(flow, key) {
  const { board } = flow.state;
  if (board.news.length) flow.send('rooms-opened', { rooms: [...board.news] });
  announceSector(flow, key);
  if (board.solved.length === ROOMS.length) flow.send('kernel-open');
}

function arriveHome(flow, { solved, losses, failed }) {
  flow.state.mode = 'board';
  flow.state.run = null;
  if (failed) flow.state.board.failed = { left: FAILED_SECONDS };
  if (solved) announce(flow, solved);
  if (losses !== undefined) startEnding(flow, losses);
}

function newRooms(open, before) {
  return open.filter((id) => id !== KERNEL.id && !before.includes(id));
}

export function flyHome(flow, from, outcome = {}) {
  const { board } = flow.state;
  startFlight(flow, { kind: 'out', from, to: boardTarget() }, (home) => arriveHome(home, outcome));
  board.arrived = 0;
  if (outcome.solved) board.news = newRooms(board.open, outcome.openBefore);
}
