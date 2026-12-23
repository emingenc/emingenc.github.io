const RESULTS = { W: 'fail', T: 'fail', R: 'error', S: 'error' };

export function createTracker(track, { id, isAgain = false }) {
  const send = isAgain ? () => {} : (name, fields) => track(name, { lock: id, ...fields });
  return {
    acted(was, now) {
      if (was.plan === null && now.plan !== null) send('plan_pick', { right: now.plan });
      if (now.help > was.help) send('help_step', { count: now.help });
    },
    judged({ tries, rung }, { failure }) {
      send('breach_attempt', { result: failure ? RESULTS[failure.letter] : 'pass', attempt_no: tries, rung });
    },
    left(step) {
      if (step !== 'solved') send('lock_leave', { step });
    },
  };
}
