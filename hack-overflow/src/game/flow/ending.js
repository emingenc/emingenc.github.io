import { recordChanged } from './board-state.js';
import { ENDING_SECONDS } from './numbers.js';

export function startEnding(flow, losses) {
  flow.state.mode = 'ending';
  flow.state.ending = { elapsed: 0, card: flow.calm };
  flow.send('ending', { losses });
}

export function stepEnding(flow, seconds) {
  const { ending } = flow.state;
  ending.elapsed += seconds;
  if (ending.elapsed >= ENDING_SECONDS) ending.card = true;
}

export function closeEnding(flow) {
  flow.state.mode = 'board';
  flow.state.ending = null;
  flow.state.record.ended = true;
  recordChanged(flow);
}
