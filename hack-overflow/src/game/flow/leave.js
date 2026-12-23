import { roomById } from '../../core/levels.js';
import { closeEnding } from './ending.js';
import { arriveHome, flyHome } from './home.js';
import { enterRoom } from './room-run.js';

const AT_A_ROOM = ['lock', 'card'];

function uncover(flow, outcome) {
  const { state } = flow;
  state.lock = null;
  if (state.ending && !flow.goal) {
    state.mode = 'ending';
    return;
  }
  if (state.ending) closeEnding(flow);
  arriveHome(flow, outcome);
}

function goBack(flow, outcome) {
  if (AT_A_ROOM.includes(flow.state.lock.kind)) flyHome(flow, flow.lockSpot, outcome);
  else uncover(flow, outcome);
}

export function failLock(flow) {
  if (flow.state.mode !== 'lock') return;
  flow.send('lock-failed');
  goBack(flow, { failed: true });
}

export function leaveLock(flow, goal = null) {
  const { state, outcome } = flow;
  if (state.mode !== 'lock') return;
  if (state.lock.kind === 'lock' && !outcome) flow.send('map-open');
  flow.outcome = null;
  if (goal?.kind === 'play') {
    enterRoom(flow, roomById(goal.id), flow.lockSpot);
    return;
  }
  flow.goal = goal;
  goBack(flow, outcome ?? {});
  if (goal?.kind === 'room') state.board.selected = goal.id;
}
