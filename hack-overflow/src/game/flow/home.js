import { KERNEL, ROOMS } from '../../core/levels.js';
import { nextSector, sectorOf, sectorSolved } from './board-state.js';
import { startEnding } from './ending.js';
import { boardTarget, startFlight } from './flights.js';
import { FAILED_SECONDS } from './numbers.js';
import { bringGift } from './powers.js';
import { giveTip } from './tips.js';
function announceSector(flow, key) {
const { board } = flow.state;
const sector = sectorOf(key);
if (!sectorSolved(board, sector)) return;
board.wave = { sector, elapsed: 0 };
Object.assign(board, { done: sector, next: nextSector(board) });
flow.send('sector-complete', { sector });
}
function announce(flow, key) {
const { board } = flow.state;
if (board.news.length) flow.send('rooms-opened', { rooms: [...board.news] });
announceSector(flow, key);
if (board.solved.length === ROOMS.length) flow.send('kernel-open');
}
export function arriveHome(flow, { solved, earned, echo, losses, failed }) {
const { state } = flow;
state.mode = 'board';
state.run = null;
if (failed) state.board.failed = { left: FAILED_SECONDS };
if (solved) announce(flow, solved);
if (echo) flow.send('echo-ready', { id: echo });
if (losses !== undefined) startEnding(flow, losses);
else if (!flow.goal) giveTip(flow, earned);
}
function newRooms(open, before) {
return open.filter((id) => id !== KERNEL.id && !before.includes(id));
}
export function flyHome(flow, from, outcome = {}) {
const { board } = flow.state;
startFlight(flow, { kind: 'out', from, to: boardTarget() }, (home) => arriveHome(home, outcome));
board.arrived = 0;
board.earned = outcome.earned ?? null;
bringGift(board, outcome);
if (outcome.solved) board.news = newRooms(board.open, outcome.openBefore);
}
