import { canAppendChip } from './line.js';
import { SHOW_LINE_THRESHOLD } from './run-judge.js';
import { BUILD_PHASE } from './run-phase.js';

const BACKSPACE_LABEL = '⌫';
function chipOption(tray,position) {
return { id:`chip-${position}`,label:tray.labels[position] };
}
function chipOptions(lock) {
if (!canAppendChip(lock.line)) return [];
return lock.tray.order.map((_,position) => chipOption(lock.tray,position));
}
function editOptions(lock) {
return lock.line.length > 0 ? [{ id:'backspace',label:BACKSPACE_LABEL },{ id:'clear',label:'CLEAR' }] :[];
}
function showLineEligible(lock) {
return !lock.revealed && lock.visibleFails >= SHOW_LINE_THRESHOLD;
}
function judgeOptions(lock) {
const options = lock.line.length === 0 ? [] :[{ id:'run',label:'RUN' },{ id:'submit',label:'SUBMIT' }];
if (showLineEligible(lock)) options.push({ id:'show-line',label:'SHOW LINE' });
return options;
}
function optionsFor(run) {
if (run.phase !== BUILD_PHASE) return [];
return [...chipOptions(run.lock),...editOptions(run.lock),...judgeOptions(run.lock)];
}
function lockLineTexts(problem,lock) {
return lock.line.map((paletteIndex) => problem.palette[paletteIndex]);
}
function revealedProblemFields(problem) {
return { number:problem.number,name:problem.name,time:problem.time,space:problem.space,invariant:problem.invariant };
}
function identityRevealed(run) {
return run.phase !== BUILD_PHASE || run.lock.revealed;
}
function lockView(problem,run) {
const { lock } = run;
return {
line:lockLineTexts(problem,lock),
revealed:lock.revealed,
revealedText:lock.revealed ? problem.answer.join(' ') :null,
stars:lock.stars,
...(identityRevealed(run) ? revealedProblemFields(problem) :{}),
};
}
function view(catalog,run) {
return { options:optionsFor(run),lock:lockView(catalog.problemByKey.get(run.lock.key),run) };
}

export { view };
