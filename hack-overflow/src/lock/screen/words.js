import { RUNG } from '../../core/skill.js';
const ENDS = { W: 'FAILS', T: 'NEVER ENDS', R: 'STOPS WITH AN ERROR' };
const isFull = ({ lines }) => lines.every(({ kind }) => kind !== 'empty');
const order = (rung) => (rung === RUNG.oneLine ? 'TAP THE LINE THAT FITS' : 'TAP THE NEXT LINE. ONE PER BLOCK.');
const isFailed = ({ failure }) => Boolean(failure) && !failure.isOld;
const HELPED = { placed: 'HELP PLACED A LINE', struck: 'HELP CROSSED OUT A WRONG LINE' };
function failureTitle({ letter, isLargest, passed, of }, size) {
if (letter === 'S') return 'THIS IS NOT PYTHON';
if (isLargest) return letter === 'T' ? `TOO SLOW FOR ${size.toUpperCase()}` : 'THE LARGEST TEST FAILS';
return `TEST ${passed + 1} OF ${of} ${ENDS[letter]}`;
}
function buildSaying({ rung, task, build }) {
if (build.helped) return { text: HELPED[build.helped] };
if (isFailed(build)) return { text: failureTitle(build.failure, task.size), mood: 'bad' };
return { text: isFull(build) ? WORDS.ready : order(rung) };
}
const SAYINGS = {
plan: ({ isEcho }) => ({ text: isEcho ? 'WHICH PATTERN?' : 'TAP THE PLAN THAT IS RIGHT AND FAST' }),
why: ({ isEcho, isPickRight }) => (
isPickRight ? { text: 'THAT PATTERN WORKS TOO', mood: 'good' } : { text: isEcho ? 'THAT PATTERN FAILS' : 'THAT PLAN FAILS', mood: 'bad' }
),
build: buildSaying,
judging: () => ({ text: 'THE TESTS RUN' }),
solved: ({ isEcho }) => ({ text: isEcho ? 'ECHO SOLVED' : 'THE LOCK IS OPEN', mood: 'good' }),
};
export const WORDS = {
ready: 'THE KEY IS READY',
noAnswer: { text: 'THE JUDGE DID NOT ANSWER. TRY AGAIN.', mood: 'bad' },
order: 'Each line was right, but their order was not.',
next(rung, build) {
if (build.can.breach) return WORDS.ready;
return isFull(build) ? 'TAP A LINE TO CHANGE IT' : order(rung);
},
};
export const sayingOf = (view) => SAYINGS[view.step](view);
const BLOCK_NAMES = { free: '', used: ', in the program', locked: ', placed by HELP' };
export const blockName = ({ state }, place) => `Block ${place}${BLOCK_NAMES[state]}`;
export function helpWords(price) {
if (price === 0) return {};
const stars = price === 1 ? '1 star' : `${price} stars`;
return { note: `-${stars.toUpperCase()}`, name: `HELP, costs ${stars}` };
}
export const isKeyReady = ({ build }) => Boolean(build) && isFull(build) && !isFailed(build);
const RULES = {
below: 'A line with : needs a deeper line below it.',
above: 'A deeper line needs a line with : above it.',
if: 'This line needs its if above it.',
};
export function failureRows({ build: { failure }, task }) {
const { isOld, row, rule, input, right, yours } = failure;
const rows = [
['last try', isOld && failureTitle(failure, task.size)],
['line', row], ['rule', RULES[rule]], ['input', input], ['right', right], ['yours', yours],
];
return rows.filter(([, text]) => text);
}
export function buildWords({ isPickRight, cards }) {
return isPickRight ? `BUILD WITH ${cards.find(({ mark }) => mark === 'built').text}` : 'BUILD THE RIGHT ONE';
}
