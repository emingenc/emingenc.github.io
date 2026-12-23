import { RUNG } from '../../core/skill.js';

const ENDS = { W: 'FAILS', T: 'NEVER ENDS', R: 'STOPS WITH AN ERROR' };

const isFull = ({ lines }) => lines.every(({ kind }) => kind !== 'empty');
const order = (rung) => (rung === RUNG.oneLine ? 'TAP THE LINE THAT FITS' : 'TAP ONE LINE OF EACH BLOCK, IN ORDER');

function failureTitle({ letter, isLargest, passed, of }, size) {
  if (letter === 'S') return 'THIS IS NOT PYTHON';
  if (isLargest) return letter === 'T' ? `TOO SLOW FOR ${size.toUpperCase()}` : 'THE LARGEST TEST FAILS';
  return `TEST ${passed + 1} OF ${of} ${ENDS[letter]}`;
}

function buildSaying({ rung, task, build }) {
  if (build.failure) return { text: failureTitle(build.failure, task.size), mood: 'bad' };
  return { text: isFull(build) ? WORDS.ready : order(rung) };
}

const SAYINGS = {
  plan: ({ isEcho }) => ({ text: isEcho ? 'WHICH PATTERN?' : 'TAP THE PLAN THAT IS RIGHT AND FAST' }),
  why: ({ isEcho }) => ({ text: isEcho ? 'THAT PATTERN FAILS' : 'THAT PLAN FAILS', mood: 'bad' }),
  build: buildSaying,
  judging: () => ({ text: 'THE TESTS RUN' }),
  solved: () => ({ text: 'THE LOCK IS OPEN', mood: 'good' }),
};

export const WORDS = {
  ready: 'THE KEY IS READY',
  noAnswer: { text: 'THE JUDGE DID NOT ANSWER. TRY AGAIN.', mood: 'bad' },
  next(rung, build) {
    if (build.can.breach) return WORDS.ready;
    return isFull(build) ? 'TAP A LINE TO CHANGE IT' : order(rung);
  },
};

export const sayingOf = (view) => SAYINGS[view.step](view);

export const isKeyReady = ({ build }) => Boolean(build) && isFull(build) && !build.failure;

export function failureRows({ input, right, yours }) {
  return [['input', input], ['right', right], ['yours', yours]].filter(([, text]) => text !== null);
}
