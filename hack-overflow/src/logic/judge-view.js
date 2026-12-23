import { judgeLine } from '../judge/index.js';
import { compileLine } from '../judge/compile.js';
import { compiledLine } from '../judge/index.js';
import { runCaseDetail } from '../judge/case.js';
import { matches } from '../judge/compare.js';
import { EXAMPLE_KIND } from '../judge/counts.js';
import { Meter, budgetFor, sizeOfArgs } from '../py/meter.js';
import { callFunction } from '../py/run.js';
import { pyDeepCopy } from '../py/copy.js';
import { PyError, TimeLimitExceeded } from '../py/errors.js';

function fullJudge(catalog,key,text) {
const problem = catalog.problemByKey.get(key);
return judgeLine(problem,text,catalog.contextFor(key));
}
function isFullPass(outcomes) {
return [...outcomes].every((letter) => letter === 'P');
}
function exampleCases(context) {
return context.cases.small.filter((testCase) => testCase.kind === EXAMPLE_KIND);
}
function runForDisplay(compiled,testCase) {
const meter = new Meter(budgetFor(compiled.budget,testCase.args));
try {
const got = callFunction(compiled.func,testCase.args.map(pyDeepCopy),{ meter,slot:compiled.slot });
return { pass:matches(compiled.compare,got,testCase.expected),got,error:null,errorMessage:null };
} catch (error) {
if (error instanceof TimeLimitExceeded) return { pass:false,got:null,error:null,errorMessage:null };
if (error instanceof PyError) return { pass:false,got:null,error:error.pyClass,errorMessage:error.pyMessage };
throw error;
}
}
function errorText(pyClass,pyMessage) {
return pyMessage === null ? null :`${pyClass}: ${pyMessage}`;
}
function exampleView(compiled,testCase) {
const outcome = runForDisplay(compiled,testCase);
return {
input:testCase.args,expected:testCase.expected,got:outcome.got,error:outcome.error,
message:outcome.errorMessage,errorText:errorText(outcome.error,outcome.errorMessage),pass:outcome.pass,
};
}
function examplesFor(catalog,key,text) {
const problem = catalog.problemByKey.get(key);
const func = compileLine(problem,text);
if (!func) return { ok:false,examples:[] };
const context = catalog.contextFor(key);
const compiled = compiledLine(func,problem,context);
return { ok:true,examples:exampleCases(context).map((testCase) => exampleView(compiled,testCase)) };
}

export { fullJudge, isFullPass, examplesFor };
