import { lineTextFor, parseCandidate, VERDICT_WORDS } from '../../logic/index.js';
import { pyRepr } from '../../py/repr.js';

export const HELP_WORDS = 'Tap the chips in order. They fill the glowing gap.';

export const BUTTON_WORDS = 'PROBE runs the examples. BREACH tries to open the lock.';

export const BUSY_WORDS = { run: 'PROBE: the examples run.', submit: 'BREACH: all tests run.' };

export const JUDGE_FAILED_WORDS = 'The judge did not answer. Try again.';

const STAR_WORDS = [
  '0 stars: the line was shown. Solve the next locks without SHOW LINE to get stars.',
  '1 star: three or more BREACHes were wrong. In the next locks, fewer wrong BREACHes give more stars. PROBE never costs a star.',
  '2 stars: one or two BREACHes were wrong. In the next locks, be right at the first BREACH to get 3 stars. PROBE never costs a star.',
  '3 stars: your first BREACH was right. That is the most.',
];

export function starWords(stars) {
  return STAR_WORDS[stars];
}

const count = (value) => value.toLocaleString('en-US');

function inputsOf(problem, args) {
  return problem.params.map((name, index) => `${name} = ${pyRepr(args[index])}`).join('; ');
}

export function exampleWords(problem, testCase, index) {
  return `Example ${index + 1}: ${inputsOf(problem, testCase.args)} → ${pyRepr(testCase.expected)}`;
}

const raised = (shown) => `raised ${shown.errorText ?? shown.error}`;

function gotWords(example) {
  if (example.error) return raised(example);
  return example.got === null ? 'too slow' : `got ${pyRepr(example.got)}`;
}

function syntaxWords(problem, lock) {
  const found = parseCandidate(problem, lineTextFor(problem, lock.line));
  return `SYNTAX ERROR. ${found.message ?? 'The line is not complete.'}`;
}

export function probeWords(problem, lock) {
  const { ok, examples } = lock.lastRun;
  if (!ok) return syntaxWords(problem, lock);
  const failed = examples.findIndex((example) => !example.pass);
  if (failed < 0) return `EXAMPLES PASS ${examples.length}/${examples.length}. BREACH runs all tests.`;
  const example = examples[failed];
  const expected = pyRepr(example.expected);
  return `Example ${failed + 1}: ${inputsOf(problem, example.input)} → expected ${expected}; ${gotWords(example)}`;
}

const TEST_DETAILS = {
  [VERDICT_WORDS.W]: (submit) => `expected ${pyRepr(submit.expected)}; got ${pyRepr(submit.got)}`,
  [VERDICT_WORDS.R]: raised,
  [VERDICT_WORDS.T]: (submit) => `too slow, stopped after ${count(submit.budget)} steps`,
};

function testWords(problem, submit) {
  const detail = TEST_DETAILS[submit.verdict](submit);
  return `${submit.verdict} on test ${submit.test} of ${submit.of}. ${inputsOf(problem, submit.input)} → ${detail}`;
}

function slowNoteOf(problem, lock) {
  const notes = problem.slow_notes ?? {};
  const chip = lock.line.map((index) => problem.palette[index]).find((text) => notes[text]);
  return chip ? ` ${notes[chip]}` : '';
}

function maxTestWords(problem, lock) {
  const submit = lock.lastSubmit;
  const head = `${submit.verdict} on the max test (${problem.max.label}).`;
  if (submit.verdict === VERDICT_WORDS.T) {
    return `${head} Too slow: stopped after ${count(submit.ops)} steps.${slowNoteOf(problem, lock)}`;
  }
  return submit.error ? `${head} It ${raised(submit)}` : head;
}

export function breachWords(problem, lock) {
  const submit = lock.lastSubmit;
  if (submit.of === null) return syntaxWords(problem, lock);
  if (submit.verdict === VERDICT_WORDS.P) return `ACCEPTED. ${submit.of}/${submit.of} tests and the max test.`;
  return submit.test === null ? maxTestWords(problem, lock) : testWords(problem, submit);
}
