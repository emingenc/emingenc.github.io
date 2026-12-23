import { compileLine, slotLineOf } from './compile.js';
import { maxTestArgs } from './max-tests.js';
import { testCounts } from './counts.js';
import { callFunction } from '../py/run.js';
import { Meter, budgetFor } from '../py/meter.js';
import { pyDeepCopy } from '../py/copy.js';

function buildMaxCase(problem,budget) {
const args = maxTestArgs(problem.max.args);
const func = compileLine(problem,problem.answer.join(' '));
const slot = { line:slotLineOf(problem),kind:problem.slot_kind };
const meter = new Meter(budgetFor(budget,args));
const expected = callFunction(func,args.map(pyDeepCopy),{ meter,slot });
return { args,expected,kind:'max' };
}
function buildContext(problem) {
const budget = problem.budget;
return {
cases:{ small:problem.cases,max:buildMaxCase(problem,budget) },
counts:testCounts(problem.cases),
budget,
slotLine:slotLineOf(problem),
};
}

export { buildContext };
