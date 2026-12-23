import { lineTextFor } from './line.js';
import { examplesFor, fullJudge } from './judge-view.js';
import { submitFor, VERDICT_WORDS } from './submit-view.js';
import { starsFor } from './stars.js';
import { BUILD_PHASE, RESULT_PHASE } from './run-phase.js';

const SHOW_LINE_THRESHOLD = 3;
function recordDistinct(list,entry) {
return list.some(({ text }) => text === entry.text) ? list :[...list,entry];
}
function runFailedVisibly(result) {
return !result.ok || result.examples.some((example) => !example.pass);
}
function applyRun(catalog,run) {
if (run.phase !== BUILD_PHASE) return run;
const problem = catalog.problemByKey.get(run.lock.key);
const text = lineTextFor(problem,run.lock.line);
if (text === '') return run;
const result = examplesFor(catalog,run.lock.key,text);
const bump = runFailedVisibly(result) ? 1 :0;
const lock = { ...run.lock,lastRun:result,visibleFails:run.lock.visibleFails + bump };
return { ...run,lock };
}
function submitFailedVisibly(result) {
return result.verdict !== VERDICT_WORDS.P;
}
function applySubmit(catalog,run) {
if (run.phase !== BUILD_PHASE) return run;
const problem = catalog.problemByKey.get(run.lock.key);
const text = lineTextFor(problem,run.lock.line);
if (text === '') return run;
const result = submitFor(catalog,run.lock.key,text);
const entry = { text,outcomes:fullJudge(catalog,run.lock.key,text).outcomes };
const submitted = recordDistinct(run.lock.submitted || [],entry);
const bump = submitFailedVisibly(result) ? 1 :0;
const lock = { ...run.lock,submitted,lastSubmit:result,visibleFails:run.lock.visibleFails + bump };
const next = { ...run,lock };
return submitFailedVisibly(result) ? next :completeLock(next);
}
function applyShowLine(run) {
if (run.phase !== BUILD_PHASE) return run;
if (run.lock.revealed || run.lock.visibleFails < SHOW_LINE_THRESHOLD) return run;
return { ...run,lock:{ ...run.lock,revealed:true } };
}
function completeLock(run) {
const stars = starsFor(run.lock.submitted || [],run.lock.revealed);
return { ...run,phase:RESULT_PHASE,lock:{ ...run.lock,stars } };
}

export { applyRun, applySubmit, applyShowLine, SHOW_LINE_THRESHOLD };
