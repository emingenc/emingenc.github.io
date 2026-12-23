import { flyHome } from './home.js';
import { recordChanged } from './board-state.js';
import { startFlight } from './flights.js';

export function openLock(flow, key) {
  const { state } = flow;
  state.mode = 'lock';
  state.lock = { key, history: state.record.pending[key] ?? null, first: state.newcomer };
  flow.send('lock-open', { key });
}

export function flyToLock(flow, key, leg) {
  flow.lockSpot = leg.to;
  startFlight(flow, { kind: 'lock', ...leg }, (arrived) => openLock(arrived, key));
}

function keepBest(record, key, stars) {
  const held = record.locks[key];
  record.locks[key] = { best: Math.max(held?.best ?? 0, stars), clears: (held?.clears ?? 0) + 1 };
}

export function acceptLock(flow, { stars, attempts }) {
  const { state } = flow;
  if (state.mode !== 'lock') return;
  const { key } = state.lock;
  state.lock.outcome = { solved: key, openBefore: state.board.open };
  keepBest(state.record, key, stars);
  delete state.record.pending[key];
  delete state.record.cleared[key];
  flow.send('lock-cleared', { key, stars, attempts });
  recordChanged(flow);
}

export function keepTries(flow, { history }) {
  const { state } = flow;
  if (state.mode !== 'lock') return;
  state.record.pending[state.lock.key] = history;
  recordChanged(flow);
}

export function failLock(flow) {
  if (flow.state.mode !== 'lock') return;
  flow.send('lock-failed');
  flyHome(flow, flow.lockSpot, { failed: true });
}

export function leaveLock(flow, { history }) {
  const { state } = flow;
  if (state.mode !== 'lock') return;
  const { key, outcome } = state.lock;
  if (!outcome) {
    if (history) state.record.pending[key] = history;
    recordChanged(flow);
    flow.send('map-open');
  }
  flyHome(flow, flow.lockSpot, outcome);
}
