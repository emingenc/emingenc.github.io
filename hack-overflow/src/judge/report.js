import { pyRepr } from '../py/repr.js';
const LONGEST = 100;
const CUT = '...';
function shortened(text) {
return text.length <= LONGEST ? text : `${text.slice(0, LONGEST - CUT.length)}${CUT}`;
}
function shownValues({ params }, { input, expected, got }) {
const args = params.map((name, index) => `${name} = ${pyRepr(input[index])}`);
return { input: args.join(', '), right: pyRepr(expected), yours: got === undefined ? null : shortened(pyRepr(got)) };
}
function shownFailure(problem, failure) {
const { letter, input, error, row, rule, largest = false } = failure;
const values = input ? shownValues(problem, failure) : { input: null, right: null, yours: null };
return { letter, isLargest: largest, ...values, yours: error ?? values.yours, ...(row && { row, rule }) };
}
export function shownVerdict(problem, { passed, of, failure }) {
return { passed, of, failure: failure && shownFailure(problem, failure) };
}
