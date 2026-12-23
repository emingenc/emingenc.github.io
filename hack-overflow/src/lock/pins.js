export const PIN_TIMING = { stepMaxMs: 60, sweepMaxMs: 900, jamHoldMs: 420, shackleMs: 180, revealHoldMs: 900 };
const FIRST_STRETCH = 2;

function stepFor(pins, isFirst) {
  const stretch = isFirst ? FIRST_STRETCH : 1;
  return Math.min(PIN_TIMING.stepMaxMs * stretch, Math.floor((PIN_TIMING.sweepMaxMs * stretch) / pins));
}

export function pinPlan({ passed, of, failure }, { isCalm = false, isFirst = false } = {}) {
  const state = failure ? 'jammed' : 'open';
  if (isCalm) return { moves: [{ at: 0, state, passed }], endAt: 0 };
  const step = stepFor(failure ? passed + 1 : of, isFirst);
  const falls = [...Array(passed).keys()].map((index) => ({ at: index * step, state: 'shut', passed: index + 1 }));
  const lastAt = passed * step + (failure ? 0 : PIN_TIMING.shackleMs);
  const hold = failure ? PIN_TIMING.jamHoldMs : PIN_TIMING.revealHoldMs;
  return { moves: [...falls, { at: lastAt, state, passed }], endAt: lastAt + hold };
}
