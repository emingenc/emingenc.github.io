import { parseModule } from '../py/parse.js';
import { callFunction } from '../py/run.js';
import { Meter } from '../py/meter.js';
import { pyDeepCopy } from '../py/copy.js';
import { PyError, TimeLimitExceeded } from '../py/errors.js';
import { brokenRow } from './broken-row.js';
import { matches } from './compare.js';
import { hashResult } from './hash.js';
import { maxTestArgs } from './max-tests.js';
const SMALL_STEPS = 20000;
const STEP_ROOM = 8;
function failedRun(error, meter) {
if (error instanceof TimeLimitExceeded) return { letter: 'T', steps: meter.ops };
if (error instanceof PyError) return { letter: 'R', steps: meter.ops, error: `${error.pyClass}: ${error.pyMessage}` };
throw error;
}
export function runProgram(func, args, most) {
const meter = new Meter(most);
try {
const got = callFunction(func, args.map(pyDeepCopy), { meter });
return { letter: 'D', steps: meter.ops, got };
} catch (error) {
return failedRun(error, meter);
}
}
export function compileProgram(source) {
const parsed = parseModule(source);
return parsed.ok ? parsed.body[0] : null;
}
function judged(run, right) {
if (run.letter !== 'D') return run;
return { ...run, letter: right(run.got) ? 'P' : 'W' };
}
function smallTest(problem, func, [input, expected]) {
const run = judged(runProgram(func, input, SMALL_STEPS), (got) => matches(problem.compare, got, expected));
return { ...run, input, expected };
}
function largestTest(problem, func) {
const { args, steps, hash } = problem.max;
const run = runProgram(func, maxTestArgs(args), steps * STEP_ROOM);
return { ...judged(run, (got) => hashResult(problem.compare, got) === hash), largest: true };
}
function* resultsOf(problem, func) {
for (const test of problem.tests) yield smallTest(problem, func, test);
yield largestTest(problem, func);
}
export function judgeProgram(problem, source) {
const of = problem.tests.length + 1;
const parsed = parseModule(source);
if (!parsed.ok) return { passed: 0, of, failure: { letter: 'S', ...brokenRow(source, parsed.line) } };
let passed = 0;
for (const result of resultsOf(problem, parsed.body[0])) {
if (result.letter !== 'P') return { passed, of, failure: result };
passed += 1;
}
return { passed, of, failure: null };
}
